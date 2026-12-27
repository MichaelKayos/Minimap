/**
 * Was die suchenden Werkzeuge teilen (`search`, `grep`, `find_files`): wo sie suchen, wie viele Funde sie behalten und
 * unter welchem Pfad sie sie nennen. ripgrep folgt beim Gehen keinem Verweis, darum sucht es am aufgelösten Eintrag.
 */
import type { EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { ToolReason } from '../../shared/local-agent/tools'
import type { TextLineMatch } from '../../shared/text-search'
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
  if (!named) return { named, scope: '' }
  const kind = await files.kind(folder, named)
  if (typeof kind !== 'string') return kind
  const resolved = await files.resolve(folder, named)
  const scope = resolved.kind === 'entry' ? targetEntry(folder, resolved.target) : undefined
  return scope === undefined ? { reason: 'outside' } : { named, scope }
}

const within = (scope: string, path: string): boolean => !scope || path === scope || path.startsWith(`${scope}/`)

/** Ein Fund unter `scope` als Pfad unter `named`, dem Pfad des Modells. */
function renamed({ named, scope }: SearchPlace, path: string): string {
  if (scope === named) return path
  const rest = scope ? path.slice(scope.length + 1) : path
  return rest ? `${named}/${rest}` : named
}

/** Führt eine Suche aus, behält ihre ersten `most` Funde unter dem Ort und bricht beim nächsten ab (`more`). */
export async function collect<T extends { path: string }, E>(
  { place, signal, most }: { place: SearchPlace; signal: AbortSignal | undefined; most: number },
  run: (signal: AbortSignal, found: (items: readonly T[]) => void) => Promise<E>
): Promise<{ end: E; kept: T[]; more: boolean }> {
  const stop = new AbortController()
  const abort = (): void => stop.abort()
  signal?.addEventListener('abort', abort, { once: true })
  const kept: T[] = []
  let more = false
  try {
    const end = await run(stop.signal, (items) => {
      for (const item of items) {
        if (!within(place.scope, item.path)) continue
        if (kept.length < most) kept.push({ ...item, path: renamed(place, item.path) })
        else more = true
      }
      if (more) stop.abort()
    })
    return { end, kept, more }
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
