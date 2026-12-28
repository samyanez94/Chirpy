import { expect, test } from '@playwright/test'

test('each destination supports direct entry and reload', async ({ page }) => {
  for (const [path, name] of [
    ['/', 'Home'],
    ['/search?q=bagel', 'Search'],
    ['/profile', 'Profile'],
  ]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
    if (path === '/') {
      await expect(page.getByRole('article')).toHaveCount(20)
    } else if (path.startsWith('/search')) {
      await expect(page.getByRole('searchbox')).toHaveValue('bagel')
      await expect(page.getByText('bagel result 1', { exact: true })).toBeVisible()
    } else {
      await expect(page.locator('main img')).toHaveJSProperty('complete', true)
      expect(
        await page.locator('main img').evaluate((img) => (img as HTMLImageElement).naturalWidth),
      ).toBeGreaterThan(0)
    }
    expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('keyboard navigation and browser history', async ({ page }, info) => {
  await page.goto('/')
  const nav = page.getByRole('navigation')
  await expect(nav).toHaveCSS(
    'flex-direction',
    info.project.name.endsWith('-phone') ? 'row' : 'column',
  )
  const tab =
    process.platform === 'darwin' && info.project.use.browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  await page.keyboard.press(tab)
  await expect(page.getByRole('link', { name: 'Home' })).toBeFocused()
  await page.keyboard.press(tab)
  await page.keyboard.press('Enter')
  await expect(page).toHaveTitle('Search · Chirpy')
  await page.getByRole('link', { name: 'Profile' }).click()
  await expect(page).toHaveTitle('Profile · Chirpy')
  await page.goBack()
  await expect(page).toHaveTitle('Search · Chirpy')
})

test('the browser loads the shared profile without credentials', async ({ page }) => {
  const request = page.waitForRequest('**/api/profile')
  await page.goto('/profile')
  await expect(page.getByRole('heading', { name: 'Test Sparrow' })).toBeVisible()
  expect(await (await request).headerValue('x-chirpy-api-key')).toBeNull()
})

test('scrolling near the end loads the next page and keeps navigation visible', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByText('Crumb 16', { exact: true }).scrollIntoViewIfNeeded()
  await expect(page.getByText('Last crumb')).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(21)
  await expect(page.getByRole('link', { name: 'Search' })).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0)
})
