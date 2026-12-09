// Compiled by the project tsconfig, but not imported into the application bundle.
// Keep these real imports: they catch missing Vite asset declarations in typecheck/build.
import icon from '../../public/icon.svg'
import appleIcon from '../../public/apple-touch-icon.png'

type Assert<T extends true> = T
export type AppIconIsUrl = Assert<typeof icon extends string ? true : false>
export type AppleIconIsUrl = Assert<typeof appleIcon extends string ? true : false>
