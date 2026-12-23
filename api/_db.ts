import { createHmac } from 'node:crypto'
import { neon } from '@neondatabase/serverless'

declare const process: { env: Record<string, string | undefined> }

export type Sql = ReturnType<typeof neon<false, false>>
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
    sql`ALTER TABLE visits
      ADD COLUMN IF NOT EXISTS session_id TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS region TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS latitude TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS longitude TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS referrer TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS utm_source TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS device_type TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS browser TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS os TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS viewport TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS duration_ms INTEGER NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS max_scroll_pct SMALLINT NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS sections_viewed JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS projects_viewed JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS clicks_count INTEGER NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS last_ping_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`,
    sql`CREATE INDEX IF NOT EXISTS idx_visits_session_ip ON visits (session_id, ip)`,
    sql`CREATE TABLE IF NOT EXISTS admin_passkeys (
      id TEXT PRIMARY KEY, rp_id TEXT NOT NULL, public_key BYTEA NOT NULL, counter BIGINT NOT NULL DEFAULT 0,
      transports JSONB NOT NULL DEFAULT '[]'::jsonb, device_label TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), last_used_at TIMESTAMPTZ)`,
    sql`CREATE TABLE IF NOT EXISTS admin_challenges (id TEXT PRIMARY KEY, purpose TEXT NOT NULL, challenge TEXT NOT NULL,
      rp_id TEXT NOT NULL, ip TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL)`,
    sql`CREATE TABLE IF NOT EXISTS admin_auth_attempts (id BIGSERIAL PRIMARY KEY, ip TEXT NOT NULL,
      succeeded BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`,
    sql`CREATE INDEX IF NOT EXISTS idx_admin_attempts_ip_time ON admin_auth_attempts (ip, created_at DESC)`,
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

