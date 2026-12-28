import { createServer } from 'node:http'

// Only used by Playwright. Never send real credentials to a test server.
createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json')
  if (req.url === '/') return res.end('{}')
  if (req.url !== '/functions/v1/profile' || req.headers['x-chirpy-api-key'] !== 'web-test-sentinel') {
    res.writeHead(403).end('{}')
    return
  }
  res.end(JSON.stringify({ id: '1', displayName: 'Test Sparrow', username: 'testbird', avatarURL: null }))
}).listen(4174, '127.0.0.1')
