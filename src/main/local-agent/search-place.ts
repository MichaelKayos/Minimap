/**
 * Was die suchenden Werkzeuge teilen (`search`, `grep`, `find_files`): wo sie suchen, wie viele Funde sie behalten und
 * unter welchem Pfad sie sie nennen. ripgrep folgt beim Gehen keinem Verweis, darum sucht es am aufgelösten Eintrag.
 */
import { join } from 'node:path'
import type { EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { ToolReason } from '../../shared/local-agent/tools'
import type { TextLineMatch } from '../../shared/text-search'
import { RECIPIENT } from '../ports/data-folder'
import type { EnvironmentFiles } from '../ports/environment-files'
import { said } from './own-tool'
import { entryIn, targetEntry } from './paths'
import { fitting } from './text'
import { resultStep, type ToolContext, type ToolStep } from './registry'

interface SearchPlace {
  /** Der Pfad des Modells als Eintrag; leer beim Arbeitsordner. */
  named: EntryPath
  /** Wo er nach dem Auflösen aller Verweise liegt; leer beim Arbeitsordner selbst. */
  scope: string
  /** Ob ein Fund in Minimaps Datenordner liegt (agenten-zugriff/65): Er zählt nicht und wird nicht genannt. */
  closed(entry: string): boolean
  /**
   * Ob ein Fund Zugangsdaten enthält (agenten-zugriff/73): Seine Zeilen zeigt keine Suche, seinen Namen schon. Was erst
   * ein Blick auf die Festplatte sagt, etwa in einem Worktree, prüft `confirmed`.
   */
  isCredential(entry: string): boolean
  /** Von den Funden die, die der Agent auch selbst fände; ohne Datenordner alle. */
  confirmed<T extends { path: string; text?: string }>(finds: T[]): Promise<T[]>
}

/** Der Ort einer Suche; draußen, auch über einen Verweis, `outside` und nie eine Suche dort (G4). */
export async function searchPlace(
  files: EnvironmentFiles,
  context: Pick<ToolContext, 'folder' | 'alias'>,
  path: string
): Promise<SearchPlace | Refused<ToolReason>> {
  const { folder } = context
  const named = entryIn(context, path, true)
  if (typeof named !== 'string') return named
  const isCredential = files.dataFolder?.credentialNames(RECIPIENT, { folder, projects: [folder] }) ?? (() => false)
  const confirmed: SearchPlace['confirmed'] = async (finds) =>
    files.dataFolder ? files.dataFolder.confirmedFinds(files, folder, finds) : finds
  if (!named && !files.dataFolder) return { named, scope: '', closed: () => false, isCredential, confirmed }
  const kind = await files.kind(folder, named)
  if (typeof kind !== 'string') return kind
  if (kind === 'file' && (await files.dataFolder?.credentials(join(folder, named), RECIPIENT, { projects: [folder] })))
    return { reason: 'credential-file' }
  const closed = (await files.dataFolder?.closedUnder(folder, RECIPIENT)) ?? (() => false)
  if (!named) return { named, scope: '', closed, isCredential, confirmed }
  const resolved = await files.resolve(folder, named)
  const scope = resolved.kind === 'entry' ? targetEntry(folder, resolved.target) : undefined
  return scope === undefined ? { reason: 'outside' } : { named, scope, closed, isCredential, confirmed }
}

const within = (scope: string, path: string): boolean => !scope || path === scope || path.startsWith(`${scope}/`)

/** Ein Fund unter `scope` als Pfad unter `named`, dem Pfad des Modells. */
function renamed({ named, scope }: SearchPlace, path: string): string {
  if (scope === named) return path
  const rest = scope ? path.slice(scope.length + 1) : path
  return rest ? `${named}/${rest}` : named
}

/** Führt eine Suche aus, behält ihre ersten `most` Funde unter dem Ort und bricht beim nächsten ab (`stopped`: nach so vielen). */
export async function collect<T extends { path: string; text?: string }, E>(
  { place, signal, most }: { place: SearchPlace; signal: AbortSignal | undefined; most: number },
  run: (signal: AbortSignal, found: (items: readonly T[]) => void) => Promise<E>
): Promise<{ end: E; kept: T[]; stopped: number | false }> {
  const stop = new AbortController()
  const abort = (): void => stop.abort()
  signal?.addEventListener('abort', abort, { once: true })
  const kept: T[] = []
  let more = false
  try {
    const end = await run(stop.signal, (items) => {
      for (const item of items) {
        if (!within(place.scope, item.path) || place.closed(item.path)) continue
        // Mit einem Text ist der Fund eine Zeile der Datei, sonst nur ihr Name.
        if (item.text !== undefined && [item.path, renamed(place, item.path)].some(place.isCredential)) continue
        if (kept.length < most) kept.push({ ...item, path: renamed(place, item.path) })
        else more = true
      }
      if (more) stop.abort()
    })
    const shown = await place.confirmed(kept)
    return { end, kept: shown, stopped: more && shown.length }
  } finally {
    signal?.removeEventListener('abort', abort)
  }
}

export const matchLine = (match: TextLineMatch): string => `${match.path}:${match.line}: ${match.text.trim()}`

/** Die Funde als Text; `stopped`: nach so vielen hielt die Suche an. */
export function foundStep(context: ToolContext, lines: readonly string[], stopped: number | false): ToolStep {
  if (!lines.length) return resultStep({ text: said(context, 'ollama.result.no-matches') })
  const shown = fitting(lines, context.maxChars)
  const count = shown.length < lines.length ? shown.length : stopped
  const note = count === false ? [] : [said(context, 'ollama.result.stopped', { count: String(count) })]
  return resultStep({ text: [...shown, ...note].join('\n') })
}
