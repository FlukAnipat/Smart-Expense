import { expect, test } from '@playwright/test'
import { dismissLaunchEntry } from './helpers'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'ลองใช้โหมดทดลอง' }).click()
  await dismissLaunchEntry(page)
})

test('3D card is front only and remembers balance privacy', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const card = page.getByRole('region', { name: 'บัตรยอดคงเหลือ' })
  await expect(card.locator('.card-balance-value')).toContainText('40,455.00')
  await expect(card.getByRole('button', { name: /พลิก/ })).toHaveCount(0)
  await expect(card.locator('.balance-card-back')).toHaveCount(0)
  await card.getByRole('button', { name: 'ซ่อนยอดเงินบนบัตร', exact: true }).click()
  expect(await card.textContent()).not.toMatch(/40,455|34,500|8,545/)
  await expect(card.locator('.card-balance-value')).toHaveText('••••••')
  await page.reload()
  await page.getByRole('button', { name: 'ลองใช้โหมดทดลอง' }).click()
  await dismissLaunchEntry(page)
  await expect(card.locator('.card-balance-value')).toHaveText('••••••')
  await card.getByRole('button', { name: 'แสดงยอดเงินบนบัตร', exact: true }).click()
  await expect(card.locator('.card-balance-value')).toContainText('40,455.00')
})

test('card has real depth, pointer glare, fixed theme colors and reduced-motion support', async ({ page }) => {
  const scene = page.locator('.balance-3d-scene')
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' })
  const styles = await page.locator('.card-balance-block').evaluate(el => ({
    transform: getComputedStyle(el).transform,
    face: getComputedStyle(document.querySelector('.balance-card-front')!).backgroundImage,
    animation: getComputedStyle(document.querySelector('.balance-card-float')!).animationName,
  }))
  expect(styles.transform).toContain('42')
  expect(styles.animation).toBe('none')
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' })
  expect(await page.locator('.balance-card-front').evaluate(el => getComputedStyle(el).backgroundImage)).toBe(styles.face)
  const box = (await scene.boundingBox())!
  await scene.dispatchEvent('pointermove', { clientX: box.x + box.width * .8, clientY: box.y + box.height * .3, pointerType: 'mouse' })
  await expect.poll(() => scene.evaluate(el => (el as HTMLElement).style.getPropertyValue('--pointer-x'))).not.toBe('50%')
  await scene.dispatchEvent('pointerout', { bubbles: true, relatedTarget: null })
  await expect.poll(() => scene.evaluate(el => (el as HTMLElement).style.getPropertyValue('--rotate-x'))).toBe('0deg')
  await page.getByRole('button', { name: 'หยุดการเอียงอัตโนมัติ', exact: true }).click()
  await expect(scene).toHaveClass(/motion-quiet/)
  await page.evaluate(() => document.fonts.ready)
  await page.getByRole('heading', { name: 'ภาพรวมการเงิน', exact: true }).click()
  await expect(page.locator('.balance-card-front')).toBeVisible()
  await expect(page.locator('.balance-card-back')).not.toBeVisible()
  await page.screenshot({ path: `test-results/balance-3d-${test.info().project.name}.png`, fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
