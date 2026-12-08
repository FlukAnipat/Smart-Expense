import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'
export async function dismissLaunchEntry(page: Page) {
  const hash = new URL(page.url()).hash
  if (hash && hash !== '#dashboard') return
  const dialog = page.getByRole('dialog', { name: 'เพิ่มรายการ', exact: true })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
  await expect(dialog).not.toBeVisible()
}
