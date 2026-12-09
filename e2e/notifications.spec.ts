import { expect, test } from '@playwright/test'
import { dismissLaunchEntry } from './helpers'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'ลองใช้โหมดทดลอง' }).click()
  await dismissLaunchEntry(page)
})

test('save shows one accessible alert and logout clears old messages', async ({ page }) => {
  await page.getByRole('button', { name: 'เพิ่มรายการใหม่', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox', { name: 'จำนวนเงิน', exact: true }).fill('123.45')
  await dialog.getByRole('button', { name: 'อาหารและเครื่องดื่ม', exact: true }).click()
  await dialog.getByRole('button', { name: 'บันทึกรายการ', exact: true }).click()
  await expect(dialog).not.toBeVisible()
  const alerts = page.getByRole('region', { name: 'การแจ้งเตือน' })
  await expect(alerts.getByRole('status')).toHaveCount(1)
  await expect(alerts).toContainText('บันทึกรายการเรียบร้อยแล้ว')
  await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).click()
  await expect(page.locator('form').getByRole('button', { name: 'เข้าสู่ระบบ', exact: true })).toBeVisible()
  await expect(alerts.getByRole('status')).toHaveCount(1)
  await expect(alerts).toContainText('ออกจากระบบแล้ว')
  await expect(alerts).not.toContainText('บันทึกรายการ')
  await alerts.getByRole('button', { name: 'ปิดแจ้งเตือน ออกจากระบบแล้ว', exact: true }).click()
  await expect(alerts.getByRole('status')).toHaveCount(0)
})

test('download feedback fits viewport and dismisses automatically', async ({ page }) => {
  await page.goto('/#settings')
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'สำรองข้อมูลทุกตาราง (JSON)', exact: true }).click()
  expect((await downloaded).suggestedFilename()).toMatch(/\.json$/)
  const toast = page.locator('.app-alert')
  await expect(toast).toContainText('เตรียมไฟล์แล้ว')
  const bounds = await toast.boundingBox()
  expect(bounds).not.toBeNull()
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  await page.screenshot({ path: `test-results/notification-${test.info().project.name}.png` })
  await expect(toast).toHaveCount(0, { timeout: 10000 })
})
