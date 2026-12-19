/**
 * Das Schreiben einer bestätigten Austauschfassung (Ticket 67; ADR 0030, Forschung 48). Dateisystem und
 * Bestand teilen keine Transaktion: Ein offener Versuch aus einem früheren Lauf wird zuerst abgeglichen,
 * dann steht der neue Versuch im Bestand, bevor die Datei sich ändert. Erst wenn die Datei danach genau den
 * Text enthält, wird er zur gemeinsamen Basis. Jeder ungewisse Ausgang bleibt als Versuch stehen; die
 * nächste Vorschau gleicht ihn ab, bevor wiederholt wird.
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { FileReason } from '../../shared/file-problem'
import { textDigest } from '../../shared/work-contexts/base-context'
import { agreedOfText } from '../../shared/work-contexts/exchange-compare'
import type { BaseState, ExchangeExpect, ExchangeOutcome, ExchangeStop } from '../../shared/work-contexts/exchange'
import type { WorkContextAccess } from '../../shared/work-contexts/model'
import type { EnvironmentFiles, Resolved, TextVersion } from '../ports/environment-files'
import type { WorkContextStore } from '../ports/work-context-store'

type Files = Pick<EnvironmentFiles, 'readText' | 'update' | 'makeFolder' | 'resolve'>

interface ConfirmedExchange {
  root: AbsolutePath
  entry: EntryPath
  folder: EntryPath
  /** Fehlt der Ordner, legt der Dienst ihn erst jetzt an; die Vorschau legte nichts an. */
  folderMissing: boolean
  text: string
  file: TextVersion | undefined
  base: BaseState
  included: { sections: string[]; derivations: string[] }
  expect: ExchangeExpect
  /** Ob das Ziel unmittelbar vor dem Ersetzen noch dasselbe ist. */
  sameTarget(now: Resolved): boolean
  /** Ob Inhalt und Rechte unmittelbar vor dem Ersetzen noch denselben Text ergeben. */
  sameContent(): Promise<boolean>
}

interface Where {
  projectId: string
  id: string
  checkoutId: string
}

/** Die Datei ist seit der Vorschau eine andere: geändert, entstanden oder gelöscht. */
const STOPPED: readonly FileReason[] = ['changed', 'exists', 'missing']
/** Gründe, bei denen sicher nichts geschrieben wurde; `failed` lässt den Ausgang offen. */
const CERTAIN: readonly FileReason[] = [
  'not-a-file',
  'outside',
  'locked',
  'denied',
  'no-space',
  'read-only',
  'too-large',
  'not-text'
]

type Settle = (written?: string) => ReturnType<WorkContextStore['settleExchange']>
/** Was beim Ersetzen geschah: abgebrochen vor dem Ersetzen, abgelehnt oder geschrieben. */
type Replaced = { aborted: ExchangeStop } | Awaited<ReturnType<Files['update']>>

/** Ersetzt die Datei; Ziel, Inhalt und Rechte prüft `change` unmittelbar vor dem Ersetzen. */
async function replace(files: Files, confirmed: ConfirmedExchange): Promise<Replaced> {
  let aborted: ExchangeStop | undefined
  const { root, entry, file, text } = confirmed
  const result = await files.update(
    root,
    entry,
    async () => {
      if (!confirmed.sameTarget(await files.resolve(root, entry))) aborted = 'target'
      else if (!(await confirmed.sameContent())) aborted = 'content'
      return aborted ? undefined : text
    },
    // Ohne `create`: Eine nach der Vorschau gelöschte Datei ergibt `missing`, sie entsteht nicht neu.
    { expect: file ? { version: file.version } : 'absent' }
  )
  return aborted ? { aborted } : result
}

/** Der Ausgang aus dem Ersetzen; nur ein sicheres Nicht-Schreiben verwirft den Versuch. */
async function settled(
  replaced: Replaced,
  files: Files,
  confirmed: ConfirmedExchange,
  settle: Settle
): Promise<ExchangeOutcome> {
  const drop = async (value: ExchangeOutcome) => {
    await settle()
    return value
  }
  if ('aborted' in replaced) return drop({ kind: 'stopped', cause: replaced.aborted })
  if ('reason' in replaced) {
    if (STOPPED.includes(replaced.reason)) return drop({ kind: 'stopped', cause: 'file' })
    return CERTAIN.includes(replaced.reason) ? drop({ kind: 'failed', reason: replaced.reason }) : { kind: 'uncertain' }
  }
  // Erst die Datei selbst sagt, ob der Text angekommen ist; sonst bleibt der Versuch zum Abgleich stehen.
  const after = await files.readText(confirmed.root, confirmed.entry)
  if (!('text' in after) || after.text !== confirmed.text) return { kind: 'uncertain' }
  const done = await settle(after.version)
  if (!('value' in done)) return { kind: 'uncertain' }
  return { kind: 'written', revision: confirmed.expect.revision, path: confirmed.entry }
}

export async function writeConfirmed(
  store: WorkContextStore,
  files: Files,
  { projectId, id, checkoutId }: Where,
  confirmed: ConfirmedExchange
): Promise<WorkContextAccess<ExchangeOutcome>> {
  const settle: Settle = (written) =>
    store.settleExchange(
      projectId,
      id,
      checkoutId,
      written ? { kind: 'written', version: written } : { kind: 'dropped' }
    )
  const { base, file, text } = confirmed
  // Zuerst den Versuch eines früheren Laufs abgleichen: geschrieben wird er Basis, sonst entfällt er.
  if (base.kind === 'ready' && base.settle) {
    const earlier = await settle(base.settle === 'promote' ? file?.version : undefined)
    if (!('value' in earlier)) return earlier
  }
  const agreed = agreedOfText(text)
  const attempt = {
    ...confirmed.included,
    revision: confirmed.expect.revision,
    digest: textDigest(text),
    ...(agreed && { agreed })
  }
  const begun = await store.beginExchange(projectId, id, checkoutId, {
    ...attempt,
    previous: file?.version ?? 'absent'
  })
  if (!('value' in begun)) return begun
  if (confirmed.folderMissing) {
    const made = await files.makeFolder(confirmed.root, confirmed.folder, { parents: true })
    if (typeof made !== 'string') {
      await settle()
      return { value: { kind: 'failed', reason: made.reason } }
    }
  }
  return { value: await settled(await replace(files, confirmed), files, confirmed, settle) }
}
