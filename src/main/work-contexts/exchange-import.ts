/**
 * Import einer Austauschfassung in den lokalen Stand (M15, Ticket 68; D04, D15, D23, D26, D27, D44, ADR 0030).
 * Nur der Nutzer importiert, und nur nach Vorschau und Bestätigung. Die Vorschau liest Bestand, Ziel und
 * Datei und vergleicht je Kennung Basis, lokale Fassung und Datei (`exchange-reconcile.ts`); sie schreibt
 * nichts. Die Bestätigung rechnet alles neu und bricht bei jeder Abweichung ab.
 *
 * Übernommen wird über den normalen Weg (`update`, D23): je Eintrag gegen die Revision der Vorschau, ohne
 * Entwurf, sodass offene Entwürfe bleiben und eine späte fremde Änderung zum Konflikt wird (55), nie still
 * überschrieben. Die Datei bleibt unberührt; danach gilt sie als neue gemeinsame Basis. Aus der Datei
 * stammen nur Texte: keine Rechte, Freigaben, Bindungen oder Werkzeugaufrufe, und zurückgehaltene
 * Abschnitte bleiben unberührt.
 */
import { textDigest } from '../../shared/work-contexts/base-context'
import type { ExchangeMaterial } from '../../shared/work-contexts/exchange'
import {
  importChanges,
  type Agreed,
  type CompareItem,
  type ExchangeDecision
} from '../../shared/work-contexts/exchange-compare'
import { readExchange, sectionExchangeId } from '../../shared/work-contexts/exchange-format'
import type { ImportExpect, ImportOutcome, ImportPreview, ImportStop } from '../../shared/work-contexts/exchange-import'
import type { WorkContextAccess } from '../../shared/work-contexts/model'
import type { TextVersion } from '../ports/environment-files'
import type { WorkContextStore } from '../ports/work-context-store'
import type { FactFiles } from './checkout-facts'
import type { ExchangeQueue } from './exchange-queue'
import { baseFor, namedRows, reconcileOf } from './exchange-reconcile'
import { fileOf, projectTarget, type ExchangeFiles, type Located, type Project, type Refusal } from './exchange-target'
import { maskSensitive } from '../../shared/work-contexts/sensitive-text'

type Access<T> = Promise<WorkContextAccess<T>>
type ProjectOf = (environment: string) => Promise<Project | Refusal>

interface ImportInput {
  /** Gleiche ID mit gleichem Inhalt wirkt einmal (D23). */
  operationId: string
  decisions: ExchangeDecision[]
  expect: ImportExpect
}

export interface WorkContextImport {
  /** Vergleicht Basis, lokale Fassung und Datei; schreibt nichts. */
  importPreview(environment: string, id: string, checkoutId: string): Access<ImportPreview>
  /** Übernimmt genau die bestätigte Vorschau mit den Entscheidungen in den lokalen Stand. */
  importApply(environment: string, id: string, checkoutId: string, input: ImportInput): Access<ImportOutcome>
}

interface Computed {
  preview: ImportPreview
  items: CompareItem[]
  material: ExchangeMaterial
  file: TextVersion | undefined
  agreed?: Agreed
  projectId: string
}

const user = { kind: 'user' } as const

/** Die zulässigen Abschnitte, die in der Datei stehen; sie bilden die Auswahl der neuen Basis. */
function sectionsIn(id: string, material: ExchangeMaterial, text: string): string[] {
  const parsed = readExchange(text)
  if ('problem' in parsed) return []
  const present = new Set(parsed.sections.map((section) => section.id))
  const admitted = [...material.sections.map((section) => section.section), ...(material.empty ?? [])]
  return admitted.filter((key) => present.has(sectionExchangeId(id, key)))
}

