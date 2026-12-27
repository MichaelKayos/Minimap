/**
 * Verweise im Import (workflow-board/63), gegen echte Ordner: Jeder
 * umgeschriebene Link führt nach dem Schreiben zu einer vorhandenen Datei, auch
 * bei Teil-Import und nach dem Nachrücken der Ticketnummern.
 */
import { readdir, readFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { writeImport } from '@src/main/workflow/requirements-import'
import { readExisting } from './import-existing.testutil'
import { messagesFor } from '@src/shared/i18n'
import { fileHeadings } from '@src/shared/workflow/prompt'
import { planImport } from '@src/shared/workflow/import/plan'
import type { ImportPlan } from '@src/shared/workflow/import/plan-model'
import { surveyImport } from '@src/shared/workflow/import/survey'
import { defaultImportMapping } from '@src/shared/workflow/import/survey-model'
import { fixtureFiles } from '../../shared/workflow/import/fixture-files.testutil'
import { config, environment, put, useWorkflowEnvironment, write } from './workflow.testutil'

useWorkflowEnvironment()

const texts = messagesFor('de').workflow.requirementsImport
const labels = { criteria: fileHeadings.de.criteria, ...texts.file }
const noSession = { ...config, featureSession: false }
const withoutFeature = { withoutFeature: texts.withoutFeature }
const hooks = () => ({
  saveEpics: vi.fn(async (epics: readonly { id: string }[]) => ({ added: epics.map(({ id }) => id), full: [] })),
  progress: vi.fn()
})
const base = () => join(environment, '.scratch')
const mappingOf = (files: typeof fixtureFiles) => defaultImportMapping(surveyImport(files))

/** Alle Markdown-Dateien unter `.scratch/` mit ihrem Text. */
async function written(): Promise<Map<string, string>> {
  const names = (await readdir(base(), { recursive: true })).filter((name) => name.endsWith('.md'))
  return new Map(
    await Promise.all(
      names.map(async (name) => [name.replace(/\\/g, '/'), await readFile(join(base(), name), 'utf8')] as const)
    )
  )
}

/** Die relativen Links auf `.md`-Dateien eines Textes. */
const markdownLinks = (text: string): string[] =>
  [...text.matchAll(/\]\(([^)\s:]+\.md)\)/g)].map((match) => decodeURIComponent(match[1] ?? ''))

