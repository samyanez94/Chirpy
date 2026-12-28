import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { Feed } from './Feed'

const post = {
  id: '1',
  text: 'Found a bagel',
  author: { id: '2', displayName: 'Pip', username: 'crumbclub', avatarURL: null },
  createdAt: '2026-01-01T00:00:00Z',
  imageURL: '/bagel.jpg',
  likeCount: 1,
  isLiked: true,
}

function page(posts = [post], nextCursor: string | null = null) {
  return Response.json({ posts, nextCursor, hasMore: nextCursor !== null })
}

function mount(...responses: Response[]) {
  const request = vi.fn(async () => responses.shift())
  vi.stubGlobal('fetch', request)
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Feed />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return request
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('retries a failed first page and displays the empty state', async () => {
  mount(new Response(null, { status: 503 }), page([]))
  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
  expect(await screen.findByText('No posts yet.')).toBeTruthy()
})

test('keeps the post readable when the image and refresh fail', async () => {
  mount(page(), new Response(null, { status: 502 }))
  fireEvent.error(await screen.findByRole('img'))
  expect(screen.getByText('Image unavailable')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))
  expect((await screen.findByRole('alert')).textContent).toContain('refresh')
  expect(screen.getByText('Found a bagel')).toBeTruthy()
  expect(screen.getByText('1 like')).toBeTruthy()
})

test('advances past duplicates, retries the same cursor and stops a cycle', async () => {
  const request = mount(
    page([post, post], 'a+'),
    page([post], 'b'),
    new Response(null, { status: 503 }),
    page([{ ...post, id: '2', text: 'Another bagel' }], 'a+'),
  )
  const user = userEvent.setup()
  for (const name of ['Load more', 'Load more', 'Try again']) {
    await user.click(await screen.findByRole('button', { name }))
  }
  expect(await screen.findByText('Another bagel')).toBeTruthy()
  expect(screen.getAllByRole('article')).toHaveLength(2)
  expect(screen.queryByText('Load more')).toBeNull()
  expect(request.mock.calls.map((args) => args.at(0))).toEqual([
    '/api/feed?limit=20',
    '/api/feed?limit=20&cursor=a%2B',
    '/api/feed?limit=20&cursor=b',
    '/api/feed?limit=20&cursor=b',
  ])
})

test('refresh replaces the timeline with the latest posts', async () => {
  mount(page(), page([{ ...post, id: '3', text: 'Fresh crumbs' }]))
  await screen.findByText('Found a bagel')
  await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))
  expect(await screen.findByText('Fresh crumbs')).toBeTruthy()
  expect(screen.queryByText('Found a bagel')).toBeNull()
})

test('a refresh started before confirmation cannot revert the count, but newer reads can', async () => {
  let finish!: (response: Response) => void
  const stale = new Promise<Response>((resolve) => {
    finish = resolve
  })
  mount(page())
  const user = userEvent.setup()
  await screen.findByText('1 like')
  vi.mocked(fetch)
    .mockReturnValueOnce(stale)
    .mockResolvedValueOnce(Response.json({ postID: '1', isLiked: false, likeCount: 11 }))
    .mockResolvedValueOnce(page([{ ...post, likeCount: 20 }]))
  await user.click(screen.getByRole('button', { name: 'Refresh' }))
  await user.click(screen.getByRole('button', { name: /^Unlike post/ }))
  expect(await screen.findByText('11 likes')).toBeTruthy()
  finish(page())
  const refresh = await screen.findByRole('button', { name: 'Refresh' })
  expect(screen.getByText('11 likes')).toBeTruthy()
  await user.click(refresh)
  expect(await screen.findByText('20 likes')).toBeTruthy()
})

test('failed likes leave the original count and allow retry', async () => {
  mount(
    page(),
    new Response(null, { status: 503 }),
    Response.json({ postID: '1', isLiked: false, likeCount: 0 }),
  )
  const user = userEvent.setup()
  const button = await screen.findByRole('button', { name: /^Unlike post/ })
  await user.click(button)
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(screen.getByText('1 like')).toBeTruthy()
  await user.click(button)
  expect(await screen.findByText('0 likes')).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})
