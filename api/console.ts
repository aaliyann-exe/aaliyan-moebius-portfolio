import { getClientIp, getSql, isOwnerIp, json, requestPath, visitorId, withSchema } from './_db.js'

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
    const visitor = visitorId(ip)
    // Serialize writes for this visitor so concurrent requests observe the committed quota.
    const [, [row]] = await withSchema(sql, () => sql.transaction([
      sql`SELECT pg_advisory_xact_lock(71843, hashtext(${visitor}))`,
      sql`INSERT INTO console_messages (ip, message, args_json, path, is_owner)
          SELECT ${visitor}, ${message}, ${serializeArgs(body.args)}::jsonb, ${requestPath(body.path)}, ${isOwnerIp(ip)}
          WHERE (SELECT COUNT(*) FROM console_messages WHERE ip = ${visitor}
                 AND created_at >= NOW() - INTERVAL '10 minutes') < 40 RETURNING id`,
    ], { isolationLevel: 'ReadCommitted' }))
    return row ? json({ ok: true, id: row.id }, 201) : json({ ok: false, error: 'rate_limited' }, 429)
  } catch {
    return json({ ok: false, error: 'database_unavailable' }, 503)
  }
}
