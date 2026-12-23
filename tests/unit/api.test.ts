import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { coarseCoordinate, getClientIp, isOwnerIp, referrerOrigin, requestPath, safeDecode, visitorId } from '../../api/_db'
import { GET, POST } from '../../api/signals'
import { parseUserAgent } from '../../api/visit'

beforeEach(() => {
  vi.stubEnv('DATABASE_URL', '')
  vi.stubEnv('ADMIN_SECRET', '')
  vi.stubEnv('VISITOR_KEY', 'test-key')
})
afterEach(() => vi.unstubAllEnvs())

describe('visitor privacy', () => {
  it('stores a stable id that does not contain the address', () => {
    const id = visitorId('203.0.113.7')
    expect(id).toMatch(/^v_[\w-]{22}$/)
    expect(id).toBe(visitorId('203.0.113.7'))
    expect(id).not.toBe(visitorId('203.0.113.8'))
  })
  it('refuses to hash without a key', () => {
    vi.stubEnv('VISITOR_KEY', '')
    expect(visitorId('203.0.113.7')).toBe('unknown')
  })
  it('rounds coordinates and drops the referring page', () => {
    expect(coarseCoordinate('33.6844')).toBe('33.7')
    expect(coarseCoordinate('nope')).toBe('')
    expect(referrerOrigin('https://example.com/search?q=secret')).toBe('https://example.com')
    expect(referrerOrigin('javascript:alert(1)')).toBe('')
  })
})

describe('request helpers', () => {
  it('takes the first forwarded address', () => {
    expect(getClientIp(new Request('https://a.test', { headers: { 'x-forwarded-for': '203.0.113.7, 10.0.0.1' } }))).toBe('203.0.113.7')
    expect(getClientIp(new Request('https://a.test'))).toBe('unknown')
  })
  it('matches owner addresses from the list', () => {
    vi.stubEnv('OWNER_IPS', '203.0.113.7, 203.0.113.8')
    expect(isOwnerIp('203.0.113.8')).toBe(true)
    expect(isOwnerIp('203.0.113.9')).toBe(false)
  })
  it('survives bad input', () => {
    expect(safeDecode('%E0%A4%A')).toBe('%E0%A4%A')
    expect(requestPath(12)).toBe('/')
    expect(requestPath('x'.repeat(500))).toHaveLength(200)
  })
  it('reads the device from the user agent', () => {
    expect(parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile Safari/604.1'))
      .toEqual({ deviceType: 'Mobile', browser: 'Safari', os: 'iOS' })
    expect(parseUserAgent('Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36 Edg/140.0'))
      .toEqual({ deviceType: 'Desktop', browser: 'Edge', os: 'Windows' })
  })
})

describe('signals endpoint', () => {
  const post = (body: string, origin = 'https://a.test') =>
    POST(new Request('https://a.test/api/signals', { method: 'POST', headers: { origin }, body }))
  it('rejects other origins and bad bodies before touching the database', async () => {
    expect((await post('{"nx":0.5,"ny":0.5}', 'https://evil.test')).status).toBe(403)
    expect((await post('not json')).status).toBe(400)
    expect((await post('{"nx":"0.5","ny":0.5}')).status).toBe(400)
  })
  it('says so when there is no database', async () => {
    expect((await post('{"nx":0.5,"ny":0.5}')).status).toBe(503)
    expect((await GET()).status).toBe(503)
  })
})
