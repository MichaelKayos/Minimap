/**
 * Die Abweichungen je Weg (cli-aufrufe/08, ADR 0045): Richtlinienwerte, Zusatzargumente, Zusatzvariablen und die
 * Abbildung der Profile (cli-aufrufe/29) aus `userData/cli-calls.json` (Form und Prüfung in `shared/cli-calls/stored.ts`). Jeder Start fragt `of(weg)` und setzt
 * damit zusammen, die Vorschau ebenso; eine Änderung wirkt auf den nächsten Start, laufende Prozesse bleiben.
 *
 * Gelesen wird erst, wenn jemand fragt, und dann einmal, wie die Prompttexte (`prompts/index.ts`). Ist die Datei kaputt
 * oder ein Teil ungültig, gelten dafür die Vorgaben, und das Protokoll sagt es als `cli-calls.invalid`, mit Weg, Teil
 * und Grund, nie mit einem Wert. Die gewählten Programme derselben Datei liest und meldet `programs.ts`.
 *
 * Migration von `claudeSafeMode`: Hat die Datei für `safe-mode` von Chat, Prüfung, Proben und Kontingent nichts und
 * steht der alte Schlüssel auf an, wird er beim ersten Lesen zu `safe-mode: present` dieser Wege (Q29); erst wenn das
 * geschrieben ist, fällt der alte Schlüssel weg. Lässt sich `cli-calls.json` nicht schreiben (neuere Fassung), wirkt
 * der alte Wert weiter.
 */
import { entryProblem, extraProblems, variableProblem } from '../../shared/cli-calls/compose'
import { previewCall, previewCalls } from '../../shared/cli-calls/preview'
import { profileEntryProblem, withProfileSource } from '../../shared/cli-calls/profile-overrides'
import { previewProfiles } from '../../shared/cli-calls/profile-preview'
import {
  pathsOf,
  readCliCallPaths,
  withEntry,
  withPaths,
  withoutProfile,
  withProfileEntry,
  type StoredPaths
} from '../../shared/cli-calls/stored'
import { cliCallPath } from '../../shared/cli-calls/catalog'
import { CLAUDE_SAFE_MODE_PATHS } from '../../shared/cli-calls/safe-mode'
import { usedVariables } from '../../shared/cli-calls/template'
import type {
  CallPath,
  CallValue,
  ChosenProfile,
  CliCallReason,
  ExtraVariable,
  PathOverrides,
  ProfileId
} from '../../shared/cli-calls/types'
import type { Refused } from '../../shared/file-problem'
import type { TemplateContext } from '../../shared/template-variables/types'
import type { StoredFile } from '../ports/call-files'
import type { Logger } from '../ports/logger'

type Saved = { saved: true } | Refused<'unsaved'>
type Checked = Saved | Refused<CliCallReason>

/** Eine geheime Zusatzvariable, deren gespeicherter Wert bleibt (Q22): `keep` ist ihr bisheriger Name. */
interface KeptVariable {
  name: string
  secret: true
  keep: string
}

/**
 * Was sich ändert: ein Richtlinienwert, die Zusatzargumente, die Zusatzvariablen oder ein Wert eines Profils. Das
 * Fenster kennt geheime Werte nicht (Q22); eine Zusatzvariable mit `keep` behält den gespeicherten Wert.
 */
type OverrideChange =
  | { part: 'entry'; entry: string; value: CallValue }
  | { part: 'extra'; args: readonly string[] }
  | { part: 'env'; variables: readonly (ExtraVariable | KeptVariable)[] }
  | { part: 'profile'; profile: ProfileId; entry: string; value: CallValue; shell?: boolean | undefined }

/** Die Änderung mit den Zusatzvariablen fertig: Eine geheime mit `keep` nimmt ihren gespeicherten Wert, ein unbekannter ist `undefined`. */
type ResolvedChange = Exclude<OverrideChange, { part: 'env' }> | { part: 'env'; variables: readonly ExtraVariable[] }

