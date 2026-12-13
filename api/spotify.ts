declare const process: { env: Record<string, string | undefined> }

const TOKEN_URL = 'https://accounts.spotify.com/api/token'
const PLAYER_URL = 'https://api.spotify.com/v1/me/player'

interface Track {
  name: string
  duration_ms: number
  artists?: { name: string }[]
  album?: { name: string; images?: { url: string; width: number | null }[] }
  external_urls?: { spotify?: string }
}

function reply(body: Record<string, unknown>): Response {
  return Response.json(body, {
    headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=15' },
  })
}

function describe(track: Track) {
  const images = track.album?.images ?? []
  return {
    title: track.name,
    artist: (track.artists ?? []).map((a) => a.name).join(', '),
    album: track.album?.name ?? '',
    // images are widest first; the middle one (300px) is enough for the card
    albumImageUrl: (images[1] ?? images[0])?.url ?? '',
    songUrl: track.external_urls?.spotify ?? '',
    durationMs: track.duration_ms,
  }
}

async function accessToken(id: string, secret: string, refreshToken: string): Promise<string> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${id}:${secret}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
  })
  if (!res.ok) throw new Error(`token ${res.status}`)
  return ((await res.json()) as { access_token: string }).access_token
}

export async function GET(): Promise<Response> {
  const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: refresh } = process.env
  if (!id || !secret || !refresh) return reply({ isPlaying: false, configured: false })

  try {
    const headers = { Authorization: `Bearer ${await accessToken(id, secret, refresh)}` }

    const now = await fetch(`${PLAYER_URL}/currently-playing`, { headers })
    if (now.status !== 204) {
      if (!now.ok) throw new Error(`currently-playing ${now.status}`)
      const data = (await now.json()) as {
        is_playing: boolean
        progress_ms: number | null
        currently_playing_type: string
        item: Track | null
      }
      // episodes and ads fall through to the last played track
      if (data.item && data.currently_playing_type === 'track') {
        return reply({
          configured: true,
          isPlaying: data.is_playing,
          recentlyPlayed: false,
          progressMs: data.progress_ms ?? 0,
          ...describe(data.item),
        })
      }
    }

    const recent = await fetch(`${PLAYER_URL}/recently-played?limit=1`, { headers })
    if (!recent.ok) throw new Error(`recently-played ${recent.status}`)
    const last = ((await recent.json()) as { items: { track: Track }[] }).items[0]?.track
    if (!last) return reply({ configured: true, isPlaying: false, recentlyPlayed: false })

    return reply({ configured: true, isPlaying: false, recentlyPlayed: true, progressMs: 0, ...describe(last) })
  } catch (error) {
    console.error('spotify:', error instanceof Error ? error.message : 'request failed')
    return reply({ configured: true, isPlaying: false, recentlyPlayed: false })
  }
}