// Hot routes skip the DDL on cold start: it runs only after a query hits a missing table (42P01)
// or column (42703, legacy visits table). The failed statement/transaction is atomic, so retrying is safe.
export async function withSchema<T>(sql: Sql, query: () => PromiseLike<T>): Promise<T> {
  try {
    return await query()
  } catch (error) {
    const code = (error as { code?: string } | null)?.code
    if (code !== '42P01' && code !== '42703') throw error
    schema = undefined // this instance's memoised run predates the failure
    await ensureSchema(sql)
    return await query()
  }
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

/**
 * Stable pseudonym for a visitor: counts and rate limits need "same visitor?", never the address itself.
 * Keyed, so the short list of possible IPv4 addresses cannot be hashed back into real ones.
 * Rows written before this existed still hold raw addresses.
 */
export function visitorId(ip: string) {
  const key = process.env.VISITOR_KEY || process.env.ADMIN_SECRET || process.env.DATABASE_URL
  if (!key || ip === 'unknown') return 'unknown'
  return 'v_' + createHmac('sha256', key).update('visitor|' + ip).digest('base64url').slice(0, 22)
}

/** One decimal is about 11 km: enough for a dot on the world map, too coarse for a street. */
export function coarseCoordinate(value: string) {
  const n = Number.parseFloat(value)
  return Number.isFinite(n) ? n.toFixed(1) : ''
}

/** Which site sent them, without the page or the search terms they came from. */
export function referrerOrigin(value: string) {
  try {
    const url = new URL(value)
    return /^https?:$/.test(url.protocol) ? url.origin : ''
  } catch { return '' }
}

export function safeDecode(val: string | null) {
  try { return decodeURIComponent(val ?? '') } catch { return val ?? '' }
}

export function requestPath(path: unknown) {
  return typeof path === 'string' && path ? path.slice(0, 200) : '/'
}

export function json(body: unknown, status = 200, cacheControl = 'no-store') {
  return Response.json(body, { status, headers: { 'Cache-Control': cacheControl } })
}

type InsightsOptions = { limit?: number, includeOwnerLogs?: boolean, excludeOwner?: boolean, range?: '24h' | '7d' | '30d' | 'all' }

export async function readInsights(sql: Sql, limitOrOptions: number | InsightsOptions = 50, includeOwnerLogs = true) {
  await ensureSchema(sql)
  const options = typeof limitOrOptions === 'number' ? { limit: limitOrOptions, includeOwnerLogs } : limitOrOptions
  const limit = Math.max(1, Math.min(200, Math.trunc(options.limit || 50)))
  const range = options.range ?? 'all'
  const interval = { '24h': '24 hours', '7d': '7 days', '30d': '30 days', all: null }[range]
  const period = sql`(${interval}::interval IS NULL OR created_at >= now() - ${interval}::interval)`
  const ownerIps = getOwnerIps()
  const ownerKeys = [...ownerIps, ...ownerIps.map(visitorId)]
  const external = sql`NOT is_owner AND NOT (ip = ANY(${ownerKeys}::text[]))`
  const visible = sql`(${options.excludeOwner === false} OR (${external}))`
  const cohort = sql`FROM visits WHERE ${period} AND ${visible}`
  const breakdown = (field: 'device_type' | 'browser' | 'os') => sql`SELECT coalesce(nullif(${sql.unsafe(field)}, ''), 'Unknown') AS name,
    count(*)::int AS visits ${cohort} GROUP BY 1 ORDER BY visits DESC, name`
  const [[counts], [metrics], recentUniqueVisitors, consoleMessages, timeseries, locations, referrers,
    deviceTypes, browsers, oses, sectionsFunnel, topProjects, recentSessions] = await sql.transaction([
    sql`SELECT (COUNT(DISTINCT ip) FILTER (WHERE ${external}))::int AS "uniqueVisitorsExclOwner",
        (COUNT(*) FILTER (WHERE ${external}))::int AS "totalVisitsExclOwner", COUNT(*)::int AS "totalVisitsAll" FROM visits WHERE ${period}`,
    sql`SELECT coalesce(avg(duration_ms),0)::int AS "avgDurationMs",
        coalesce(percentile_cont(0.5) WITHIN GROUP (ORDER BY duration_ms),0)::int AS "medianDurationMs",
        coalesce(avg(max_scroll_pct),0)::int AS "avgScrollPct", coalesce(sum(clicks_count),0)::float8 AS "totalClicks",
        coalesce(avg((duration_ms < 10000 AND max_scroll_pct < 15)::int)*100,0)::int AS "bounceRatePct",
        (count(DISTINCT ip) FILTER (WHERE last_ping_at >= now()-interval '24 hours'))::int AS "activeLast24h" ${cohort}`,
    sql`SELECT ip, country, city, COUNT(*)::int AS hits, MIN(created_at) AS first_seen, MAX(created_at) AS last_seen
        ${cohort} GROUP BY ip, country, city ORDER BY last_seen DESC LIMIT 30`,
    sql`SELECT * FROM console_messages WHERE ${period} AND (${options.includeOwnerLogs !== false} OR (${external}))
        ORDER BY created_at DESC, id DESC LIMIT ${limit}`,
    sql`SELECT date_trunc(${range === '24h' ? 'hour' : 'day'},created_at,'UTC') AS bucket, count(*)::int AS visits,
        count(DISTINCT ip)::int AS "uniqueVisitors" ${cohort} GROUP BY 1 ORDER BY 1`,
    sql`SELECT country, city, region, count(*)::int AS visits, count(DISTINCT ip)::int AS "uniqueVisitors",
        avg(duration_ms)::int AS "avgDurationMs", max(nullif(latitude,'')) AS latitude, max(nullif(longitude,'')) AS longitude
        ${cohort} GROUP BY country, city, region ORDER BY visits DESC`,
    sql`SELECT coalesce(nullif(utm_source,''),nullif(substring(referrer from '^https?://([^/?#]+)'),''),'Direct') AS source,
        count(*)::int AS visits, count(DISTINCT ip)::int AS "uniqueVisitors" ${cohort} GROUP BY 1 ORDER BY visits DESC`,
    breakdown('device_type'), breakdown('browser'), breakdown('os'),
    sql`WITH cohort AS (SELECT sections_viewed ${cohort}) SELECT act AS name, count(sections_viewed)::int AS visits
        FROM unnest(ARRAY['hero','philosophy','work','stack','worlds','about','contact']) WITH ORDINALITY acts(act, position)
        LEFT JOIN cohort ON sections_viewed ? act GROUP BY act, position ORDER BY position`,
    sql`WITH cohort AS (SELECT projects_viewed ${cohort}) SELECT name, count(*)::int AS visits
        FROM cohort CROSS JOIN LATERAL jsonb_array_elements_text(projects_viewed) p(name) GROUP BY name ORDER BY visits DESC, name LIMIT 20`,
    sql`SELECT * ${cohort} ORDER BY created_at DESC, id DESC LIMIT 40`,
  ], { isolationLevel: 'RepeatableRead', readOnly: true })
  return { summary: { ...counts, ...metrics, excludedOwnerIps: ownerIps, range }, recentUniqueVisitors, consoleMessages,
    timeseries, locations, referrers, devices: { deviceTypes, browsers, oses }, engagement: { sectionsFunnel, topProjects }, recentSessions }
}