export function importMethods(
  store: WorkContextStore,
  factFiles: FactFiles,
  files: ExchangeFiles | undefined,
  projectOf: ProjectOf,
  now: () => number,
  oneExchangeAtATime: ExchangeQueue,
  /** Wie beim Export: Einträge mit Zugangsdaten oder internen Pfaden bleiben außen vor (Ticket 67.2). */
  internal: readonly string[] = []
): WorkContextImport {
  async function compute(environment: string, id: string, checkoutId: string): Promise<{ value: Computed } | Refusal> {
    const found = await projectTarget({ store, factFiles, files, projectOf }, environment, id, checkoutId)
    return 'reason' in found ? found : computeIn(found, id, checkoutId)
  }

  /** Die Vorschau des Imports für ein gefundenes Ziel. */
  async function computeIn(
    { project, target, io }: Located,
    id: string,
    checkoutId: string
  ): Promise<{ value: Computed } | Refusal> {
    const read = await store.exchangeMaterial(project.projectId, id, checkoutId)
    if (!('value' in read)) return read
    const material = { value: maskSensitive(read.value, { root: target.root, internal }) }
    const { file } = await fileOf(target, material.value, io)
    const where = { projectId: project.projectId, id }
    const empty = { revision: material.value.revision, file: file?.version ?? 'absent', target: target.digest }
    const shell = { path: target.entry, checkoutId, items: [], ignored: 0 }
    const base = file && baseFor(material.value.record, file)
    const unknownBase = !base
    const done = (preview: ImportPreview, items: CompareItem[] = [], agreed?: Computed['agreed']) => ({
      value: { preview, items, material: material.value, file, projectId: project.projectId, ...(agreed && { agreed }) }
    })
    if (target.key.kind === 'link' || (target.key.kind === 'file' && !file))
      return done({ ...shell, state: 'protected', unknownBase, expect: { ...empty, digest: textDigest('') } })
    if (!file) return done({ ...shell, state: 'absent', unknownBase, expect: { ...empty, digest: textDigest('') } })
    const result = await reconcileOf(store, where, material.value, file, now)
    if ('reason' in result) return result
    if ('manual' in result)
      return done({
        ...shell,
        state: 'manual',
        manual: result.manual,
        unknownBase,
        expect: { ...empty, digest: textDigest(result.manual) }
      })
    const items = namedRows(result.items, material.value)
    const digest = textDigest(JSON.stringify([items, result.ignored, file.version]))
    const preview: ImportPreview = {
      ...shell,
      state: items.length ? 'changes' : 'same',
      unknownBase,
      items,
      ignored: result.ignored,
      expect: { ...empty, digest }
    }
    return done(preview, result.items, result.agreed)
  }

  /** Welcher Teil der Bindung abweicht; `undefined`, wenn die Vorschau noch gilt. */
  function drift(expect: ImportExpect, current: ImportExpect): ImportStop | undefined {
    if (expect.target !== current.target) return 'target'
    if (expect.file !== current.file) return 'file'
    return expect.revision !== current.revision || expect.digest !== current.digest ? 'content' : undefined
  }

  /** Merkt die Datei als neue gemeinsame Basis; ein offener Versuch wird vorher abgeglichen. */
  async function remember(computed: Computed, id: string, checkoutId: string, revision: number) {
    const { projectId, material, file, agreed } = computed
    if (!file || !agreed) return
    const pending = material.record?.pending
    if (pending) {
      const landed = textDigest(file.text) === pending.digest
      await store.settleExchange(
        projectId,
        id,
        checkoutId,
        landed ? { kind: 'written', version: file.version } : { kind: 'dropped' }
      )
    }
    const sections = sectionsIn(id, material, file.text)
    const attempt = {
      revision,
      sections,
      derivations: material.record?.base?.derivations ?? [],
      digest: textDigest(file.text),
      agreed,
      previous: file.version
    }
    const begun = await store.beginExchange(projectId, id, checkoutId, attempt)
    if ('value' in begun)
      await store.settleExchange(projectId, id, checkoutId, { kind: 'written', version: file.version })
  }

  return {
    async importPreview(environment, id, checkoutId) {
      const computed = await compute(environment, id, checkoutId)
      return 'value' in computed ? { value: computed.value.preview } : computed
    },
    // Wie der Export je Datei nacheinander: ein offener Versuch wird nie von zwei Fenstern zugleich abgeglichen.
    importApply: (environment, id, checkoutId, { operationId, decisions, expect }) =>
      oneExchangeAtATime(id, checkoutId, async () => {
        const computed = await compute(environment, id, checkoutId)
        if (!('value' in computed)) return computed
        const { preview, items, projectId } = computed.value
        const stopped = (cause: ImportStop) => ({ value: { kind: 'stopped' as const, cause } })
        const moved = drift(expect, preview.expect)
        if (moved) return stopped(moved)
        if (preview.state !== 'changes' && preview.state !== 'same') return stopped('manual')
        const revision = preview.expect.revision
        const plan = importChanges(items, decisions, revision, () => crypto.randomUUID())
        if (!plan) return stopped('undecided')
        let current = revision
        let conflicts = 0
        if (plan.changes.length || plan.title !== undefined) {
          const change = {
            operationId,
            base: revision,
            titleBase: revision,
            changes: plan.changes,
            ...(plan.title !== undefined && { title: plan.title }),
            provenance: { origin: 'user' as const }
          }
          const written = await store.update(projectId, id, change, { recipient: user, at: now() })
          if (!('value' in written)) return written
          current = written.value.revision
          const touched = new Set(plan.changes.map((item) => (item.kind === 'add' ? item.entry.id : item.id)))
          conflicts = written.value.conflicts.filter((item) =>
            item.entryId === null ? plan.title !== undefined : touched.has(item.entryId)
          ).length
        }
        await remember(computed.value, id, checkoutId, current)
        return { value: { kind: 'imported' as const, revision: current, conflicts } }
      })
  }
}