function resolved(change: OverrideChange, current: PathOverrides | undefined): ResolvedChange | undefined {
  if (change.part !== 'env') return change
  const variables: ExtraVariable[] = []
  for (const variable of change.variables) {
    if (!('keep' in variable)) {
      variables.push(variable)
      continue
    }
    const kept = current?.env?.find((stored) => stored.secret && stored.name === variable.keep)
    if (!kept) return undefined
    variables.push({ name: variable.name, value: kept.value, secret: true })
  }
  return { part: 'env', variables }
}

/**
 * Was zurückgesetzt wird: ein Wert, die Zusatzargumente, die Zusatzvariablen, ein Wert eines Profils, ein Profil, alle
 * Profile, ein Weg oder alle eines Anbieters.
 */
type OverrideReset =
  | { scope: 'entry'; path: string; entry: string }
  | { scope: 'profile-entry'; path: string; profile: ProfileId; entry: string; shell?: boolean | undefined }
  | { scope: 'profile'; path: string; profile: ProfileId }
  | { scope: 'extra' | 'env' | 'profiles' | 'path'; path: string }
  | { scope: 'provider'; provider: CallPath['provider'] }

const unsaved = { reason: 'unsaved' } as const
const unsupported = { reason: 'path-unsupported' } as const

/** Der Grund gegen eine Änderung, wie ihn auch das Lesen gäbe; ein unbekannter Eintrag ist ein ungültiger Wert. */
function changeProblem(path: string, change: ResolvedChange): CliCallReason | undefined {
  if (change.part === 'entry' || change.part === 'profile') {
    const problem =
      change.part === 'entry'
        ? entryProblem(path, change.entry, change.value)
        : profileEntryProblem(path, change.profile, change.entry, change.value, change.shell)
    return problem === 'unknown' ? 'value-invalid' : problem
  }
  if (change.part === 'extra') return extraProblems(path, change.args).find((reason) => reason !== undefined)
  return change.variables.map(variableProblem).find((reason) => reason !== undefined)
}

function changed(current: PathOverrides | undefined, change: ResolvedChange): PathOverrides {
  if (change.part === 'entry') return withEntry(current, change.entry, change.value)
  if (change.part === 'extra') return { ...current, extra: change.args }
  if (change.part === 'profile')
    return withProfileEntry(current, change.profile, change.entry, change.value, change.shell)
  return { ...current, env: change.variables }
}

function reset(paths: StoredPaths, target: OverrideReset): Record<string, PathOverrides | undefined> {
  if (target.scope === 'provider') return Object.fromEntries(pathsOf(target.provider).map((id) => [id, undefined]))
  const current = paths[target.path]
  if (target.scope === 'path') return { [target.path]: undefined }
  if (target.scope === 'entry') return { [target.path]: withEntry(current, target.entry, undefined) }
  if (target.scope === 'profile-entry')
    return { [target.path]: withProfileEntry(current, target.profile, target.entry, undefined, target.shell) }
  if (target.scope === 'profile') return { [target.path]: withoutProfile(current, target.profile) }
  return { [target.path]: { ...current, [target.scope]: undefined } }
}

