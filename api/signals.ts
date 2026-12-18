import { getSql, json, safeDecode, type Sql } from './_db.js'

let table: Promise<unknown> | undefined
function ensureTable(sql: Sql) {
  table ??= sql`CREATE TABLE IF NOT EXISTS signal_echoes (
    id BIGSERIAL PRIMARY KEY, nx REAL NOT NULL, ny REAL NOT NULL,
    city TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`.catch(error => { table = undefined; throw error })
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
  if (origin && origin !== new URL(request.url).origin) return json({ error: 'origin_mismatch' }, 403)
  let body: { nx?: unknown, ny?: unknown } | null = null
  try { body = JSON.parse(await request.text()) } catch { body = null }
  const nx = unit(body?.nx), ny = unit(body?.ny)
  if (nx === null || ny === null) return json({ error: 'invalid_request' }, 400)
  const sql = getSql()
  if (!sql) return json({ error: 'database_unconfigured' }, 503)
  try {
    await ensureTable(sql)
    const [[echo]] = await sql.transaction([
      sql`INSERT INTO signal_echoes (nx, ny, city, country)
        VALUES (${nx}, ${ny}, ${geo(request, 'city')}, ${geo(request, 'country')})
        RETURNING nx, ny, city, country, created_at`,
      sql`DELETE FROM signal_echoes WHERE id NOT IN (SELECT id FROM signal_echoes ORDER BY id DESC LIMIT 100)`,
    ])
    return json({ echo })
  } catch { return json({ error: 'database_unavailable' }, 503) }
}
