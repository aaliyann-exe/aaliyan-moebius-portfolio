import { getClientIp, getSql, json, safeDecode, visitorId, type Sql } from './_db.js'

let table: Promise<unknown> | undefined
function ensureTable(sql: Sql) {
  table ??= sql.transaction([
    sql`CREATE TABLE IF NOT EXISTS signal_echoes (
      id BIGSERIAL PRIMARY KEY, nx REAL NOT NULL, ny REAL NOT NULL,
      city TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    sql`ALTER TABLE signal_echoes ADD COLUMN IF NOT EXISTS visitor TEXT NOT NULL DEFAULT ''`,
  ]).catch(error => { table = undefined; throw error })
  return table
}

const unit = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : null
const geo = (request: Request, key: string) =>
  safeDecode(request.headers.get('x-vercel-ip-' + key)).replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80)

export async function GET() {
  const sql = getSql()
  if (!sql) return json({ error: 'database_unconfigured' }, 503)
  try {
    await ensureTable(sql)
    const echoes = await sql`SELECT nx, ny, city, country, created_at FROM signal_echoes ORDER BY id DESC LIMIT 25`
    return json({ echoes }, 200, 'public, s-maxage=15, stale-while-revalidate=60')
  } catch { return json({ error: 'database_unavailable' }, 503) }
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin !== new URL(request.url).origin) return json({ error: 'origin_mismatch' }, 403)
  let body: { nx?: unknown, ny?: unknown } | null = null
  try { body = JSON.parse(await request.text()) } catch { body = null }
  const nx = unit(body?.nx), ny = unit(body?.ny)
  if (nx === null || ny === null) return json({ error: 'invalid_request' }, 400)
  const sql = getSql()
  if (!sql) return json({ error: 'database_unconfigured' }, 503)
  try {
    await ensureTable(sql)
    const visitor = visitorId(getClientIp(request))
    // one visitor can add to the line, not redraw it: three points an hour
    const [, [echo]] = await sql.transaction([
      sql`SELECT pg_advisory_xact_lock(71844, hashtext(${visitor}))`,
      sql`INSERT INTO signal_echoes (nx, ny, city, country, visitor)
        SELECT ${nx}, ${ny}, ${geo(request, 'city')}, ${geo(request, 'country')}, ${visitor}
        WHERE (SELECT count(*) FROM signal_echoes WHERE visitor = ${visitor} AND created_at >= now() - interval '1 hour') < 3
        RETURNING nx, ny, city, country, created_at`,
      sql`DELETE FROM signal_echoes WHERE id NOT IN (SELECT id FROM signal_echoes ORDER BY id DESC LIMIT 100)`,
    ], { isolationLevel: 'ReadCommitted' })
    return echo ? json({ echo }) : json({ error: 'rate_limited' }, 429)
  } catch { return json({ error: 'database_unavailable' }, 503) }
}
