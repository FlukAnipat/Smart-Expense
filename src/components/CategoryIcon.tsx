import { ArrowLeftRight, Banknote, BriefcaseBusiness, Bus, Car, Coffee, Gamepad2, GraduationCap, HeartPulse, House, MoreHorizontal, Repeat2, ShoppingBag, ShoppingBasket, TrendingUp, Utensils, Zap } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
export const CATEGORY_ICONS: { id: string; name: string; component: LucideIcon; group: string }[] = [
  { id: 'utensils', name: 'อาหาร', component: Utensils, group: 'food' },
  { id: 'coffee', name: 'กาแฟ', component: Coffee, group: 'food' },
  { id: 'bus', name: 'เดินทาง', component: Bus, group: 'travel' },
  { id: 'car', name: 'รถยนต์', component: Car, group: 'travel' },
  { id: 'shopping-bag', name: 'ช้อปปิ้ง', component: ShoppingBag, group: 'shopping' },
  { id: 'shopping-basket', name: 'ของใช้', component: ShoppingBasket, group: 'shopping' },
  { id: 'house', name: 'ที่พัก', component: House, group: 'home' },
  { id: 'zap', name: 'น้ำไฟ', component: Zap, group: 'bills' },
  { id: 'heart-pulse', name: 'สุขภาพ', component: HeartPulse, group: 'health' },
  { id: 'gamepad-2', name: 'บันเทิง', component: Gamepad2, group: 'entertainment' },
  { id: 'graduation-cap', name: 'การศึกษา', component: GraduationCap, group: 'home' },
  { id: 'repeat', name: 'รายเดือน', component: Repeat2, group: 'neutral' },
  { id: 'banknote', name: 'เงินเดือน', component: Banknote, group: 'income' },
  { id: 'briefcase', name: 'งานเสริม', component: BriefcaseBusiness, group: 'income' },
  { id: 'trending-up', name: 'ลงทุน', component: TrendingUp, group: 'income' },
  { id: 'arrow-left-right', name: 'โอน', component: ArrowLeftRight, group: 'travel' },
  { id: 'more-horizontal', name: 'อื่น ๆ', component: MoreHorizontal, group: 'neutral' },
]
export function inferIcon(name: string) {
  return /กาแฟ|coffee/i.test(name) ? 'coffee'
    : /อาหาร|food|เครื่องดื่ม/i.test(name) ? 'utensils'
      : /รถยนต์|น้ำมัน/i.test(name) ? 'car'
        : /เดินทาง|รถไฟ|travel/i.test(name) ? 'bus'
          : /ช้อป|shopping/i.test(name) ? 'shopping-bag'
            : /ของใช้/i.test(name) ? 'shopping-basket'
              : /น้ำไฟ|ไฟฟ้า|ประปา/i.test(name) ? 'zap'
                : /พัก|บ้าน|ค่าเช่า|บิล/i.test(name) ? 'house'
                  : /สุขภาพ|health/i.test(name) ? 'heart-pulse'
                    : /บันเทิง|เกม/i.test(name) ? 'gamepad-2'
                      : /ศึกษา|เรียน/i.test(name) ? 'graduation-cap'
                        : /เงินเดือน|salary/i.test(name) ? 'banknote'
                          : /งาน|freelance/i.test(name) ? 'briefcase'
                            : /ลงทุน/i.test(name) ? 'trending-up'
                              : /รายเดือน|สมาชิก/i.test(name) ? 'repeat' : 'more-horizontal'
}
export function iconGroup(name: string, icon?: string) {
  return CATEGORY_ICONS.find(i => i.id === (icon && icon !== 'auto' ? icon : inferIcon(name)))?.group ?? 'neutral'
}
export default function CategoryIcon({ name, size = 20, icon }: { name: string; size?: number; icon?: string }) {
  const Icon = CATEGORY_ICONS.find(i => i.id === (icon && icon !== 'auto' ? icon : inferIcon(name)))?.component ?? MoreHorizontal
  return <Icon size={size} strokeWidth={1.75} aria-hidden="true" />
}
