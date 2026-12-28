import { expect, test } from '@playwright/test'

test('likes coordinate across detail, Home, Profile and Search', async ({ page }) => {
  const writes: string[] = []
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/posts/*/like', async (route) => {
    writes.push(route.request().method())
    await gate
    await route.continue()
  })

  await page.goto('/search?q=crumb')
  await expect(page.getByRole('article').first()).toContainText('1 like')
  await page.getByRole('link', { name: 'Profile' }).press('Enter')
  await expect(page.getByRole('article').first()).toContainText('My Crumb 1')
  await page.getByRole('link', { name: 'Home' }).press('Enter')
  const rows = page.getByRole('article')
  const first = rows.first()
  await first.getByRole('button', { name: /^Like post/ }).click()
  await expect.poll(() => writes).toEqual(['POST'])
  await expect(first).toContainText('3 likes')
  await expect(rows.nth(1).getByRole('button', { name: /^Like post/ })).toBeEnabled()
  await first.getByRole('button', { name: /View post/ }).click()
  const dialog = page.getByRole('dialog')
  const like = dialog.getByRole('button', { name: /^Like post/ })
  await expect(like).toBeDisabled()
  await expect(dialog.getByRole('button', { name: 'Delete post' })).toBeDisabled()
  await like.evaluate((button) => (button as HTMLButtonElement).click())
  release()
  await expect(dialog).toContainText('37 likes')
  await expect(dialog.getByRole('button', { name: 'Delete post' })).toBeEnabled()
  await page.keyboard.press('Escape')
  await expect(first).toContainText('37 likes')
  await page.goBack()
  await expect(first).toContainText('My Crumb 1')
  await expect(first).toContainText('37 likes')
  await page.goBack()
  await expect(first).toContainText('crumb result 1')
  await expect(first).toContainText('37 likes')
  await first.getByRole('button', { name: /^Unlike post/ }).click()
  await expect(first).toContainText('35 likes')
  expect(writes).toEqual(['POST', 'DELETE'])
})
