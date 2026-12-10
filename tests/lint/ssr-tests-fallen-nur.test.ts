import { readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// Ratsche für `.ssr.test.ts` (codebase-quality/84): Komponenten werden mit `mountWithApp` getestet, die SSR-Tests
// sind der alte Stil. Es kommt keine hinzu; wer eine auf `mountWithApp` umstellt oder löscht, senkt die Zahl.

/** Stand vom 10. Dezember 2026: 31. Die Zahl darf nur fallen. */
const MAX_SSR_TESTS = 31

function ssrTests(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return ssrTests(path)
    return entry.name.endsWith('.ssr.test.ts') ? [relative('.', path)] : []
  })
}

describe('Tests mit server-side rendering', () => {
  it('werden nicht mehr, und die Zahl steht hier genau', () => {
    const found = ssrTests('tests')
    expect(found.length, 'Keine neue `.ssr.test.ts`; stattdessen `mountWithApp`').toBeLessThanOrEqual(MAX_SSR_TESTS)
    expect(found.length, 'Zahl gesunken: `MAX_SSR_TESTS` senken').toBe(MAX_SSR_TESTS)
  })
})
