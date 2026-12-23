import { coarseCoordinate, getClientIp, getSql, isOwnerIp, json, referrerOrigin, requestPath, safeDecode, visitorId, withSchema } from './_db.js'

const clean = (value: unknown, size: number) => typeof value === 'string' ? value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, size) : ''
const clamp = (value: unknown, max: number) => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(max, Math.trunc(value))) : 0
const labels = (value: unknown) => JSON.stringify(Array.isArray(value) ? [...new Set(value.slice(0, 20).map(v => clean(v, 64)).filter(Boolean))] : [])

export function parseUserAgent(ua: string) {
  const browser = /Edg/i.test(ua) ? 'Edge' : /OPR/i.test(ua) ? 'Opera' : /Firefox|FxiOS/i.test(ua) ? 'Firefox'
    : /Chrome|CriOS/i.test(ua) ? 'Chrome' : /Safari/i.test(ua) ? 'Safari' : 'Other'
  const os = /iPhone|iPad|iPod/i.test(ua) ? 'iOS' : /Android/i.test(ua) ? 'Android' : /Windows/i.test(ua) ? 'Windows'
    : /CrOS/i.test(ua) ? 'ChromeOS' : /Mac/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : 'Other'
  const deviceType = /bot|crawler|spider/i.test(ua) ? 'Bot' : /iPad|Tablet|Android(?!.*Mobile)/i.test(ua) ? 'Tablet'
    : /Mobile|iPhone/i.test(ua) ? 'Mobile' : 'Desktop'
  return { deviceType, browser, os }
}

async function visit(request?: Request) {
  try {
    const sql = getSql()
    if (!sql) return json({ totalVisits: null, configured: false })
    // Exact total is part of the response; only GET and page-view POST pay for it (never pings).
    const count = () => sql`SELECT COUNT(*)::int AS total,
      COUNT(DISTINCT ip) FILTER (WHERE NOT is_owner AND ip IS NOT NULL AND ip <> '' AND ip <> 'unknown')::int AS unique_visitors FROM visits`
    if (!request) {
      const [row] = await withSchema(sql, count)
      return json({ totalVisits: row.total, uniqueVisitors: row.unique_visitors, configured: true })
    }

    const body = await request.json().catch(() => null)
    const ip = getClientIp(request)
    const visitor = visitorId(ip)
    const headers = request.headers
    const session = clean(body?.sessionId, 64)
    if (body?.action === 'ping') {
      if (!session) return json({ error: 'session_required' }, 400)
      await withSchema(sql, () => sql`UPDATE visits SET duration_ms = greatest(duration_ms, ${clamp(body.durationMs, 14400000)}),
        max_scroll_pct = greatest(max_scroll_pct, ${clamp(body.maxScrollPct, 100)}),
        clicks_count = greatest(clicks_count, ${clamp(body.clicksCount, 10000)}),
        sections_viewed = (SELECT coalesce(jsonb_agg(s),'[]') FROM (SELECT DISTINCT s FROM jsonb_array_elements_text(sections_viewed || ${labels(body.sectionsViewed)}::jsonb) t(s) ORDER BY s LIMIT 20) q),
        projects_viewed = (SELECT coalesce(jsonb_agg(s),'[]') FROM (SELECT DISTINCT s FROM jsonb_array_elements_text(projects_viewed || ${labels(body.projectsViewed)}::jsonb) t(s) ORDER BY s LIMIT 20) q),
        last_ping_at = now() WHERE session_id = ${session} AND ip = ${visitor}`)
      return json({ ok: true })
    }
    // only the parsed summary is kept, not the full user agent string
    const { deviceType, browser, os } = parseUserAgent(clean(headers.get('user-agent'), 300))
    const geo = (key: string) => clean(safeDecode(headers.get('x-vercel-ip-' + key)), 128)
    const [, [row]] = await withSchema(sql, () => sql.transaction([
      sql`INSERT INTO visits (ip,path,country,city,is_owner,session_id,region,latitude,longitude,timezone,
          referrer,utm_source,viewport,language,device_type,browser,os)
          VALUES (${visitor},${requestPath(clean(body?.path,200))},${geo('country')},${geo('city')},${isOwnerIp(ip)},
          ${session},${geo('country-region')},${coarseCoordinate(geo('latitude'))},${coarseCoordinate(geo('longitude'))},${geo('timezone') || clean(body?.timezone,64)},
          ${referrerOrigin(clean(body?.referrer,300))},${clean(body?.utmSource,100)},${clean(body?.viewport,32)},${clean(body?.language,32)},
          ${deviceType},${browser},${os})`,
      count(),
    ]))
    return json({ totalVisits: row.total, uniqueVisitors: row.unique_visitors, configured: true })
  } catch {
    return json({ configured: true, totalVisits: null, error: 'database_unavailable' }, 503)
  }
}

export function GET() { return visit() }
export function POST(request: Request) { return visit(request) }
