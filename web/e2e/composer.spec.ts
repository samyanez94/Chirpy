import { expect, test } from '@playwright/test'

test('validates trimmed code points, keeps drafts and prevents duplicate publishing', async ({
  page,
}) => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const requests: unknown[] = []
  await page.route('**/api/posts', async (route) => {
    requests.push(route.request().postDataJSON())
    await gate
    await route.continue()
  })
  await page.goto('/')
  await expect(page.getByRole('article')).toHaveCount(20)
  const open = page.getByRole('button', { name: 'Post', exact: true })
  await open.click()
  const draft = page.getByRole('textbox', { name: 'Post text' })
  const publish = page.getByRole('button', { name: 'Publish', exact: true })
  await expect(draft).toBeFocused()
  await draft.fill('   ')
  await expect(publish).toBeDisabled()
  await draft.fill('   🐦   ')
  await expect(page.getByText('1/300', { exact: true })).toBeVisible()
  await expect(publish).toBeEnabled()
  await draft.fill('🐦'.repeat(301))
  await expect(publish).toBeDisabled()
  await draft.fill('  ' + '🐦'.repeat(300) + ' ')
  await expect(publish).toBeEnabled()
  await draft.fill('  Fresh crumbs!  ')
  await page.keyboard.press('Escape')
  await open.click()
  await expect(draft).toHaveValue('  Fresh crumbs!  ')
  await publish.click()
  await expect(page.getByRole('button', { name: 'Publishing…' })).toBeDisabled()
  await page
    .getByRole('dialog')
    .locator('form')
    .evaluate((form) => (form as HTMLFormElement).requestSubmit())
  await page.keyboard.press('Escape')
  await expect(draft).toBeVisible()
  release()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('article').first()).toContainText('Fresh crumbs!')
  await expect(page.getByText('Fresh crumbs!', { exact: true })).toHaveCount(1)
  expect(requests).toEqual([{ text: 'Fresh crumbs!' }])
  await open.click()
  await expect(draft).toHaveValue('')
})

test('a shared quota error keeps the draft until an explicit retry', async ({ page }) => {
  let attempts = 0
  await page.route('**/api/posts', (route) => {
    attempts++
    if (attempts === 1)
      return route.fulfill({
        status: 429,
        json: { error: { code: 'rate_limit_exceeded', message: 'Wait' } },
      })
    return route.continue()
  })
  await page.goto('/')
  await expect(page.getByRole('article')).toHaveCount(20)
  await page.getByRole('link', { name: 'Profile' }).press('Enter')
  await expect(page.getByRole('article').first()).toContainText('My Crumb 1')
  await page.getByRole('button', { name: 'Post', exact: true }).click()
  const draft = page.getByRole('textbox', { name: 'Post text' })
  await draft.fill('  Waiting for crumbs  ')
  const publish = page.getByRole('button', { name: 'Publish', exact: true })
  await publish.click()
  await expect(page.getByRole('alert')).toContainText('shared profile reached its posting limit')
  await expect(draft).toHaveValue('  Waiting for crumbs  ')
  expect(attempts).toBe(1)
  await publish.click()
  await expect(page.getByRole('article').first()).toContainText('Waiting for crumbs')
  await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible()
  expect(attempts).toBe(2)
})

test('a confirmed post appears once and makes cached Profile and Search refresh', async ({
  page,
}) => {
  let searches = 0
  let profiles = 0
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname === '/api/search') searches++
    if (url.pathname === '/api/feed' && url.searchParams.has('profile_id')) profiles++
  })
  await page.goto('/search?q=bagel')
  await expect(page.getByRole('article').first()).toContainText('bagel result 1')
  await page.getByRole('link', { name: 'Home' }).press('Enter')
  await expect(page.getByRole('article').first()).toContainText('Crumb 1')
  await page.getByRole('link', { name: 'Profile' }).press('Enter')
  await expect(page.getByRole('article').first()).toContainText('My Crumb 1')
  await page.route('**/api/posts', (route) =>
    route.fulfill({
      status: 201,
      json: {
        id: '00000000-0000-4000-8000-000000000001',
        text: 'New bagel',
        author: { id: '1', displayName: 'Test Sparrow', username: 'testbird', avatarURL: null },
        createdAt: '2026-01-02T00:00:00Z',
        imageURL: null,
        isLiked: false,
        likeCount: 0,
      },
    }),
  )
  await page.getByRole('button', { name: 'Post', exact: true }).click()
  await page.getByRole('textbox').fill('New bagel')
  await page.getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByRole('article').first()).toContainText('New bagel')
  await expect(page.getByRole('article')).toHaveCount(20)
  await page.goBack()
  await expect.poll(() => profiles).toBeGreaterThan(1)
  await page.goBack()
  await page.goBack()
  await expect.poll(() => searches).toBeGreaterThan(1)
})

test('going offline keeps the draft and does not queue a post for reconnection', async ({
  page,
  context,
}) => {
  let writes = 0
  page.on('request', (request) => {
    if (request.url().endsWith('/api/posts')) writes++
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Post', exact: true }).click()
  const draft = page.getByRole('textbox')
  await draft.fill('Offline crumbs')
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByRole('alert')).toContainText('Couldn’t confirm')
  await context.setOffline(false)
  await expect(draft).toHaveValue('Offline crumbs')
  await expect(page.getByRole('button', { name: 'Publish' })).toBeEnabled()
  expect(writes).toBe(1)
})