describe('Verweise im Import schreiben', { timeout: 30_000 }, () => {
  it('jeder umgeschriebene Link der Fixture führt zu einer geschriebenen Datei', async () => {
    const existing = await readExisting(write({ config: noSession }))
    const plan = planImport({ files: fixtureFiles, mapping: mappingOf(fixtureFiles), existing, labels: withoutFeature })
    const result = await writeImport(write({ config: noSession }), plan as ImportPlan, labels, hooks())
    expect(result.failed).toEqual([])
    const files = await written()
    const ticket = files.get('online-verlaengerung/issues/01-pbi-102-verlaengerungsfrist-anzeigen.md') ?? ''
    expect(ticket).toContain('Die Frist steht im Konto, siehe [Online-Verlängerung](../spec.md).')
    const spec = files.get('online-verlaengerung/spec.md') ?? ''
    expect(spec).toContain('[PBI-102 Verlängerungsfrist anzeigen](issues/01-pbi-102-verlaengerungsfrist-anzeigen.md)')
    const links = [...files].flatMap(([name, text]) => markdownLinks(text).map((link) => ({ name, link })))
    expect(links.length).toBeGreaterThanOrEqual(2)
    for (const { name, link } of links) {
      const target = resolve(base(), dirname(name), link)
      expect(files.has(target.slice(base().length + 1).replace(/\\/g, '/')), `${name} -> ${link}`).toBe(true)
    }
  })

  it('Teil-Import: Links zeigen auf Dateien früherer Importe und auf nachgerückte Nummern', async () => {
    const first = planImport({
      files: fixtureFiles,
      mapping: mappingOf(fixtureFiles),
      existing: await readExisting(write({ config: noSession })),
      labels: withoutFeature
    }) as ImportPlan
    await writeImport(write({ config: noSession }), first, labels, hooks())
    const more = [
      ...fixtureFiles,
      { path: 'Neu/Mehr.md', text: '---\ntype: PBI\nparent: "[[Vormerkungen]]"\n---\nMehr.' },
      {
        path: 'Neu/Verweis.md',
        text: '---\ntype: PBI\nparent: "[[Vormerkungen]]"\n---\nSiehe [[Mehr]], [[Story Warteliste|Warteliste]] und [[Vormerkungen]].'
      }
    ]
    const known = {
      ...noSession,
      epics: first.epics.map(({ id, title }) => ({ id, title, description: '', features: [] }))
    }
    const second = planImport({
      files: more,
      mapping: mappingOf(more),
      existing: await readExisting(write({ config: known })),
      labels: withoutFeature
    }) as ImportPlan
    expect(second.features[0]?.tickets.map(({ number }) => number)).toEqual(['04', '05'])
    // Zwischen Plan und Schreiben legt jemand 04 an: Beide Tickets rücken nach, die Links mit.
    await put('.scratch/vormerkungen/issues/04-dazwischen.md', '# 04: dazwischen\n\n**Status:** needs-triage\n')
    const result = await writeImport(write({ config: known }), second, labels, hooks())
    expect(result.created).toEqual([
      '.scratch/vormerkungen/issues/05-mehr.md',
      '.scratch/vormerkungen/issues/06-verweis.md'
    ])
    const files = await written()
    expect(files.get('vormerkungen/issues/06-verweis.md')).toContain(
      'Siehe [Mehr](05-mehr.md), [Warteliste](03-story-warteliste.md) und [Vormerkungen](../spec.md).'
    )
    expect(files.has('vormerkungen/issues/03-story-warteliste.md')).toBe(true)
  })
  it('erst ein Unterordner, dann der ganze Vault: source_id erkennt das Feature, nichts doppelt, Tickets in seinen Ordner', async () => {
    const featuresOnly = fixtureFiles
      .filter(({ path }) => path.startsWith('Features/'))
      .map((file) => ({ ...file, path: file.path.slice('Features/'.length) }))
    const first = planImport({
      files: featuresOnly,
      mapping: mappingOf(featuresOnly),
      existing: await readExisting(write({ config: noSession })),
      labels: withoutFeature
    }) as ImportPlan
    await writeImport(write({ config: noSession }), first, labels, hooks())
    expect((await written()).get('vormerkungen/spec.md')).toContain('source_id: "F-12"')
    const known = {
      ...noSession,
      epics: first.epics.map(({ id, title }) => ({ id, title, description: '', features: [] }))
    }
    const whole = planImport({
      files: fixtureFiles,
      mapping: mappingOf(fixtureFiles),
      existing: await readExisting(write({ config: known })),
      labels: withoutFeature
    }) as ImportPlan
    expect(whole.outcomes.find(({ path }) => path === 'Features/Vormerkungen.md')?.outcome).toBe('already-imported')
    expect(whole.features.map(({ folder }) => folder)).not.toContain('vormerkungen-2')
    const result = await writeImport(write({ config: known }), whole, labels, hooks())
    expect(result.failed).toEqual([])
    const files = await written()
    expect([...files.keys()].filter((name) => name.startsWith('vormerkungen/issues/'))).toHaveLength(3)
    expect([...files.keys()].some((name) => name.startsWith('ohne-feature/') && name.includes('vormerkung'))).toBe(
      false
    )
    for (const [name, text] of files) {
      for (const link of markdownLinks(text)) {
        const target = resolve(base(), dirname(name), link)
        expect(files.has(target.slice(base().length + 1).replace(/\\/g, '/')), `${name} -> ${link}`).toBe(true)
      }
    }
  })
})
