// Typen für tests/unit/scripts/code-doku.test.ts (tsc liest .mjs ohne allowJs nicht).
import type { Application } from 'typedoc'

export declare function codeDoku(options: {
  root: string
  components: string[]
  blob: string
  broken: string[]
}): (app: Application) => void
