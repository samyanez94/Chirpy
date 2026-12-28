import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { SearchPage } from './SearchPage'

function results(text: string) {
  const author = { id: '1', username: 'pip', displayName: 'Pip', avatarURL: null }
  const post = {
    id: '1',
    author,
    text,
    imageURL: null,
    createdAt: '2026-01-01T00:00:00Z',
    isLiked: false,
    likeCount: 0,
  }
  return Response.json({ posts: [post], hasMore: false, nextCursor: null })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => results('New result')),
  )
  render(
    <MemoryRouter initialEntries={['/search']}>
      <QueryClientProvider client={new QueryClient()}>
        <SearchPage />
      </QueryClientProvider>
    </MemoryRouter>,
  )
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function edit(value: string) {
  fireEvent.change(screen.getByRole('searchbox'), { target: { value } })
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

test('only valid Unicode queries run 300 ms after the last edit', async () => {
  for (const value of ['  ', ' 🐦 ', 'ab\0', '🐦'.repeat(101)]) {
    edit(value)
    await advance(400)
  }
  edit('bagel')
  await advance(250)
  edit(' 🐦🐦 ')
  await advance(299)
  expect(fetch).not.toHaveBeenCalled()
  await advance(1)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(vi.mocked(fetch).mock.calls[0][0]).toBe(
    '/api/search?q=' + encodeURIComponent('🐦🐦') + '&limit=20',
  )
  edit('🐦'.repeat(100))
  await advance(300)
  expect(fetch).toHaveBeenCalledTimes(2)
})

test('an older response cannot replace a newer result even if it ignores cancellation', async () => {
  let finish!: (response: Response) => void
  const old = new Promise<Response>((resolve) => {
    finish = resolve
  })
  vi.mocked(fetch).mockReturnValueOnce(old)
  edit('bagel')
  await advance(300)
  edit('twig')
  expect(vi.mocked(fetch).mock.calls[0][1]?.signal?.aborted).toBe(true)
  await advance(300)
  await advance(10)
  expect(screen.getByText('New result')).toBeTruthy()
  finish(results('Old result'))
  await advance(10)
  expect(screen.queryByText('Old result')).toBeNull()
  expect(screen.getByText('New result')).toBeTruthy()
})
