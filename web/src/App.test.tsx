import { afterEach, expect, test } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { App } from './App'

afterEach(cleanup)

test('search query links select the Search tab', () => {
  render(<MemoryRouter initialEntries={['/search?q=bagel']}><App /></MemoryRouter>)
  expect(screen.getByRole('link', { name: 'Search' }).getAttribute('aria-current')).toBe('page')
})

test('unknown routes offer a way home to the shared profile', async () => {
  const user = userEvent.setup()
  render(<MemoryRouter initialEntries={['/missing']}><App /></MemoryRouter>)
  await user.click(screen.getByRole('link', { name: 'Back to Home' }))
  await user.click(screen.getByRole('link', { name: 'Meet Pip' }))
  expect(screen.getByRole('heading', { name: 'Pip Sparrow' })).toBeTruthy()
})
