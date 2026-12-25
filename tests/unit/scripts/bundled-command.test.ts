// Der Starter der gebündelten Befehle im selben Prozess: Ausgabe, Exit-Code, und ein Satz statt eines Stapels ohne Pakete.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { tempFolder } from './leitstand/leitstand.testutil.ts'

const COMMAND = `export const sage = async (args: string[], root: string) => ({
  out: root ? 'gesagt' : '', err: 'gewarnt', exitCode: Array.isArray(args) ? 3 : 0
})`

/** Ruft `runBundled` auf und gibt zurück, was der Prozess danach gesagt hätte. */
async function run() {
  const input = join(tempFolder(), 'befehl.ts')
  writeFileSync(input, COMMAND)
  const before = process.exitCode
  onTestFinished(() => {
    process.exitCode = before
    vi.restoreAllMocks()
    vi.doUnmock('@scripts/lib/node-sea.mjs')
  })
  const [out, err] = [vi.spyOn(console, 'log'), vi.spyOn(console, 'error')].map((spy) => spy.mockReturnValue())
  const { runBundled } = await import('@scripts/lib/bundled-command.mjs')
  await runBundled(input, 'sage')
  return { out: out?.mock.calls, err: err?.mock.calls, exitCode: process.exitCode }
}

describe('Ein gebündelter Befehl', () => {
  beforeEach(() => vi.resetModules())

  it('gibt Ausgabe, Meldung und Exit-Code weiter', async () => {
    expect(await run()).toEqual({ out: [['gesagt']], err: [['gewarnt']], exitCode: 3 })
  })

  it('sagt ohne die Pakete des Projekts, was zu tun ist', async () => {
    vi.doMock('@scripts/lib/node-sea.mjs', () => ({
      get bundleProgram() {
        throw Object.assign(new Error('rolldown fehlt'), { code: 'ERR_MODULE_NOT_FOUND' })
      }
    }))
    expect(await run()).toEqual({
      out: [],
      err: [['Die Pakete des Projekts fehlen. Erst npm ci, dann noch einmal.']],
      exitCode: 1
    })
  })

  it('verschweigt keinen anderen Fehler beim Laden', async () => {
    vi.doMock('@scripts/lib/node-sea.mjs', () => ({
      get bundleProgram() {
        throw new Error('kaputt')
      }
    }))
    await expect(run()).rejects.toThrow('kaputt')
  })
})
