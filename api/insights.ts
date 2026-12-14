import { createHash, timingSafeEqual } from 'node:crypto'
import { getSql, json, readInsights } from './_db.js'

declare const process: { env: Record<string, string | undefined> }

const digest = (value: string) => createHash('sha256').update(value).digest()

export async function GET(request: Request) {
  const secret = process.env.ADMIN_SECRET
  if (!secret) return json({ error: 'admin_unconfigured' }, 503)
  const params = new URL(request.url).searchParams
  const bearer = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]
  const token = bearer || request.headers.get('x-admin-secret') || params.get('secret')
  if (!token || !timingSafeEqual(digest(token), digest(secret))) return json({ error: 'unauthorized' }, 401)
  const rawLimit = Number(params.get('limit') ?? 50)
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(200, Math.trunc(rawLimit))) : 50
  try {
    const sql = getSql()
    if (!sql) return json({ error: 'database_unconfigured' }, 503)
    return json(await readInsights(sql, limit, params.get('includeOwnerLogs') !== 'false'))
  } catch {
    return json({ error: 'database_unavailable' }, 503)
  }
}
