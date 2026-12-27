/**
 * Export einer ausdrücklich gewählten Austauschfassung in eine zugeordnete Arbeitskopie (M15, Ticket 67;
 * D15, D17, D26, D27, D29, ADR 0030, Forschung 48). Nur der Nutzer exportiert. Das Ziel nennt die
 * Oberfläche als Arbeitskopie aus den Zuordnungen (Ticket 75); der Dienst prüft ihre Ordneridentität
 * und den gemeinsamen Git-Ordner wie beim Zuordnen und rät nie einen Ordner.
 *
 * Die Vorschau liest nur: Bestand, Ziel und Datei. Sie bindet Revision, Prüfsumme des Texts, Dateiversion
 * und aufgelöstes Ziel (`ExchangeExpect`). Beim Schreiben rechnet der Dienst alles neu und bricht bei jeder
 * Abweichung ab; die letzte Prüfung von Ziel, Inhalt und Rechten läuft in `change` von `files.update`,
 * unmittelbar vor dem Ersetzen. Der Bestand vermerkt den Versuch davor und die neue Basis erst, wenn die
 * Datei danach den Text enthält. Kein Git: nichts wird gestaged, committet oder gepusht.
 */
import { messages } from '../../shared/i18n/current'
import { textDigest } from '../../shared/work-contexts/base-context'
import type { DerivationView } from '../../shared/work-contexts/derivations'
import {
  exchangeDocument,
  exchangeRows,
  type BaseState,
  type ExchangeExpect,
  type ExchangeMaterial,
  type ExchangeOutcome,
  type ExchangeRow,
  type ExchangePreview,
  type ExchangeSelection,
  type ExchangeStop,
  type ExportedDerivation
} from '../../shared/work-contexts/exchange'
import {
  type ExchangeDocument,
  readExchange,
  sectionExchangeId,
  writeExchange
} from '../../shared/work-contexts/exchange-format'
import type { CompareItem, ExchangeDecision } from '../../shared/work-contexts/exchange-compare'
import type { WorkContextAccess } from '../../shared/work-contexts/model'
import type { TextVersion } from '../ports/environment-files'
import type { WorkContextStore } from '../ports/work-context-store'
import type { FactFiles } from './checkout-facts'
import {
  FOLDER,
  fileOf,
  fits,
  keyOf,
  projectTarget,
  type ExchangeFiles,
  type Project,
  type Refusal,
  type Target
} from './exchange-target'
import type { ExchangeQueue } from './exchange-queue'
import { decidedWrite, reconcileExport, sectionHeading } from './exchange-reconcile'
import { writeConfirmed } from './exchange-write'
import { maskSensitive, sensitiveCause, type PathRules } from '../../shared/work-contexts/sensitive-text'

type Access<T> = Promise<WorkContextAccess<T>>
type ProjectOf = (environment: string) => Promise<Project | Refusal>

export type { ExchangeFiles } from './exchange-target'

export interface WorkContextExchange {
  /** Die Vorschau gegenüber der Datei in der gewählten Arbeitskopie; schreibt nichts. */
  exportPreview(
    environment: string,
    id: string,
    checkoutId: string,
    selection: ExchangeSelection
  ): Access<ExchangePreview>
  /** Schreibt genau die bestätigte Vorschau, sonst bricht es ab. */
  exportWrite(
    environment: string,
    id: string,
    checkoutId: string,
    selection: ExchangeSelection,
    expect: ExchangeExpect,
    confirm?: ExportConfirm
  ): Access<ExchangeOutcome>
}

/**
 * Was der Nutzer beim Export mit außerhalb geänderter Datei zusätzlich bestätigt (Ticket 68): je Änderung der
 * Datei eine Entscheidung und gesondert die Entfernung inzwischen nicht mehr freigegebener Abschnitte.
 */
interface ExportConfirm {
  decisions?: ExchangeDecision[] | undefined
  withdraw?: boolean | undefined
}

const user = { kind: 'user' } as const

interface Computed {
  preview: ExchangePreview
  target: Target
  text: string
  file: TextVersion | undefined
  base: BaseState
  included: { sections: string[]; derivations: string[] }
  projectId: string
  doc: ExchangeDocument
  items: CompareItem[]
}

