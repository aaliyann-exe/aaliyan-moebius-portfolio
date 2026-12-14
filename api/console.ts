import { ensureSchema, getClientIp, getSql, isOwnerIp, json, requestPath } from './_db.js'

function serializeArgs(args: unknown) {
  try {
    const serialized = JSON.stringify(Array.isArray(args) ? args : [])
    return serialized.length <= 4000 ? serialized : '[]'
  } catch { return '[]' }
}

export async function POST(request: Request) {
  try {
    const sql = getSql()
    if (!sql) return json({ ok: false, configured: false })
    const body = await request.json().catch(() => null)
    const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 2000) : ''
    if (!message) return json({ ok: false, error: 'invalid_message' }, 400)
    const ip = getClientIp(request)
    await ensureSchema(sql)
    // Serialize writes for this IP so concurrent requests observe the committed quota.
    const [, [row]] = await sql.transaction([
      sql`SELECT pg_advisory_xact_lock(71843, hashtext(${ip}))`,
      sql`INSERT INTO console_messages (ip, message, args_json, path, user_agent, is_owner)
          SELECT ${ip}, ${message}, ${serializeArgs(body.args)}::jsonb, ${requestPath(body.path)},
                 ${(request.headers.get('user-agent') ?? '').slice(0, 300)}, ${isOwnerIp(ip)}
          WHERE (SELECT COUNT(*) FROM console_messages WHERE ip = ${ip}
                 AND created_at >= NOW() - INTERVAL '10 minutes') < 40 RETURNING id`,
    ], { isolationLevel: 'ReadCommitted' })
    return row ? json({ ok: true, id: row.id }, 201) : json({ ok: false, error: 'rate_limited' }, 429)
  } catch {
    return json({ ok: false, error: 'database_unavailable' }, 503)
  }
}
