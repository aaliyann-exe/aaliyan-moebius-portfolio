import { ensureSchema, getClientIp, getSql, isOwnerIp, json, requestPath, safeDecode } from './_db.js'

async function visit(request?: Request) {
  try {
    const sql = getSql()
    if (!sql) return json({ totalVisits: null, configured: false })
    await ensureSchema(sql)
    const count = sql`SELECT COUNT(*)::int AS total FROM visits`
    if (!request) return json({ totalVisits: (await count)[0].total, configured: true })

    const body = await request.json().catch(() => null)
    const ip = getClientIp(request)
    const headers = request.headers
    const [, [row]] = await sql.transaction([
      sql`INSERT INTO visits (ip, path, user_agent, country, city, is_owner)
          VALUES (${ip}, ${requestPath(body?.path)}, ${(headers.get('user-agent') ?? '').slice(0, 300)},
                  ${headers.get('x-vercel-ip-country') ?? ''}, ${safeDecode(headers.get('x-vercel-ip-city'))}, ${isOwnerIp(ip)})`,
      count,
    ])
    return json({ totalVisits: row.total, configured: true })
  } catch {
    return json({ configured: true, totalVisits: null, error: 'database_unavailable' }, 503)
  }
}

export function GET() { return visit() }
export function POST(request: Request) { return visit(request) }