/** Der Zustand der Vorschau als Wert; geschützt mit Grund. */
function stateOf(
  base: BaseState,
  file: TextVersion | undefined,
  text: string,
  key: Target['key'],
  rows: readonly ExchangeRow[]
): Pick<ExchangePreview, 'state' | 'cause'> {
  if (base.kind === 'protected') return { state: 'protected', cause: key.kind === 'link' ? 'link' : base.cause }
  if (!file) return { state: 'new' }
  // Weicht nur die Kopfzeile ab (etwa die Revision nach einer Änderung an einem privaten Abschnitt), gibt es
  // nichts zu schreiben: Die Datei zeigt denselben freigegebenen Inhalt.
  const unchanged = file.text === text || rows.every((row) => row.change === 'same')
  return { state: unchanged ? 'same' : 'update' }
}

/**
 * Die Zeilen gegenüber der Datei; eine fremde Datei ohne lesbares Format zählt wie keine. Die neue Fassung
 * wird wie die Datei gelesen, damit beide Seiten gleich geglättet sind (Leerraum am Ende, Zeilenenden).
 */
function rowsOf(
  doc: ExchangeDocument,
  text: string,
  file: TextVersion | undefined,
  names: ReadonlyMap<string, string>
) {
  const parsed = file ? readExchange(file.text) : undefined
  const next = readExchange(text)
  return exchangeRows('format' in next ? next : doc, parsed && 'format' in parsed ? parsed : undefined, (key) =>
    names.get(key)
  )
}

const withheldOf = (material: ExchangeMaterial): ExchangePreview['withheld'] => {
  const masked = material.masked ?? []
  return {
    private: material.withheld.filter((item) => item.cause === 'private').length,
    notExported: material.withheld.filter((item) => item.cause === 'not-exported').length,
    ...(masked.length && {
      credential: masked.filter((item) => item.cause === 'credential').length,
      internalPath: masked.filter((item) => item.cause === 'internal-path').length
    })
  }
}

