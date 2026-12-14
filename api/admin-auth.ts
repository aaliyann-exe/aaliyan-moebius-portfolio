import { createHash, randomBytes } from 'node:crypto'
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server'
import { ensureSchema, getClientIp, getSql, json, type Sql } from './_db.js'
import { cookie, hasSession, newSession, passwordMatches, relyingParty, setCookie } from './_auth.js'

const denied = () => json({ error: 'verification_failed' }, 401)
const clearChallenge = (r: Request) => setCookie(r, 'admin_challenge', '', 0)
function reply(body: unknown, ...cookies: string[]) {
  const response = json(body)
  for (const value of cookies) response.headers.append('Set-Cookie', value)
  return response
}
async function passkeys(sql: Sql, rpId: string) {
  return sql`SELECT id, transports, device_label, created_at, last_used_at FROM admin_passkeys WHERE rp_id = ${rpId} ORDER BY created_at`
}
export async function GET(request: Request) {
  try {
    if (!hasSession(request)) return json({ authenticated: false })
    const sql = getSql()
    if (!sql) return json({ error: 'database_unconfigured' }, 503)
    await ensureSchema(sql)
    const keys = await passkeys(sql, relyingParty(request).rpId)
    return json({ authenticated: true, passkeyCount: keys.length, passkeys: keys })
  } catch { return json({ error: 'service_unavailable' }, 503) }
}

const recentFailures = (sql: Sql, ip: string) =>
  sql`SELECT count(*)::int AS n FROM admin_auth_attempts WHERE ip = ${ip} AND NOT succeeded
    AND created_at > now() - interval '15 minutes'`

function tooManyAttempts() {
  const response = json({ error: 'too_many_attempts' }, 429)
  response.headers.set('Retry-After', '900')
  return response
}

async function rateLimited(sql: Sql, ip: string) {
  return (await recentFailures(sql, ip))[0].n >= 5 ? tooManyAttempts() : null
}

