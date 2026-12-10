// Tests importieren über @src, @tests und @fixtures statt über vier oder mehr ../; der Quelltext kennt die
// Aliase nicht, denn electron-vite baut ohne sie (codebase-quality/81, Zeilen `deepRelative` und
// `testAliases` in `allowedModules`).
import { describe, expect, it } from 'vitest'
import { findings, probe, source } from './proben'

const deep = "import { x } from '../../../../src/shared/probe'\nexport const y = x\n"
const alias = "import { x } from '@src/shared/probe'\nexport const y = x\n"
const deepMessage = expect.stringMatching(/^no-restricted-imports: .*Kein Import mit vier oder mehr \.\.\/ in Tests/)
const aliasMessage = (rule: string): unknown =>
  expect.stringMatching(new RegExp(`^${rule}: .*Die Aliase @src, @tests und @fixtures gelten nur in Tests`))

/** Nur die Befunde der Grenzen; eine ausgedachte Komponente meldet sonst auch ihren Namen. */
const restricted = async (file: string, code: string): Promise<string[]> =>
  (await findings(file, code)).filter((finding) => finding.startsWith('no-restricted-'))

describe('Aliase in Tests (codebase-quality/81)', { timeout: 30_000 }, () => {
  it('meldet vier ../ in Spiegeln, Testhilfen, tests/lint und E2E', async () => {
    for (const file of [
      probe.unitTest,
      probe.rendererUnitTest,
      probe.testHelper,
      probe.mainTest,
      'tests/support/probe.ts',
      'tests/lint/probe.test.ts',
      'tests/e2e/support/probe.mjs',
      'tests/e2e/fake/probe.e2e.mjs'
    ]) {
      expect([file, await findings(file, deep)]).toEqual([file, [deepMessage]])
    }
  })

  it('lässt drei ../ und die Aliase in Tests durch, vier ../ im Quelltext auch', async () => {
    const three = "import { x } from '../../../shared/probe'\nexport const y = x\n"
    for (const file of [probe.unitTest, probe.testHelper, 'tests/support/probe.ts']) {
      expect(await findings(file, three)).toEqual([])
      expect(await findings(file, alias)).toEqual([])
    }
    expect(await findings(probe.main, deep)).toEqual([])
  })

  it('meldet @src, @tests und @fixtures im Quelltext, auch als import()', async () => {
    for (const file of [probe.main, probe.shared, probe.renderer, probe.vue, probe.preload]) {
      for (const name of ['@src/shared/probe', '@tests/unit/builders', '@fixtures/probe']) {
        const result = await restricted(file, source(file, `import { x } from '${name}'\nexport const y = x`))
        expect([file, result]).toEqual([file, [aliasMessage('no-restricted-imports')]])
      }
    }
    const dynamic = await restricted(probe.main, "export const y = import('@src/shared/probe')\n")
    expect(dynamic).toEqual([aliasMessage('no-restricted-syntax')])
  })
})