export function createCliCallOverrides({
  file,
  legacySafeMode,
  log
}: {
  /** Die Datei der Aufrufe (`CallFiles.cliCalls`). */
  file: StoredFile
  /** Der alte Schlüssel `claudeSafeMode` (agenten-zugriff/11), bis er umgezogen ist. */
  legacySafeMode?: { get(): boolean; clear(): void }
  log: Pick<Logger, 'info' | 'warn'>
}) {
  let paths: StoredPaths | undefined
  const listeners = new Set<(paths: readonly string[]) => void>()

  function write(change: (paths: StoredPaths) => Record<string, PathOverrides | undefined>): boolean {
    let written = false
    try {
      file.update((content) => {
        written = true
        return withPaths(content, change)
      })
    } catch {
      written = false
    }
    paths = undefined
    if (!written) log.warn('cli-calls.write', { reason: 'unsaved' })
    return written
  }

  /** Zieht `claudeSafeMode` um; bleibt die Datei ungeschrieben, wirkt der alte Wert im Speicher. */
  function migrated(read: StoredPaths): StoredPaths {
    const untouched = CLAUDE_SAFE_MODE_PATHS.every((id) => read[id]?.entries?.['safe-mode'] === undefined)
    if (!untouched || !legacySafeMode?.get()) return read
    const on = (current: StoredPaths) =>
      Object.fromEntries(CLAUDE_SAFE_MODE_PATHS.map((id) => [id, withEntry(current[id], 'safe-mode', 'present')]))
    if (!write(on)) return { ...read, ...on(read) }
    legacySafeMode.clear()
    return load()
  }

  function load(): StoredPaths {
    const stored = file.read()
    if (!stored.ok && stored.reason === 'io') {
      log.warn('cli-calls.read', { reason: stored.reason })
      return {}
    }
    const read = stored.ok ? readCliCallPaths(stored.value) : { paths: {}, invalid: [] }
    for (const invalid of read.invalid) log.info('cli-calls.invalid', { ...invalid })
    paths = read.paths
    try {
      paths = migrated(read.paths)
    } catch {
      paths = read.paths
    }
    return paths
  }

  const current = (): StoredPaths => paths ?? load()
  /** Wie ein Start den Weg sieht: die Abweichungen der Profile mit `profilesFrom` von jenem Weg (Q44). */
  const shown = (path: string): PathOverrides => withProfileSource(path, (id) => current()[id] ?? {})

  function saved(ids: readonly string[], change: Parameters<typeof write>[0]): Saved {
    if (!write(change)) return unsaved
    listeners.forEach((listener) => listener(ids))
    return { saved: true }
  }

  return {
    /** Die Abweichungen eines Wegs, wie sie beim nächsten Start wirken. */
    of: (path: string): PathOverrides => current()[path] ?? {},
    /** Ob Claude-Chat mit `--safe-mode` startet; dann bekommt ein Turn den Server `minimap` nicht (agenten-zugriff/11). */
    safeMode: (): boolean => current()['claude.chat']?.entries?.['safe-mode'] === 'present',
    /**
     * Die Vorschau eines Wegs mit seinen Abweichungen; mit `profile` der Aufruf dieses Profils (cli-aufrufe/29), mit
     * `template` die Vorlagenvariablen in Zusatzargumenten und Zusatzvariablen gefüllt (cli-aufrufe/35).
     */
    preview: (path: string, profile?: Pick<ChosenProfile, 'id' | 'shell'>, template?: TemplateContext) =>
      previewCall(path, shown(path), undefined, profile, template),
    /** Die Abbildung der Profile eines Wegs mit Zustand, Folge einer Lockerung und Warnung. */
    profiles: (path: string) => previewProfiles(path, shown(path)),
    /** Je Aufruf eines Wegs mit festen Aufrufen (Proben, Befehle der Sessions) seine Vorschau (Q19). */
    calls: (path: string, template?: TemplateContext) => previewCalls(path, shown(path), template),
    /** Die Vorlagenvariablen, die die Zusätze eines Wegs nennen (Q23); auch aus geheimen Werten, ohne sie zu zeigen. */
    variables: (path: string): string[] => usedVariables(current()[path] ?? {}),
    /** Ändert einen Teil eines Wegs; eine Änderung, die Minimap nicht zulässt, wird nicht gespeichert. */
    set(path: string, change: OverrideChange): Checked {
      if (!cliCallPath(path)) return unsupported
      const ready = resolved(change, current()[path])
      if (!ready) return { reason: 'value-invalid' }
      const problem = changeProblem(path, ready)
      if (problem) return { reason: problem }
      return saved([path], (stored) => ({ [path]: changed(stored[path], ready) }))
    },
    /** Zurück zur Vorgabe: ein Wert, ein Teil, ein Weg oder alle Wege eines Anbieters. */
    reset(target: OverrideReset): Checked {
      if (target.scope !== 'provider' && !cliCallPath(target.path)) return unsupported
      const ids = target.scope === 'provider' ? pathsOf(target.provider) : [target.path]
      return saved(ids, (stored) => reset(stored, target))
    },
    onChanged(listener: (paths: readonly string[]) => void): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }
}

export type CliCallOverrides = ReturnType<typeof createCliCallOverrides>
