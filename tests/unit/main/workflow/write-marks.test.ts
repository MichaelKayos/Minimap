import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { setFeatureMark } from '@src/main/workflow/write-marks'
import { environment, put, readWorkflow, ticketText, useWorkflowEnvironment, write } from './workflow.testutil'

useWorkflowEnvironment()

/** „Autopilot“ an Features und Epics (always-on-agents/20, Q86, Q93): schreibt nur `autopilot:` in die `spec.md`. */

const specOf = (id: string): Promise<string> => readFile(join(environment, '.scratch', id, 'spec.md'), 'utf8')
const flags = async (): Promise<Record<string, boolean>> =>
  Object.fromEntries(
    (await readWorkflow(environmentFiles, environment, '.scratch')).features.map(({ id, autopilot }) => [id, autopilot])
  )

describe('Ein Feature markieren', () => {
  const original =
    '---\ntitle:   "Alpha  eins"\ndescription: Erstes Feature.\nepic: "welt"\nsessions: ["s1"]\nfremd: 7\n---\n\n# Alpha eins\n\nText.\n'

  it('setzt autopilot: true, lässt fremde Schlüssel stehen, und das Board liest die Markierung', async () => {
    await put('.scratch/a/spec.md', original)
    expect(await setFeatureMark(write(), 'autopilot', true, { features: ['a'] })).toEqual([
      { feature: 'a', result: { kind: 'saved' } }
    ])
    expect(await specOf('a')).toBe(
      '---\ntitle:   "Alpha  eins"\ndescription: Erstes Feature.\nepic: "welt"\nsessions: ["s1"]\nfremd: 7\nautopilot: true\n---\n\n# Alpha eins\n\nText.\n'
    )
    expect(await flags()).toEqual({ a: true })
  })

  it('entfernt die Markierung wieder: Danach steht die Datei wie am Anfang', async () => {
    await put('.scratch/a/spec.md', original)
    await setFeatureMark(write(), 'autopilot', true, { features: ['a'] })
    expect(await setFeatureMark(write(), 'autopilot', false, { features: ['a'] })).toEqual([
      { feature: 'a', result: { kind: 'saved' } }
    ])
    expect(await specOf('a')).toBe(original)
    expect(await flags()).toEqual({ a: false })
  })

  it('ohne spec.md: an legt eine an, aus lässt das Feature ohne', async () => {
    await put('.scratch/b/issues/01-eins.md', ticketText('ready-for-agent'))
    expect(await setFeatureMark(write(), 'autopilot', false, { features: ['b'] })).toEqual([
      { feature: 'b', result: { kind: 'saved' } }
    ])
    await expect(specOf('b')).rejects.toThrow()
    expect(await setFeatureMark(write(), 'autopilot', true, { features: ['b'] })).toEqual([
      { feature: 'b', result: { kind: 'saved' } }
    ])
    expect(await specOf('b')).toMatch(/^---\ntitle: "B"\nautopilot: true\n---\n\n# B\n/)
    expect(await flags()).toEqual({ b: true })
  })

  it('nennt ein Feature, das es nicht gibt oder das kein Ordnername ist, und schreibt die anderen', async () => {
    await put('.scratch/a/spec.md', original)
    expect(await setFeatureMark(write(), 'autopilot', true, { features: ['weg', '../a', 'a'] })).toEqual([
      { feature: 'weg', result: { kind: 'refused', reason: 'gone' } },
      { feature: '../a', result: { kind: 'refused', reason: 'outside' } },
      { feature: 'a', result: { kind: 'saved' } }
    ])
    expect(await flags()).toEqual({ a: true })
  })

  it('meldet ein gescheitertes Schreiben je Feature; die anderen schreibt es trotzdem', async () => {
    await put('.scratch/a/spec.md', original)
    await put('.scratch/b/spec.md', '---\ntitle: "B"\n---\n# B\n')
    // Die spec.md von a ist gesperrt; alles andere geht an die echten Dateien.
    const update = (...args: Parameters<EnvironmentFiles['update']>) =>
      args[1].startsWith('.scratch/a/')
        ? Promise.resolve({ reason: 'locked' as const })
        : environmentFiles.update(...args)
    const locked = { ...environmentFiles, update: update as EnvironmentFiles['update'] }
    const results = await setFeatureMark(write({ files: locked }), 'autopilot', true, { features: ['a', 'b'] })
    expect(results).toEqual([
      { feature: 'a', result: expect.objectContaining({ kind: 'failed' }) },
      { feature: 'b', result: { kind: 'saved' } }
    ])
    expect(await flags()).toEqual({ a: false, b: true })
  })
})

describe('Alle Features des Epics (Q86)', () => {
  it('setzt und entfernt die Markierung aller Features des Epics, nur dort', async () => {
    await put('.scratch/a/spec.md', '---\ntitle: "A"\nepic: "welt"\n---\n# A\n')
    await put('.scratch/b/spec.md', '---\ntitle: "B"\nepic: "welt"\n---\n# B\n')
    await put('.scratch/c/spec.md', '---\ntitle: "C"\nepic: "meer"\n---\n# C\n')
    await put('.scratch/d/spec.md', '---\ntitle: "D"\n---\n# D\n')
    expect(await setFeatureMark(write(), 'autopilot', true, { epic: 'welt' })).toEqual([
      { feature: 'a', result: { kind: 'saved' } },
      { feature: 'b', result: { kind: 'saved' } }
    ])
    expect(await flags()).toEqual({ a: true, b: true, c: false, d: false })
    expect(await specOf('a')).toBe('---\ntitle: "A"\nepic: "welt"\nautopilot: true\n---\n# A\n')

    await setFeatureMark(write(), 'autopilot', false, { epic: 'welt' })
    expect(await flags()).toEqual({ a: false, b: false, c: false, d: false })
    expect(await specOf('a')).toBe('---\ntitle: "A"\nepic: "welt"\n---\n# A\n')
  })

  it('lässt eingestellte Features des Epics aus; ein leeres Epic schreibt nichts', async () => {
    await put('.scratch/a/spec.md', '---\ntitle: "A"\nepic: "welt"\n---\n# A\n')
    await put('.scratch/z/spec.md', '---\ntitle: "Z"\nepic: "welt"\nstatus: sunset\n---\n# Z\n')
    expect(await setFeatureMark(write(), 'autopilot', true, { epic: 'welt' })).toEqual([
      { feature: 'a', result: { kind: 'saved' } }
    ])
    expect(await flags()).toEqual({ a: true, z: false })
    expect(await setFeatureMark(write(), 'autopilot', true, { epic: 'leer' })).toEqual([])
  })
})

describe('Fastlane (workflows/87)', () => {
  const flagsOf = async () => (await readWorkflow(environmentFiles, environment, '.scratch')).features[0]

  it('schreibt und entfernt nur fastlane:, neben autopilot:', async () => {
    const before = '---\ntitle: "A"\nautopilot: true\n---\n# A\n'
    await put('.scratch/a/spec.md', before)
    expect(await setFeatureMark(write(), 'fastlane', true, { features: ['a'] })).toEqual([
      { feature: 'a', result: { kind: 'saved' } }
    ])
    expect(await specOf('a')).toBe('---\ntitle: "A"\nautopilot: true\nfastlane: true\n---\n# A\n')
    expect(await flagsOf()).toMatchObject({ autopilot: true, fastlane: true })
    await setFeatureMark(write(), 'fastlane', false, { features: ['a'] })
    expect(await specOf('a')).toBe(before)
  })

  it('erkennt die Zeile, die ein Agent von Hand in die spec.md schreibt', async () => {
    await put('.scratch/a/spec.md', '---\ntitle: "A"\nfastlane: true\nepic: "welt"\n---\n# A\n')
    expect(await flagsOf()).toMatchObject({ autopilot: false, fastlane: true })
  })
})
