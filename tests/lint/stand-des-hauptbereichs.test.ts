// Den Stand des Hauptbereichs ändern nur die vier Stores darüber (oberflaechen-architektur/02, Zeile `viewFrame` in
// `allowedModules`): Sonst ginge ein Wechsel an `navigate` mit seinen Wächtern vorbei.
import { expect, it } from 'vitest'
import { findings } from './proben'

const code = "import { useViewFrameStore } from './view-frame'\nexport const frame = useViewFrameStore\n"
const message = expect.stringMatching(/^no-restricted-imports: .*view, viewTabs, viewPanes und viewOpen/)

it('meldet den Import von viewFrame außerhalb der vier Stores, auch in Tests', { timeout: 30_000 }, async () => {
  for (const file of [
    'src/renderer/src/stores/probe.ts',
    'src/renderer/src/composables/probe.ts',
    'tests/unit/renderer/src/stores/probe.test.ts'
  ])
    expect([file, await findings(file, code)]).toEqual([file, [message]])
})

it('lässt ihn in den vier Stores durch', { timeout: 30_000 }, async () => {
  for (const name of ['view', 'view-tabs', 'view-panes', 'view-open'])
    expect(await findings(`src/renderer/src/stores/${name}.ts`, code)).toEqual([])
})
