import { createServer } from 'node:http'

// Only used by Playwright. Never send real credentials to a test server.
createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json')
  if (req.url === '/') return res.end('{}')
  if (req.headers['x-chirpy-api-key'] !== 'web-test-sentinel') {
    res.writeHead(403).end('{}')
    return
  }
  const author = { id: '1', displayName: 'Test Sparrow', username: 'testbird', avatarURL: null }
  if (req.url === '/functions/v1/profile') return res.end(JSON.stringify(author))
  const profile = req.url?.endsWith('&profile_id=1')
  const filter = profile ? '&profile_id=1' : ''
  const next = req.url === '/functions/v1/feed?limit=20&cursor=page%2B2' + filter
  if (!next && req.url !== '/functions/v1/feed?limit=20' + filter) return res.writeHead(404).end('{}')
  const posts = Array.from({ length: next ? 1 : 20 }, (_, index) => ({
    id: String(next ? 21 : index + 1), author, text: (profile ? 'My ' : '') + (next ? 'Last crumb' : 'Crumb ' + (index + 1)),
    createdAt: '2026-01-01T00:00:00Z', imageURL: null, isLiked: false, likeCount: 3,
  }))
  res.end(JSON.stringify({ posts, hasMore: !next, nextCursor: next ? null : 'page+2' }))
}).listen(4174, '127.0.0.1')
