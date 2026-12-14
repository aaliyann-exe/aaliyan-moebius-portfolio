import { neon } from '@neondatabase/serverless'

declare const process: { env: Record<string, string | undefined> }

type Sql = ReturnType<typeof neon<false, false>>
let schema: Promise<void> | undefined

export function getSql() {
  return process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null
}

export function ensureSchema(sql: Sql) {
  schema ??= sql.transaction([
    sql`SELECT pg_advisory_xact_lock(71842, 0)`,
    sql`CREATE TABLE IF NOT EXISTS visits (
      id BIGSERIAL PRIMARY KEY, ip TEXT NOT NULL, path TEXT NOT NULL DEFAULT '/',
      user_agent TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '',
      is_owner BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    sql`CREATE INDEX IF NOT EXISTS idx_visits_ip ON visits (ip)`,
    sql`CREATE INDEX IF NOT EXISTS idx_visits_created_at ON visits (created_at DESC)`,
    sql`CREATE TABLE IF NOT EXISTS console_messages (
      id BIGSERIAL PRIMARY KEY, ip TEXT NOT NULL, message TEXT NOT NULL, args_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      path TEXT NOT NULL DEFAULT '/', user_agent TEXT NOT NULL DEFAULT '',
      is_owner BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    sql`CREATE INDEX IF NOT EXISTS idx_console_messages_created_at ON console_messages (created_at DESC)`,
  ]).then(() => {}).catch(error => {
    schema = undefined
    throw error
  })
  return schema
}

export function getClientIp(request: Request) {
  return request.headers.get('x-forwarded-for')?.split(',')[0].trim() || request.headers.get('x-real-ip')?.trim() || 'unknown'
}

export function getOwnerIps() {
  return (process.env.OWNER_IPS ?? '').split(',').map(ip => ip.trim()).filter(Boolean)
}

export function isOwnerIp(ip: string) {
  return getOwnerIps().includes(ip)
}

export function safeDecode(val: string | null) {
  try { return decodeURIComponent(val ?? '') } catch { return val ?? '' }
}

export function requestPath(path: unknown) {
  return typeof path === 'string' && path ? path.slice(0, 200) : '/'
}

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function readInsights(sql: Sql, limit = 50, includeOwnerLogs = true) {
  await ensureSchema(sql)
  const ownerIps = getOwnerIps()
  const external = sql`NOT is_owner AND NOT (ip = ANY(${ownerIps}::text[]))`
  const [[summary], recentUniqueVisitors, consoleMessages] = await sql.transaction([
    sql`SELECT (COUNT(DISTINCT ip) FILTER (WHERE ${external}))::int AS "uniqueVisitorsExclOwner",
        (COUNT(*) FILTER (WHERE ${external}))::int AS "totalVisitsExclOwner", COUNT(*)::int AS "totalVisitsAll" FROM visits`,
    sql`SELECT ip, country, city, COUNT(*)::int AS hits, MIN(created_at) AS first_seen, MAX(created_at) AS last_seen
        FROM visits WHERE ${external} GROUP BY ip, country, city ORDER BY last_seen DESC LIMIT 30`,
    sql`SELECT * FROM console_messages WHERE ${includeOwnerLogs} OR (${external}) ORDER BY created_at DESC, id DESC LIMIT ${limit}`,
  ], { isolationLevel: 'RepeatableRead', readOnly: true })
  return { summary: { ...summary, excludedOwnerIps: ownerIps }, recentUniqueVisitors, consoleMessages }
}
