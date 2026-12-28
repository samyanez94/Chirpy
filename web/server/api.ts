import { searchError } from '../shared/search.ts'
import type { RequestHandler } from 'express'

export function api(env: NodeJS.ProcessEnv): RequestHandler {
  const key = env.CHIRPY_API_KEY?.trim()
  const base = env.CHIRPY_API_BASE_URL?.trim()
  const origin = base && URL.canParse(base) ? new URL(base) : null

  return async (req, res) => {
    res.set('Cache-Control', 'no-store')
    const fail = (status: number, code: string, message: string) => {
      res.status(status).json({ error: { code, message } })
    }
    const [path, query] = req.url.split(/\?(.*)/s)
    const like = /^\/posts\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\/like$/i.test(path)
    if (!like && path !== '/profile' && path !== '/feed' && path !== '/search') {
      return fail(404, 'not_found', 'Unknown API route.')
    }
    const methods = like ? ['POST', 'DELETE'] : ['GET']
    if (!methods.includes(req.method)) {
      res.set('Allow', methods.join(', '))
      return fail(405, 'method_not_allowed', 'Unsupported request method.')
    }
    if (like) {
      const expected = env.CHIRPY_WEB_ORIGIN || req.protocol + '://' + req.headers.host
      if (req.headers.origin !== expected || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) {
        return fail(403, 'forbidden', 'A same-origin request is required.')
      }
      if (query || req.headers['transfer-encoding'] || Number(req.headers['content-length'] ?? 0) !== 0) {
        return fail(400, 'invalid_request', 'Likes do not accept parameters or a body.')
      }
    }
    if (!origin || !key || !['https:', 'http:'].includes(origin.protocol)
        || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) {
      return fail(503, 'configuration_error', 'Configure CHIRPY_API_BASE_URL and CHIRPY_API_KEY on the server.')
    }
    const url = new URL('/functions/v1' + path, origin)
    const params = new URLSearchParams(query)
    if (path === '/search') {
      if (params.getAll('q').length !== 1 || searchError(params.get('q') ?? '')) {
        return fail(400, 'invalid_request', 'Enter one search term of 2–100 characters.')
      }
    }
    const allowed = path === '/search' ? ['q', 'limit', 'cursor'] : ['profile_id', 'limit', 'cursor']
    for (const [name, value] of params) {
      if (path === '/profile' || !allowed.includes(name)) {
        return fail(400, 'invalid_request', 'Unsupported query parameter.')
      }
      url.searchParams.append(name, value)
    }

    try {
      const upstream = await fetch(url, {
        method: req.method,
        headers: { 'X-Chirpy-API-Key': key },
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      })
      const data = await upstream.json()
      const requestID = upstream.headers.get('x-request-id')
      if (requestID) res.set('x-request-id', requestID)
      res.status(upstream.status).json(data)
    } catch {
      fail(502, 'upstream_error', 'Chirpy is temporarily unavailable.')
    }
  }
}
