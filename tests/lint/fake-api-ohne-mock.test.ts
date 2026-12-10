// Tests der Oberfläche ersetzen `app/api` nicht mit `vi.mock`: Die Vitest-Konfiguration tauscht es schon gegen
// die Fake-API, deren Antworten der Fake-Transport gegen den Vertrag prüft (technik/171).
import { describe, expect, it } from 'vitest'
import { findings, probe } from './proben'

const mocks = (line: string) => findings(probe.rendererUnitTest, `import { vi } from 'vitest'\n${line}\n`)
const rule = 'no-restricted-syntax: app/api nicht mit vi.mock ersetzen'

describe('Kein vi.mock für app/api (technik/171)', { timeout: 30_000 }, () => {
  it.each([
    "vi.mock('../../../../../src/renderer/src/app/api', () => ({ api: {} }))",
    "vi.doMock('../../../../../src/renderer/src/app/api', () => ({ api: {} }))",
    "vi.mock('../../app/api.ts')"
  ])('meldet %s', async (line) => {
    expect((await mocks(line)).filter((finding) => finding.startsWith(rule))).toHaveLength(1)
  })

  it('lässt andere Module durch', async () => {
    expect(await mocks("vi.mock('../../../../../src/renderer/src/errors/report-error', () => ({}))")).toEqual([])
  })
})
