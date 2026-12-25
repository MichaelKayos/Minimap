/**
 * Die Abweichungen je Weg (cli-aufrufe/08, ADR 0045): Richtlinienwerte, Zusatzargumente, Zusatzvariablen und die
 * Abbildung der Profile (cli-aufrufe/29) aus `userData/cli-calls.json` (Form und Prüfung in `shared/cli-calls/stored.ts`). Jeder Start fragt `of(weg)` und setzt
 * damit zusammen, die Vorschau ebenso; eine Änderung wirkt auf den nächsten Start, laufende Prozesse bleiben.
 *
 * Lesen, Merken, Melden und Schreiben macht der eine Stand der Datei (`store.ts`, cli-aufrufe/56), den die
 * Programmsuche teilt.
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
  withEntry,
  withPaths,
  withoutProfile,
  withProfileEntry,
  withValue,
  type StoredPaths,
  type ValueChange
} from '../../shared/cli-calls/stored'
import { cliCallPath } from '../../shared/cli-calls/catalog'
import {
  CLAUDE_SAFE_MODE_PATHS,
  safeModeState,
  withSafeMode,
  type SafeModeState
} from '../../shared/cli-calls/safe-mode'
import { usedVariables } from '../../shared/cli-calls/template'
import type {
  CallPath,
  ChosenProfile,
  CliCallReason,
  ExtraVariable,
  PathOverrides,
  ProfileId
} from '../../shared/cli-calls/types'
import type { Refused } from '../../shared/file-problem'
import type { TemplateContext } from '../../shared/template-variables/types'
import { storedPart, type Saved } from '../stored-file'
import type { CliCallStore } from './store'

type PathChange = Parameters<typeof withPaths>[1]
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
  | ValueChange
  | { part: 'extra'; args: readonly string[] }
  | { part: 'env'; variables: readonly (ExtraVariable | KeptVariable)[] }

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

function changed(path: string, current: PathOverrides | undefined, change: ResolvedChange): PathOverrides {
  if (change.part === 'extra') return { ...current, extra: change.args }
  if (change.part === 'env') return { ...current, env: change.variables }
  return withValue(path, current, change)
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
  store,
  legacySafeMode
}: {
  /** Der Stand von `cli-calls.json`, derselbe wie für die Programmsuche. */
  store: CliCallStore
  /** Der alte Schlüssel `claudeSafeMode` (agenten-zugriff/11), bis er umgezogen ist. */
  legacySafeMode?: { get(): boolean; clear(): void }
}) {
  const listeners = new Set<(paths: readonly string[]) => void>()

  const write = (change: PathChange): Saved => store.write((content) => withPaths(content, change))

  /** Zieht `claudeSafeMode` um; bleibt die Datei ungeschrieben, wirkt der alte Wert im Speicher. */
  function migrated(paths: StoredPaths): StoredPaths {
    const untouched = CLAUDE_SAFE_MODE_PATHS.every((id) => paths[id]?.entries?.['safe-mode'] === undefined)
    if (!untouched || !legacySafeMode?.get()) return paths
    const on = (current: StoredPaths) => withSafeMode(current, true)
    if ('saved' in write(on)) legacySafeMode.clear()
    return { ...paths, ...on(paths) }
  }

  const current = storedPart(store, { select: ({ paths }) => paths, migrate: migrated, fallback: {} })
  /** Wie ein Start den Weg sieht: die Abweichungen der Profile mit `profilesFrom` von jenem Weg (Q44). */
  const shown = (path: string): PathOverrides => withProfileSource(path, (id) => current()[id] ?? {})

  function saved(ids: readonly string[], change: PathChange): Saved {
    const result = write(change)
    if ('saved' in result) listeners.forEach((listener) => listener(ids))
    return result
  }

  return {
    /** Die Abweichungen eines Wegs, wie sie beim nächsten Start wirken. */
    of: (path: string): PathOverrides => current()[path] ?? {},
    /** Ob Claude-Chat mit `--safe-mode` startet; dann bekommt ein Turn den Server `minimap` nicht (agenten-zugriff/11). */
    safeMode: (): boolean => current()['claude.chat']?.entries?.['safe-mode'] === 'present',
    /** Der Stand des Schalters über alle seine Wege; `mixed`, wenn er nur auf einem Teil gilt. */
    safeModeState: (): SafeModeState => safeModeState(current()),
    /** Der abgesicherte Modus auf allen seinen Wegen (Q29): ein Schreiben, also alle oder keiner, und eine Meldung. */
    setSafeMode: (on: boolean): Saved => saved(CLAUDE_SAFE_MODE_PATHS, (stored) => withSafeMode(stored, on)),
    /**
     * Die Vorschau eines Wegs mit seinen Abweichungen; mit `profile` der Aufruf dieses Profils (cli-aufrufe/29), mit
     * `template` die Vorlagenvariablen in Zusatzargumenten und Zusatzvariablen gefüllt (cli-aufrufe/35).
     */
    preview: (path: string, profile?: Pick<ChosenProfile, 'id' | 'shell'>, template?: TemplateContext) =>
      previewCall(path, shown(path), profile, template),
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
      return saved([path], (stored) => ({ [path]: changed(path, stored[path], ready) }))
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
