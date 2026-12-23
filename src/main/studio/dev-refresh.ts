/**
 * `dev_refresh` im Prüftab (agent-driven-interactions/63, Werkzeugmatrix in dev-browser.md): Der Agent hat die
 * Quelldateien über seinen normalen, schon berechtigten Weg geändert; der Prüftab lädt die Quelle neu als
 * Kandidatenfassung. Es gibt keine eigene Schreibschnittstelle, und die Nutzeransicht lädt nicht mit: Sie übernimmt
 * die neue Fassung erst, wenn der Nutzer es bestätigt (`studio-dev.adopt`).
 *
 * Vor dem Laden prüft der Schritt den erwarteten Ausgangsstand (`expect`) und liest den Stand der Quelle; nach dem
 * Laden liest er ihn noch einmal. Ist die Quelle nicht lesbar, lädt der Prüftab nicht neu (die letzte gültige
 * Ansicht bleibt nutzbar); scheitert das Laden oder wechselt der Stand dazwischen, bleibt die letzte gültige Fassung
 * die geprüfte. Ein Fehlschlag ist ein Prüfergebnis mit der tatsächlich geprüften Fassung, kein Abweis.
 */
import * as v from 'valibot'
import { childEntry, ROOT_ENTRY } from '../../shared/brands'
import type { TabSource } from '../../shared/browser'
import { REFRESH_LIMITS, type RefreshFailure, type RefreshLimit } from '../../shared/studio/dev-feedback'
import type { StudioRefusal } from '../../shared/studio/studio-refusal'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { DevVersions } from './dev-versions'

/** Der Prüftab, wie der Schritt ihn braucht. */
interface RefreshTab {
  tabId: string
  source: TabSource | undefined
  /** Die Wurzel der Datei, die er zuletzt geladen hat. */
  root: string | undefined
}

export interface RefreshParts {
  /** Der Stand der Quelle: Datei → Stand der Einstiegsdatei, Dev-URL → `null`; nicht lesbar → `undefined`. */
  stamp(tab: RefreshTab): Promise<string | null | undefined>
  /** Lädt den Prüftab neu; `allowed()` direkt davor. */
  reload(tab: RefreshTab, allowed: () => boolean): Promise<boolean>
}

type Step =
  | { ok: true; result: unknown }
  | { reason: StudioRefusal }
  /** Geladen: Die neue Fassung entsteht erst nach der letzten Prüfung der Freigabe. */
  | { next: { stamp: string | null } }

/** Die Wurzel, die der Prüftab zuletzt lud: ein voller Pfad aus der Auflösung der Quelle. */
const rootSchema = v.pipe(v.string(), v.nonEmpty(), v.brand('AbsolutePath'))

/**
 * Der Stand der Quelle des Prüftabs: bei einer Datei der Stand (SHA-256) ihrer Einstiegsdatei unter der Wurzel, die
 * der Prüftab zuletzt lud; bei einer Dev-URL `null` (kein festhaltbarer Stand); nicht lesbar `undefined`.
 */
export async function sourceStamp(
  files: Pick<EnvironmentFiles, 'readText'>,
  tab: RefreshTab
): Promise<string | null | undefined> {
  if (!tab.source) return undefined
  if (tab.source.kind === 'url') return null
  const root = v.safeParse(rootSchema, tab.root)
  const entry = childEntry(ROOT_ENTRY, ...tab.source.path.split('/'))
  if (!root.success || !entry) return undefined
  const read = await files.readText(root.output, entry)
  return 'reason' in read ? undefined : read.version
}

/** Die offenen Grenzen einer geprüften Fassung. */
function limitsOf(source: TabSource | undefined): RefreshLimit[] {
  const [unpinned, entryOnly, noEvidence] = REFRESH_LIMITS
  return [source?.kind === 'file' ? entryOnly : unpinned, noEvidence]
}

/**
 * Ein Fehlschlag als Prüfergebnis: welche Fassung geprüft bleibt und welche Grenzen offen sind. `kept`: Der Prüftab
 * zeigt sie noch; `unsettled`: Das Neuladen begann, der Prüftab zeigt womöglich ein anderes Dokument.
 */
function failed(
  failure: RefreshFailure,
  version: number,
  source: TabSource | undefined,
  check: 'kept' | 'unsettled' = 'kept'
): Step {
  return { ok: true, result: { failed: failure, version, check, limits: limitsOf(source) } }
}

/** Der Schritt bis zum Laden; die neue Fassung zählt `finishRefresh` nach der Prüfung vor der Rückgabe. */
export async function refreshStep(
  parts: RefreshParts,
  versions: Pick<DevVersions, 'checked' | 'unsettle'>,
  key: string,
  tab: RefreshTab,
  expect: number | undefined,
  allowed: () => boolean
): Promise<Step> {
  const current = versions.checked(key)
  if (expect !== undefined && expect !== current.version) return failed('version-changed', current.version, tab.source)
  const before = await parts.stamp(tab)
  if (before === undefined) return failed('invalid-version', current.version, tab.source)
  if (!allowed()) return { reason: 'approval-revoked' }
  const loaded = await parts.reload(tab, allowed)
  const after = loaded ? await parts.stamp(tab) : undefined
  if (loaded && after === before) return { next: { stamp: before } }
  // Das Neuladen begann: Der Prüftab zeigt womöglich weder die alte noch eine festgehaltene Fassung.
  versions.unsettle(key)
  return failed(loaded ? 'version-changed' : 'load-failed', current.version, tab.source, 'unsettled')
}

/** Die neue Fassung zählen und ihr Ergebnis. */
export function finishRefresh(
  versions: Pick<DevVersions, 'checked' | 'advance' | 'shown'>,
  key: string,
  tab: RefreshTab,
  stamp: string | null
): { version: number; result: unknown } {
  const { version: previous, stamp: before } = versions.checked(key)
  const version = versions.advance(key, stamp)
  return {
    version,
    result: {
      version,
      previous,
      shown: versions.shown(key),
      stamp: stamp === null ? null : stamp.slice(0, 12),
      // Nur die Einstiegsdatei hat einen Stand: Gleicher Stand heißt nicht gleiche Seite, die Fassung zählt trotzdem.
      ...(typeof stamp === 'string' && stamp === before ? { sameEntry: true } : {}),
      check: 'loaded',
      limits: limitsOf(tab.source)
    }
  }
}
