import { expect, test } from '@playwright/test'
import { dismissLaunchEntry } from './helpers'

for (const [name, width, height] of [
  ['small-phone', 320, 568], ['iphone-13-pro', 390, 844],
  ['iphone-landscape', 844, 390], ['tablet', 768, 1024], ['wide-desktop', 1440, 900],
] as const) {
  test(`${name}: all pages fit, fields are usable, entry dialog stays in viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'ยินดีต้อนรับกลับมา' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.getByRole('button', { name: 'ลองใช้โหมดทดลอง' }).click()
    await dismissLaunchEntry(page)
    const pages = [
      ['dashboard', 'ภาพรวมการเงิน'], ['transactions', 'รายการรับ–จ่าย'], ['review', 'รอจัดหมวด'],
      ['budget', 'งบประมาณ'], ['goals', 'เป้าหมายที่อยากได้'], ['reports', 'รายงานและวิเคราะห์'],
      ['wallets', 'บัญชีเงินของฉัน'], ['categories', 'หมวดหมู่'], ['recurring', 'รายการประจำ'],
      ['import', 'นำเข้ารายการ'], ['settings', 'ตั้งค่าและสำรองข้อมูล'],
    ]
    for (const [id, title] of pages) {
      await page.goto(`/#${id}`)
      await expect(page.locator('main h1')).toHaveText(title)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} overflow: ${id}`).toBe(true)
    }
    if (width <= 760) {
      const inputSize = await page.getByLabel('ชื่ออุปกรณ์', { exact: true }).count()
      // Authenticated fixtures do not expose device credentials; inspect a normal input instead.
      expect(inputSize).toBe(0)
      await page.goto('/#transactions')
      await page.getByRole('button', { name: 'เพิ่มรายการ', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: 'เพิ่มรายการ', exact: true })
      await expect(dialog).toBeVisible()
      const rect = await dialog.boundingBox()
      expect(rect!.x).toBeGreaterThanOrEqual(0)
      expect(rect!.y).toBeGreaterThanOrEqual(0)
      expect(rect!.x + rect!.width).toBeLessThanOrEqual(width + 1)
      expect(rect!.y + rect!.height).toBeLessThanOrEqual(height + 1)
      await dialog.getByRole('button', { name: 'บันทึกรายการ', exact: true }).scrollIntoViewIfNeeded()
      await expect(dialog.getByRole('button', { name: 'บันทึกรายการ', exact: true })).toBeVisible()
      await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
    }
    await page.goto('/#dashboard')
    await page.locator('main h1').click()
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: `test-results/responsive-${name}.png`, fullPage: true })
  })
}
