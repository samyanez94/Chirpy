import { expect, test } from '@playwright/test'

for (const path of ['/', '/profile']) {
  test(`post detail on ${path} restores the list on Escape, Back and Close`, async ({ page }) => {
    await page.goto(path)
    const text = path === '/' ? 'Crumb 10' : 'My Crumb 10'
    const row = page.getByRole('article').filter({ hasText: text })
    const opener = row.getByRole('button', { name: /View post/ })
    await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    const scrollY = await page.evaluate(() => window.scrollY)
    expect(scrollY).toBeGreaterThan(0)
    const dialog = page.getByRole('dialog', { name: 'Post' })
    for (const action of ['Escape', 'Back', 'Close']) {
      await opener.click()
      await expect(dialog).toBeVisible()
      await expect(dialog).toContainText(text)
      await expect(dialog).toContainText('3 likes')
      await expect(dialog.getByRole('button', { name: 'Close post' })).toBeFocused()
      if (action === 'Escape') await page.keyboard.press('Escape')
      if (action === 'Back') await page.goBack()
      if (action === 'Close') await dialog.getByRole('button', { name: 'Close post' }).click()
      await expect(dialog).toHaveCount(0)
      await expect(opener).toBeFocused()
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scrollY)
    }
  })
}

test('profile keeps its author filter through pagination and refresh', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname === '/api/feed') requests.push(url.search)
  })
  await page.goto('/')
  await expect(page.getByText('Crumb 1', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Profile' }).press('Enter')
  await page.getByText('My Crumb 16', { exact: true }).scrollIntoViewIfNeeded()
  await expect(page.getByText('My Last crumb')).toBeVisible()
  await page.getByRole('button', { name: 'Refresh' }).click()
  await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeEnabled()
  const pages = ['?limit=20&profile_id=1', '?limit=20&cursor=page%2B2&profile_id=1']
  await expect.poll(() => requests).toEqual(['?limit=20', ...pages, ...pages])
})
