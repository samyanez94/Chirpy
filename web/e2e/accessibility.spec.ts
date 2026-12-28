import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function checkAccessibility(page: Page) {
  const report = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(
    report.violations.map((rule) => ({
      id: rule.id,
      help: rule.help,
      first: rule.nodes[0].failureSummary,
    })),
  ).toEqual([])
}

test('feed, composer and post detail pass automated accessibility checks', async ({
  page,
}, info) => {
  await page.emulateMedia({ colorScheme: info.project.name.endsWith('-phone') ? 'dark' : 'light' })
  await page.goto('/')
  const open = page.getByRole('button', { name: 'Post', exact: true })
  await expect(open).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(20)
  await checkAccessibility(page)
  await open.press('Enter')
  await expect(page.getByRole('textbox')).toBeFocused()
  await checkAccessibility(page)
  await page.keyboard.press('Escape')
  await expect(open).toBeFocused()
  await page
    .getByRole('button', { name: /View post/ })
    .first()
    .press('Enter')
  await expect(page.getByRole('button', { name: 'Close post' })).toBeFocused()
  await checkAccessibility(page)
})

test('narrow dark screens reflow at 320 CSS pixels with large text', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.emulateMedia({ colorScheme: 'dark' })
  for (const path of ['/', '/profile', '/search?q=bagel']) {
    await page.goto(path)
    await page.addStyleTag({ content: 'html { font-size: 125% }' })
    await expect(page.getByRole('article').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Post', exact: true })).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    await page.getByRole('button', { name: 'Post', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
})
