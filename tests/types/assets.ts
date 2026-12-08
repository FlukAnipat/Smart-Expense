// Compiled by the project tsconfig, but not imported into the application bundle.
// Keep these real imports: they catch missing Vite asset declarations in typecheck/build.
import hero from '../../src/assets/hero.png'
import viteLogo from '../../src/assets/vite.svg'
import typescriptLogo from '../../src/assets/typescript.svg'

type Assert<T extends true> = T
export type HeroIsUrl = Assert<typeof hero extends string ? true : false>
export type ViteLogoIsUrl = Assert<typeof viteLogo extends string ? true : false>
export type TypeScriptLogoIsUrl = Assert<typeof typescriptLogo extends string ? true : false>
