import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const digest = (value: string) => createHash('sha256').update(value).digest()
export const equal = (a: string, b: string) => timingSafeEqual(digest(a), digest(b))

export function passwordMatches(name: unknown, password: unknown) {
  const expectedName = process.env.ADMIN_USERNAME
  const match = /^scrypt\$((?:[a-f\d]{2})+)\$((?:[a-f\d]{2})+)$/i.exec(process.env.ADMIN_PASSWORD_HASH ?? '')
  if (!expectedName || !match) throw new Error('configuration')
  if (typeof name !== 'string' || typeof password !== 'string' || password.length > 4096) return false
  const expected = Buffer.from(match[2], 'hex')
  const actual = scryptSync(password, Buffer.from(match[1], 'hex'), expected.length)
  const valid = timingSafeEqual(actual, expected)
  return equal(name, expectedName) && valid
}

export function relyingParty(request: Request) {
  const url = new URL(request.url)
  const host = request.headers.get('host') ?? url.host
  if (host.toLowerCase() !== url.host.toLowerCase()) throw new Error('origin')
  const local = ['localhost','127.0.0.1','[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) throw new Error('origin')
  if (request.method === 'POST' && request.headers.get('origin') !== url.origin) throw new Error('origin')
  return { rpId: url.hostname, origin: url.origin, secure: !local && url.protocol === 'https:' }
}

export function cookie(request: Request, name: string) {
  return request.headers.get('cookie')?.split(';').map(v => v.trim()).find(v => v.startsWith(name + '='))?.slice(name.length + 1) ?? ''
}
export function setCookie(request: Request, name: string, value: string, seconds?: number) {
  return name + '=' + value + '; HttpOnly; SameSite=Strict; Path=/api' + (seconds !== undefined ? '; Max-Age=' + seconds : '') + (relyingParty(request).secure ? '; Secure' : '')
}
function sign(payload: string, origin: string) {
  return createHmac('sha256', process.env.ADMIN_SECRET!).update(origin + '|' + payload).digest('base64url')
}
export function newSession(request: Request) {
  const payload = (Date.now() + 3600000) + '.' + randomBytes(24).toString('hex')
  return setCookie(request, 'admin_session', payload + '.' + sign(payload, relyingParty(request).origin))
}
export function hasSession(request: Request) {
  if (!process.env.ADMIN_SECRET) return false
  const token = /^(\d{13})\.([a-f\d]{48})\.([\w-]{43})$/.exec(cookie(request, 'admin_session'))
  return !!token && Number(token[1]) > Date.now() && equal(token[3], sign(token[1] + '.' + token[2], relyingParty(request).origin))
}
