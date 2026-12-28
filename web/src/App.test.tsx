import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { App } from './App'

const profile = { id: '1', displayName: 'Demo Sparrow', username: 'demo', avatarURL: null }

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      Response.json(
        url === '/api/profile' ? profile : { posts: [], nextCursor: null, hasMore: false },
      ),
    ),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('search query links select the Search tab', () => {
  render(
    <MemoryRouter initialEntries={['/search?q=bagel']}>
      <App />
    </MemoryRouter>,
  )
  expect(screen.getByRole('link', { name: 'Search' }).getAttribute('aria-current')).toBe('page')
})

test('unknown routes offer a way home to the shared profile', async () => {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/missing']}>
      <App />
    </MemoryRouter>,
  )
  await user.click(screen.getByRole('link', { name: 'Back to Home' }))
  await user.click(screen.getByRole('link', { name: 'Profile' }))
  expect(await screen.findByRole('heading', { name: 'Demo Sparrow' })).toBeTruthy()
})

test('profile recovers after a configuration failure', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(
    Response.json({ error: { code: 'configuration_error' } }, { status: 503 }),
  )
  render(
    <MemoryRouter initialEntries={['/profile']}>
      <App />
    </MemoryRouter>,
  )
  expect(screen.getByRole('status')).toBeTruthy()
  expect((await screen.findByRole('alert')).textContent).toContain('API URL and key')
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('heading', { name: 'Demo Sparrow' })).toBeTruthy()
})

test('profile loads an empty filtered timeline only after receiving the profile', async () => {
  render(
    <MemoryRouter initialEntries={['/profile']}>
      <App />
    </MemoryRouter>,
  )
  expect(await screen.findByText('No posts yet.')).toBeTruthy()
  expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual([
    '/api/profile',
    '/api/feed?limit=20&profile_id=1',
  ])
})
