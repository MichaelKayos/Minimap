// Die Clickdummy-Werkbank (user-interface/14) ist kein Teil der App: Der Quelltext importiert nichts aus .scratch/ oder
// scripts/clickdummy/, auch nicht über den Alias @clickdummy (Zeile `clickdummy` in `allowedModules`,
// eslint.config.js). Tests und die Werkbank selbst dürfen die App und einander importieren.
import { describe, expect, it } from 'vitest'
import { findings, probe, source } from './proben'

const message = expect.stringMatching(/Der Quelltext importiert nichts aus \.scratch\/ oder scripts\/clickdummy\//)
const targets = [
  '../../../../.scratch/board/prototype/epics/Entwurf.vue',
  '../../../../scripts/clickdummy/kit',
  '@clickdummy/kit'
]

/** Nur die Befunde der Grenzen; eine ausgedachte Komponente meldet sonst auch ihren Namen. */
const restricted = async (file: string, code: string): Promise<string[]> =>
  (await findings(file, code)).filter((finding) => finding.startsWith('no-restricted-'))

describe('Grenze zur Clickdummy-Werkbank (user-interface/14)', { timeout: 30_000 }, () => {
  it('meldet Importe aus .scratch/ und scripts/clickdummy/ im Quelltext, auch als import()', async () => {
    for (const file of [probe.main, probe.shared, probe.renderer, probe.vue, probe.store, probe.preload]) {
      for (const target of targets) {
        const result = await restricted(file, source(file, `import { x } from '${target}'\nexport const y = x`))
        expect([file, target, result]).toEqual([file, target, [message]])
      }
    }
    for (const target of targets) {
      const result = await restricted(probe.renderer, `export const y = () => import('${target}')\n`)
      expect([target, result]).toEqual([target, [message]])
    }
  })

  it('lässt Tests und die Werkbank selbst die App und die Werkbank importieren', async () => {
    const code = (target: string): string => `import { x } from '${target}'\nexport const y = x\n`
    for (const file of [probe.rendererUnitTest, 'tests/unit/scripts/clickdummy/probe.test.ts']) {
      expect(await restricted(file, code('@clickdummy/kit'))).toEqual([])
    }
    expect(await restricted('scripts/clickdummy/beispiel/probe.ts', code('@src/renderer/src/app/api'))).toEqual([])
  })
})