async function recordAttempt(sql: Sql, ip: string, succeeded: boolean) {
  const [, rows] = await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(71843, hashtext(${ip}))`,
    sql`INSERT INTO admin_auth_attempts (ip,succeeded) SELECT ${ip},${succeeded}
      WHERE (SELECT n FROM (${recentFailures(sql, ip)}) recent) < 5 RETURNING id`,
  ])
  return rows.length > 0
}

async function checkPassword(sql: Sql, ip: string, name: unknown, password: unknown) {
  const limited = await rateLimited(sql, ip)
  if (limited) return limited
  const valid = passwordMatches(name, password)
  if (!(await recordAttempt(sql, ip, valid))) return tooManyAttempts()
  return valid ? null : denied()
}

export async function POST(request: Request) {
  let party: ReturnType<typeof relyingParty>
  try { party = relyingParty(request) } catch { return json({ error: 'origin_mismatch' }, 403) }
  const { rpId, origin } = party
  let body: Record<string, any> | null = null
  try { body = JSON.parse(await request.text()) } catch { body = null }
  if (!body || typeof body.action !== 'string') return json({ error: 'invalid_request' }, 400)
  if (body.action === 'logout') return reply({ authenticated: false }, setCookie(request,'admin_session','',0), clearChallenge(request))
  const sql = getSql()
  if (!sql || !process.env.ADMIN_SECRET) return json({ error: 'service_unconfigured' }, 503)
  try {
    await ensureSchema(sql)
    const ip = getClientIp(request)
    if (body.action === 'passkey_start' || body.action === 'password' || body.action === 'enroll_start') {
      if (body.action === 'passkey_start') {
        const limited = await rateLimited(sql, ip)
        if (limited) return limited
      } else if (body.action === 'password') {
        const error = await checkPassword(sql, ip, body.username, body.password)
        if (error) return error
      } else if (!hasSession(request)) return denied()
      const keys = (await passkeys(sql, rpId)).map(k => ({ id: String(k.id), transports: k.transports }))
      if (body.action === 'passkey_start' && !keys.length) return json({ step: 'password' })
      const register = body.action === 'enroll_start' || !keys.length
      const options = register ? await generateRegistrationOptions({
        rpID: rpId, rpName: 'Continuum', userName: 'Portfolio owner',
        userID: new Uint8Array(createHash('sha256').update(rpId).digest()), excludeCredentials: keys,
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      }) : await generateAuthenticationOptions({ rpID: rpId, userVerification: 'required', allowCredentials: keys })
      const id = randomBytes(32).toString('base64url')
      await sql.transaction([
        sql`DELETE FROM admin_challenges WHERE expires_at <= now() OR id = ${cookie(request,'admin_challenge')}`,
        sql`INSERT INTO admin_challenges (id,purpose,challenge,rp_id,ip,expires_at)
          VALUES (${id},${register ? 'webauthn_register' : 'webauthn_auth'},${options.challenge},${rpId},${ip},now()+interval '2 minutes')`,
      ])
      const cookies = [setCookie(request,'admin_challenge',id,120)]
      if (body.action === 'passkey_start') cookies.push(setCookie(request,'admin_session','',0))
      return reply({ step: register ? 'register' : 'authenticate', options }, ...cookies)
    }
    const register = body.action === 'register_verify'
    if (!register && body.action !== 'auth_verify') return json({ error: 'unknown_action' }, 400)
    if (!register) {
      const limited = await rateLimited(sql, ip)
      if (limited) return limited
    }
    const failAuth = async () => {
      if (!register) await recordAttempt(sql, ip, false)
      return denied()
    }
    const [challenge] = await sql`DELETE FROM admin_challenges WHERE id = ${cookie(request,'admin_challenge')}
      AND rp_id = ${rpId} AND ip = ${ip} AND expires_at > now()
      AND purpose = ${register ? 'webauthn_register' : 'webauthn_auth'} RETURNING challenge`
    if (!challenge || !body.response?.id) return failAuth()
    const verification = { response: body.response, expectedChallenge: String(challenge.challenge),
      expectedOrigin: origin, expectedRPID: rpId, requireUserVerification: true }
    if (register) {
      const enrolled = hasSession(request)
      if (!enrolled && (await passkeys(sql, rpId)).length) return denied()
      const result = await verifyRegistrationResponse(verification).catch(() => null)
      if (!result?.verified || !result.registrationInfo) return denied()
      const { credential } = result.registrationInfo
      const [, rows] = await sql.transaction([
        sql`SELECT pg_advisory_xact_lock(71844,hashtext(${rpId}))`,
        sql`INSERT INTO admin_passkeys (id,rp_id,public_key,counter,transports,device_label)
          SELECT ${credential.id},${rpId},decode(${Buffer.from(credential.publicKey).toString('hex')},'hex'),${credential.counter},
            ${JSON.stringify(credential.transports ?? [])}::jsonb,'Platform authenticator'
          WHERE ${enrolled} OR NOT EXISTS (SELECT 1 FROM admin_passkeys WHERE rp_id = ${rpId})
          ON CONFLICT DO NOTHING RETURNING id`,
      ])
      if (!rows.length) return denied()
    } else {
      const [key] = await sql`SELECT id,encode(public_key,'hex') AS public_key,counter,transports FROM admin_passkeys
        WHERE id = ${body.response.id} AND rp_id = ${rpId}`
      if (!key) return failAuth()
      const result = await verifyAuthenticationResponse({ ...verification, credential: { id: key.id,
        publicKey: new Uint8Array(Buffer.from(key.public_key,'hex')), counter: Number(key.counter), transports: key.transports } }).catch(() => null)
      if (!result?.verified) return failAuth()
      const rows = await sql`UPDATE admin_passkeys SET counter = ${result.authenticationInfo.newCounter}, last_used_at = now()
        WHERE id = ${key.id} AND rp_id = ${rpId} AND counter = ${key.counter} RETURNING id`
      if (!rows.length) return failAuth()
    }
    return reply({ authenticated: true }, newSession(request), clearChallenge(request))
  } catch { return json({ error: 'service_unavailable' }, 503) }
}