export function exchangeMethods(
  store: WorkContextStore,
  factFiles: FactFiles,
  files: ExchangeFiles | undefined,
  projectOf: ProjectOf,
  now: () => number,
  oneExchangeAtATime: ExchangeQueue,
  /** Profil, Nutzerdaten und Protokolle: Pfade darin gehen nie in eine Datei (Ticket 67.2). */
  internal: readonly string[] = []
): WorkContextExchange {
  const words = () => messages()
  /** Die gewählten Ableitungen nach ihrer Prüfung für den Export, unmittelbar jetzt. */
  async function derivedOf(projectId: string, id: string, chosen: readonly string[], rules: PathRules) {
    const derived: ExportedDerivation[] = []
    const refused: { id: string; cause: string }[] = []
    if (!chosen.length) return { derived, refused }
    const listed = await store.derivations(projectId, id, { recipient: user, at: now() })
    const kinds = new Map(('value' in listed ? listed.value : []).map((doc: DerivationView) => [doc.id, doc.kind]))
    for (const derivationId of chosen) {
      const use = await store.useDerivation(projectId, id, derivationId, 'export', { recipient: user, at: now() })
      const kind = kinds.get(derivationId)
      const masked = 'value' in use && use.value.kind === 'usable' && sensitiveCause(use.value.text, rules)
      if (masked) refused.push({ id: derivationId, cause: masked })
      else if ('value' in use && use.value.kind === 'usable' && kind)
        derived.push({ id: derivationId, heading: words().workContextDerivations.kinds[kind], text: use.value.text })
      else
        refused.push({
          id: derivationId,
          cause: 'value' in use && use.value.kind === 'locked' ? use.value.cause : 'unclear'
        })
    }
    return { derived, refused }
  }

  /** Die neue Fassung aus Bestand und Auswahl; ändert sich Inhalt oder Recht, ändert sich ihr Text. */
  async function documentOf(
    projectId: string,
    id: string,
    checkoutId: string,
    selection: ExchangeSelection,
    root: string
  ) {
    const read = await store.exchangeMaterial(projectId, id, checkoutId)
    if (!('value' in read)) return read
    // Zugangsdaten und interne Pfade verlassen den Bestand nicht, auch nicht in Vorschau und Vergleich.
    const rules = { root, internal }
    const material = maskSensitive(read.value, rules)
    const { derived, refused } = await derivedOf(projectId, id, selection.derivations, rules)
    const heading = sectionHeading
    const doc = exchangeDocument(id, material, selection, derived, heading)
    return { value: { material, doc, text: writeExchange(doc), refused, heading } }
  }

  async function compute(
    environment: string,
    id: string,
    checkoutId: string,
    selection: ExchangeSelection
  ): Promise<{ value: Computed } | Refusal> {
    const found = await projectTarget({ store, factFiles, files, projectOf }, environment, id, checkoutId)
    if ('reason' in found) return found
    const { project, target, io } = found
    const built = await documentOf(project.projectId, id, checkoutId, selection, target.root)
    if (!('value' in built)) return built
    const { material, doc, text, refused, heading } = built.value
    const { file, base } = await fileOf(target, material, io)
    const names = new Map(
      material.sections.map((section) => [sectionExchangeId(id, section.section), heading(section)])
    )
    const rows = rowsOf(doc, text, file, names)
    const where = { projectId: project.projectId, id }
    const reconciled = await reconcileExport(store, where, { material, file, base, key: target.key }, now)
    if ('reason' in reconciled) return reconciled
    const preview: ExchangePreview = {
      path: target.entry,
      checkoutId,
      ...stateOf(base, file, text, target.key, rows),
      ...reconciled.preview,
      rows,
      withheld: withheldOf(material),
      choices: material.sections.map((section) => ({
        section: section.section,
        name: heading(section),
        entries: section.entries.length
      })),
      refused,
      expect: {
        revision: material.revision,
        digest: textDigest(text),
        file: file?.version ?? 'absent',
        target: target.digest
      }
    }
    const included = {
      sections: selection.sections.filter((key) => names.has(sectionExchangeId(id, key))),
      derivations: doc.derived.map((item) => item.id)
    }
    const items = reconciled.items
    return { value: { preview, target, text, file, base, included, projectId: project.projectId, doc, items } }
  }

  /** Welcher Teil der Bindung abweicht; `undefined`, wenn die Vorschau noch gilt. */
  function drift(expect: ExchangeExpect, now: ExchangeExpect): ExchangeStop | undefined {
    if (expect.target !== now.target) return 'target'
    if (expect.file !== now.file) return 'file'
    return expect.revision !== now.revision || expect.digest !== now.digest ? 'content' : undefined
  }

  return {
    async exportPreview(environment, id, checkoutId, selection) {
      const computed = await compute(environment, id, checkoutId, selection)
      return 'value' in computed ? { value: computed.value.preview } : computed
    },
    // Berechnung und Schreiben je Datei nacheinander: Ein zweites Fenster sieht danach die neue Datei (S-69).
    exportWrite: (environment, id, checkoutId, selection, expect, confirm = {}) =>
      oneExchangeAtATime(id, checkoutId, async () => {
        const computed = await compute(environment, id, checkoutId, selection)
        if (!('value' in computed)) return computed
        const { preview, target, file, included, projectId } = computed.value
        const stopped = (cause: ExchangeStop) => ({ value: { kind: 'stopped' as const, cause } })
        const moved = drift(expect, preview.expect)
        if (moved || !files || !FOLDER) return stopped(moved ?? 'target')
        if (preview.withdrawn && !confirm.withdraw) return stopped('withdraw')
        const decided = decidedWrite(computed.value, confirm.decisions ?? [])
        if ('stop' in decided) return stopped(decided.stop)
        const { text, base } = decided
        // Behaltene Abschnitte der Datei gehören mit zur neuen Basis.
        const kept = preview.choices
          .map((choice) => choice.section)
          .filter((key) => decided.sections.includes(sectionExchangeId(id, key)))
        return writeConfirmed(
          store,
          files,
          { projectId, id, checkoutId },
          {
            root: target.root,
            entry: target.entry,
            folder: FOLDER,
            folderMissing: target.key.kind === 'folder-missing',
            text,
            file,
            base,
            included: { ...included, sections: kept },
            expect,
            sameTarget: (resolved) => fits(target.key, keyOf(resolved)),
            async sameContent() {
              const again = await documentOf(projectId, id, checkoutId, selection, target.root)
              return (
                'value' in again &&
                again.value.material.revision === expect.revision &&
                textDigest(again.value.text) === expect.digest
              )
            }
          }
        )
      })
  }
}
