import { createServer } from 'node:http'

function postId(number: number) {
  return '00000000-0000-4000-8000-' + String(number).padStart(12, '0')
}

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
  if (req.url === '/functions/v1/posts' && req.method === 'POST') {
    let body = ''
    req.setEncoding('utf8')
    req.on('data', (part) => {
      body += part
    })
    req.on('end', () => {
      const { text } = JSON.parse(body)
      res.writeHead(201).end(
        JSON.stringify({
          id: postId(22),
          author,
          text,
          imageURL: null,
          createdAt: '2026-01-02T00:00:00Z',
          isLiked: false,
          likeCount: 0,
        }),
      )
    })
    return
  }
  const url = new URL(req.url!, 'http://localhost')
  if (url.pathname === '/functions/v1/posts/' + postId(1) && req.method === 'DELETE') {
    return res.writeHead(204).end()
  }
  if (url.pathname === '/functions/v1/posts/' + postId(1) + '/like') {
    const liked = req.method === 'POST'
    return res.end(
      JSON.stringify({ postID: postId(1), isLiked: liked, likeCount: liked ? 37 : 35 }),
    )
  }
  if (url.pathname === '/functions/v1/search') {
    const term = url.searchParams.get('q')
    const next = url.searchParams.get('cursor') === 'result+2'
    const count = term === 'nothing' ? 0 : next ? 1 : 20
    const posts = Array.from({ length: count }, (_, index) => ({
      id: postId(next ? 21 : index + 1),
      author,
      text: term + ' result ' + (next ? 21 : index + 1),
      createdAt: '2026-01-01T00:00:00Z',
      imageURL: null,
      isLiked: false,
      likeCount: 1,
    }))
    return res.end(
      JSON.stringify({
        posts,
        hasMore: count === 20,
        nextCursor: count === 20 ? 'result+2' : null,
      }),
    )
  }
  const profile = req.url?.endsWith('&profile_id=1')
  const filter = profile ? '&profile_id=1' : ''
  const next = req.url === '/functions/v1/feed?limit=20&cursor=page%2B2' + filter
  if (!next && req.url !== '/functions/v1/feed?limit=20' + filter)
    return res.writeHead(404).end('{}')
  const posts = Array.from({ length: next ? 1 : 20 }, (_, index) => ({
    id: postId(next ? 21 : index + 1),
    author: !profile && index === 1 ? { ...author, id: '2', username: 'other' } : author,
    text: (profile ? 'My ' : '') + (next ? 'Last crumb' : 'Crumb ' + (index + 1)),
    createdAt: '2026-01-01T00:00:00Z',
    imageURL: null,
    isLiked: false,
    likeCount: 3,
  }))
  res.end(JSON.stringify({ posts, hasMore: !next, nextCursor: next ? null : 'page+2' }))
}).listen(4174, '127.0.0.1')
