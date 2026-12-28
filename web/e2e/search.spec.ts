import { expect, test } from '@playwright/test'

test('search preserves case through pagination, detail and browser history', async ({ page }) => {
  await page.goto('/search')
  const input = page.getByRole('searchbox')
  await input.fill('  BaGel  ')
  await expect(page).toHaveURL(/\/search\?q=BaGel$/)
  await page.getByText('BaGel result 16', { exact: true }).scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: /BaGel result 21$/ }).click()
  await expect(page.getByRole('dialog')).toContainText('BaGel result 21')
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await input.fill('nothing')
  await expect(page.getByText(/No matching posts/)).toBeVisible()
  await page.goBack()
  await expect(input).toHaveValue('BaGel')
  await expect(page.getByText('BaGel result 21', { exact: true })).toBeVisible()
  await page.goForward()
  await expect(input).toHaveValue('nothing')
  await input.clear()
  await expect(page).toHaveURL(/\/search$/)
  await expect(page.getByText('Looking for crumbs?')).toBeVisible()
})

test('retry keeps the failed query and loads its results', async ({ page }) => {
  await page.route(
    '**/api/search?*',
    (route) =>
      route.fulfill({
        status: 503,
        json: { error: { code: 'unavailable', message: 'Try later' } },
      }),
    { times: 1 },
  )
  await page.goto('/search?q=Twigs')
  await expect(page.getByRole('alert')).toContainText('Couldn’t load search results')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('Twigs result 1', { exact: true })).toBeVisible()
  await expect(page.getByRole('searchbox')).toHaveValue('Twigs')
})
