// @vitest-environment node
import { createServer } from 'node:http'
import type { Server } from 'node:http'
import { once } from 'node:events'
import express from 'express'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import { api } from './api.ts'
import { getFeed, getProfile, searchPosts } from '../src/api/client'

const servers: Server[] = []
async function listen(server: Server) {
  servers.push(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Missing port')
  return 'http://127.0.0.1:' + address.port
}

const calls: string[] = []
let base: string
let unconfigured: string
let upstreamOrigin: string
const rawFetch = fetch
beforeAll(async () => {
  upstreamOrigin = await listen(
    createServer((req, res) => {
      calls.push(req.url!)
      if (req.headers['x-chirpy-api-key'] !== 'server-only' || req.headers.cookie) {
        res.writeHead(401).end('{}')
        return
      }
      if (
        req.url === '/functions/v1/posts/00000000-0000-4000-8000-000000000001' &&
        req.method === 'DELETE'
      ) {
        res.writeHead(204, { 'x-request-id': 'delete-1' }).end()
        return
      }
      if (req.url === '/functions/v1/posts') {
        let data = ''
        req.setEncoding('utf8')
        req.on('data', (part) => {
          data += part
        })
        req.on('end', () =>
          res.writeHead(201).end(
            JSON.stringify({
              method: req.method,
              type: req.headers['content-type'],
              data,
            }),
          ),
        )
        return
      }
      if (req.url?.endsWith('/like')) {
        res.end(JSON.stringify({ method: req.method }))
        return
      }
      if (req.url === '/functions/v1/profile') {
        res.setHeader('x-request-id', 'trace-1')
        res
          .writeHead(503)
          .end(JSON.stringify({ error: { code: 'unavailable', message: 'Try later' } }))
        return
      }
      if (req.url?.includes('cursor=redirect')) {
        res.writeHead(302, { location: '/unexpected' }).end()
        return
      }
      res.end(JSON.stringify({ posts: [], nextCursor: null, hasMore: false }))
    }),
  )
  base = await listen(
    createServer(
      express().use(
        '/api',
        api({
          CHIRPY_API_KEY: 'server-only',
          CHIRPY_API_BASE_URL: upstreamOrigin,
        }),
      ),
    ),
  )
  unconfigured = await listen(createServer(express().use('/api', api({}))))
  vi.stubGlobal('fetch', (url: string | URL, init?: RequestInit) =>
    rawFetch(new URL(url, base), init),
  )
})

afterAll(async () => {
  vi.unstubAllGlobals()
  await Promise.all(
    servers.map((server) => new Promise<void>((resolve) => server.close(() => resolve()))),
  )
})

test('feed parameters round trip through the typed client and adapter', async () => {
  const page = await getFeed({ cursor: 'a+/=?& b', profileId: 'bird' })
  expect(page).toEqual({ posts: [], nextCursor: null, hasMore: false })
  expect(calls.at(-1)).toBe('/functions/v1/feed?limit=20&cursor=a%2B%2F%3D%3F%26+b&profile_id=bird')
})

test('only the server supplies credentials', async () => {
  const response = await fetch('/api/feed', {
    headers: { cookie: 'private=1', 'x-chirpy-api-key': 'browser' },
  })
  expect(response.status).toBe(200)
  expect(await response.text()).not.toContain('server-only')
})

test('retains the upstream error and correlation ID', async () => {
  await expect(getProfile()).rejects.toMatchObject({
    status: 503,
    code: 'unavailable',
    message: 'Try later',
    requestID: 'trace-1',
  })
})

test('does not follow redirects with the key', async () => {
  await expect(getFeed({ cursor: 'redirect' })).rejects.toMatchObject({ status: 502 })
  expect(calls).not.toContain('/unexpected')
})

test('rejects unsupported operations and missing configuration before forwarding', async () => {
  const count = calls.length
  expect((await fetch('/api/posts')).status).toBe(405)
  expect((await fetch('/api/feed?scenario=slow')).status).toBe(400)
  expect((await fetch('/api/feed', { method: 'POST' })).status).toBe(405)
  expect((await fetch('/api/profile', { method: 'DELETE' })).status).toBe(405)
  const response = await fetch(unconfigured + '/api/profile')
  expect(response.status).toBe(503)
  expect(await response.json()).toMatchObject({ error: { code: 'configuration_error' } })
  expect(calls).toHaveLength(count)
})

test('search encodes the exact trimmed term and cursor, rejecting invalid requests locally', async () => {
  await searchPosts('  Bagel & +  ', { cursor: 'x+y' })
  expect(calls.at(-1)).toBe('/functions/v1/search?q=Bagel+%26+%2B&limit=20&cursor=x%2By')
  const count = calls.length
  for (const params of ['', 'q=x', 'q=ab%00', 'q=ab&q=cd', 'q=ab&profile_id=1']) {
    expect((await fetch('/api/search?' + params)).status).toBe(400)
  }
  expect((await fetch('/api/search?q=ab', { method: 'POST' })).status).toBe(405)
  expect(calls).toHaveLength(count)
})

test('only same-origin bodyless like and unlike requests reach the upstream post route', async () => {
  const path = '/posts/00000000-0000-4000-8000-000000000001/like'
  const url = '/api' + path
  const headers = { origin: base }
  const before = calls.length
  expect((await fetch(url, { method: 'POST' })).status).toBe(403)
  expect(
    (await fetch(url, { method: 'DELETE', headers: { origin: 'https://other.example' } })).status,
  ).toBe(403)
  expect((await fetch(url, { method: 'POST', headers, body: '{}' })).status).toBe(400)
  expect((await fetch(url + '?x=y', { method: 'POST', headers })).status).toBe(400)
  expect((await fetch(url)).status).toBe(405)
  expect((await fetch('/api/posts/bad/like', { method: 'POST', headers })).status).toBe(404)
  expect(calls).toHaveLength(before)
  for (const method of ['POST', 'DELETE']) {
    const response = await fetch(url, { method, headers })
    expect(await response.json()).toEqual({ method })
    expect(calls.at(-1)).toBe('/functions/v1' + path)
  }
})

test('publishing forwards only valid trimmed JSON from the same origin', async () => {
  const send = (body: string, origin = base, type = 'application/json') =>
    fetch('/api/posts', { method: 'POST', body, headers: { origin, 'Content-Type': type } })
  const count = calls.length
  expect((await send('{}', 'https://other.example')).status).toBe(403)
  expect((await send('{}', base, 'text/plain')).status).toBe(415)
  expect((await send('{')).status).toBe(400)
  for (const payload of [
    { text: '  ' },
    { text: 'x\0' },
    { text: 1 },
    { text: 'x', id: '1' },
    { text: '🐦'.repeat(301) },
  ]) {
    expect((await send(JSON.stringify(payload))).status).toBe(400)
  }
  expect(calls).toHaveLength(count)
  for (const text of ['🐦', '🐦'.repeat(300)]) {
    const response = await send(JSON.stringify({ text: '  ' + text + '\n' }))
    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({
      method: 'POST',
      type: 'application/json',
      data: JSON.stringify({ text }),
    })
  }
})

test('deletion accepts only same-origin bodyless DELETE and preserves an empty 204', async () => {
  const path = '/api/posts/00000000-0000-4000-8000-000000000001'
  const options = { method: 'DELETE', headers: { origin: base } }
  const before = calls.length
  expect(
    (await fetch(path, { method: 'DELETE', headers: { origin: 'https://other.example' } })).status,
  ).toBe(403)
  expect((await fetch(path, { ...options, body: '{}' })).status).toBe(400)
  expect((await fetch(path + '?id=1', options)).status).toBe(400)
  expect((await fetch(path, { ...options, method: 'POST' })).status).toBe(405)
  expect((await fetch('/api/posts/invalid', options)).status).toBe(404)
  expect(calls).toHaveLength(before)
  const response = await fetch(path, options)
  expect(response.status).toBe(204)
  expect(response.headers.get('x-request-id')).toBe('delete-1')
  expect(await response.text()).toBe('')
})

test('read-only recovery mode blocks all writes before forwarding and keeps reads available', async () => {
  const preview = await listen(
    createServer(
      express().use(
        '/api',
        api({
          CHIRPY_READ_ONLY: 'true',
          CHIRPY_API_KEY: 'server-only',
          CHIRPY_API_BASE_URL: upstreamOrigin,
        }),
      ),
    ),
  )
  const post = '/posts/00000000-0000-4000-8000-000000000001'
  const before = calls.length
  for (const [method, path] of [
    ['POST', '/posts'],
    ['DELETE', post],
    ['POST', post + '/like'],
    ['DELETE', post + '/like'],
  ]) {
    const res = await fetch(preview + '/api' + path, { method, headers: { origin: preview } })
    expect(res.status).toBe(403)
    expect(await res.json()).toMatchObject({ error: { code: 'read_only' } })
  }
  expect(calls).toHaveLength(before)
  expect((await fetch(preview + '/api/feed')).status).toBe(200)
})
