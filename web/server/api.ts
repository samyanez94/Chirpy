import { searchError } from '../shared/search.ts'
import express, { type RequestHandler } from 'express'
import { validateDraft } from '../shared/draft.ts'

const parseJson = express.json({ limit: '16kb', inflate: false })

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
    const post = /^\/posts\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}(\/like)?$/i.exec(path)
    const create = path === '/posts'
    if (!post && !create && path !== '/profile' && path !== '/feed' && path !== '/search') {
      return fail(404, 'not_found', 'Unknown API route.')
    }
    const methods = post ? (post[1] ? ['POST', 'DELETE'] : ['DELETE']) : create ? ['POST'] : ['GET']
    if (!methods.includes(req.method)) {
      res.set('Allow', methods.join(', '))
      return fail(405, 'method_not_allowed', 'Unsupported request method.')
    }
    if (post || create) {
      if (env.CHIRPY_READ_ONLY === 'true') {
        return fail(403, 'read_only', 'This preview is read-only.')
      }
      const expected = env.CHIRPY_WEB_ORIGIN || req.protocol + '://' + req.headers.host
      if (
        req.headers.origin !== expected ||
        (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
      ) {
        return fail(403, 'forbidden', 'A same-origin request is required.')
      }
      if (query) return fail(400, 'invalid_request', 'Writes do not accept query parameters.')
      if (
        post &&
        (req.headers['transfer-encoding'] || Number(req.headers['content-length'] ?? 0) !== 0)
      ) {
        return fail(400, 'invalid_request', 'This request does not accept a body.')
      }
    }
    if (
      !origin ||
      !key ||
      !['https:', 'http:'].includes(origin.protocol) ||
      origin.username ||
      origin.password ||
      origin.pathname !== '/' ||
      origin.search ||
      origin.hash
    ) {
      return fail(
        503,
        'configuration_error',
        'Configure CHIRPY_API_BASE_URL and CHIRPY_API_KEY on the server.',
      )
    }
    const headers: Record<string, string> = { 'X-Chirpy-API-Key': key }
    let body: string | undefined
    if (create) {
      if (!req.is('application/json')) return fail(415, 'invalid_request', 'Expected JSON.')
      const parsed = await new Promise<boolean>((resolve) =>
        parseJson(req, res, (error) => resolve(!error)),
      )
      const payload = req.body
      if (!parsed || typeof payload?.text !== 'string' || Object.keys(payload).length !== 1) {
        return fail(400, 'invalid_request', 'Send only a text string.')
      }
      const draft = validateDraft(payload.text)
      if (!draft.valid) return fail(400, 'invalid_request', draft.error ?? 'Enter some text.')
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify({ text: draft.text })
    }
    const url = new URL('/functions/v1' + path, origin)
    const params = new URLSearchParams(query)
    if (path === '/search') {
      if (params.getAll('q').length !== 1 || searchError(params.get('q') ?? '')) {
        return fail(400, 'invalid_request', 'Enter one search term of 2–100 characters.')
      }
    }
    const allowed =
      path === '/search' ? ['q', 'limit', 'cursor'] : ['profile_id', 'limit', 'cursor']
    for (const [name, value] of params) {
      if (path === '/profile' || !allowed.includes(name)) {
        return fail(400, 'invalid_request', 'Unsupported query parameter.')
      }
      url.searchParams.append(name, value)
    }

    try {
      const upstream = await fetch(url, {
        method: req.method,
        headers,
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      })
      const requestID = upstream.headers.get('x-request-id')
      if (requestID) res.set('x-request-id', requestID)
      if (upstream.status === 204) {
        res.status(204).end()
        return
      }
      const data = await upstream.json()
      res.status(upstream.status).json(data)
    } catch {
      fail(502, 'upstream_error', 'Chirpy is temporarily unavailable.')
    }
  }
}
