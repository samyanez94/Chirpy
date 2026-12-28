import { expect, test, type Page } from '@playwright/test'

const target = '**/api/posts/00000000-0000-4000-8000-000000000001'

async function confirmDialog(page: Page) {
  await page
    .getByRole('article')
    .first()
    .getByRole('button', { name: /View post/ })
    .click()
  await page.getByRole('button', { name: 'Delete post' }).click()
  const dialog = page.getByRole('dialog', { name: 'Delete this post?' })
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  return dialog
}

test('only the current author can delete and cancelling sends no request', async ({ page }) => {
  const writes: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'DELETE') writes.push(request.url())
  })
  await page.goto('/')
  await page
    .getByRole('article')
    .nth(1)
    .getByRole('button', { name: /View post/ })
    .click()
  await expect(page.getByRole('dialog')).toContainText('@other')
  await expect(page.getByRole('button', { name: 'Delete post' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const dialog = await confirmDialog(page)
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'Delete post' }).click()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('dialog', { name: 'Post', exact: true })).toBeVisible()
  expect(writes).toEqual([])
})

test('confirmed deletion closes detail and removes all cached copies', async ({ page }) => {
  await page.goto('/search?q=crumb')
  const first = page.getByRole('article').first()
  await expect(first).toContainText('crumb result 1')
  await page.getByRole('link', { name: 'Profile' }).press('Enter')
  await expect(first).toContainText('My Crumb 1')
  await page.getByRole('link', { name: 'Home' }).press('Enter')
  const dialog = await confirmDialog(page)
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(first).toContainText('Crumb 2')
  await page.goBack()
  await expect(first).toContainText('My Crumb 2')
  await page.goBack()
  await expect(first).toContainText('crumb result 2')
})

test('failed deletion stays retryable and only post_not_found counts as already gone', async ({
  page,
}) => {
  const replies = [
    [403, 'forbidden'],
    [404, 'not_found'],
    [404, 'post_not_found'],
  ] as const
  let requests = 0
  await page.route(target, (route) => {
    const [status, code] = replies[requests++]
    return route.fulfill({ status, json: { error: { code, message: 'Unavailable' } } })
  })
  await page.goto('/profile')
  const dialog = await confirmDialog(page)
  const button = dialog.getByRole('button', { name: 'Delete', exact: true })
  for (let index = 0; index < 2; index++) {
    await button.click()
    await expect.poll(() => requests).toBe(index + 1)
    await expect(dialog.getByRole('alert')).toBeVisible()
  }
  await button.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('article').first()).toContainText('My Crumb 2')
  expect(requests).toBe(3)
})

test('a delayed refresh cannot restore a deleted post', async ({ page }) => {
  await page.goto('/')
  const first = page.getByRole('article').first()
  await expect(first).toContainText('Crumb 1')
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/feed?limit=20', async (route) => {
    const response = await route.fetch()
    await gate
    await route.fulfill({ response })
  })
  await page.getByRole('button', { name: 'Refresh' }).click()
  await expect(page.getByText('Refreshing…')).toBeVisible()
  const dialog = await confirmDialog(page)
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(first).toContainText('Crumb 2')
  release()
  await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeEnabled()
  await expect(first).toContainText('Crumb 2')
})

test('leaving detail during deletion keeps that post locked until confirmation', async ({
  page,
}) => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  let requests = 0
  await page.route(target, async (route) => {
    requests++
    await gate
    await route.continue()
  })
  await page.goto('/')
  const dialog = await confirmDialog(page)
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Deleting…' })).toBeDisabled()
  await page.goBack()
  const rows = page.getByRole('article')
  await expect(rows.first().getByRole('button', { name: /^Like post/ })).toBeDisabled()
  await expect(rows.nth(1).getByRole('button', { name: /^Like post/ })).toBeEnabled()
  release()
  await expect(rows.first()).toContainText('Crumb 2')
  await expect(page).toHaveURL(/\/$/)
  expect(requests).toBe(1)
})
