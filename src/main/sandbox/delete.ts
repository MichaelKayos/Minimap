/**
 * Eine Sandbox endgültig löschen (ADR 0048). Die Reihenfolge trägt die Sicherheit: prüfen, nach Fremdem sehen, Eigenes
 * beenden und danach noch einmal sehen, die Schlüssel der eigenen Daten berechnen, noch einmal prüfen, umbenennen,
 * löschen, eigene Daten entfernen. Bis zum Umbenennen bleibt alles, wie es ist; danach ist die Sandbox für den Nutzer
 * weg. Ohne Rückfrage zählt es nach dem Umbenennen noch einmal, erst dann kann niemand mehr hineinschreiben, und legt
 * Geändertes zurück. Bevor die erste Datei geht, steht in der Markierung, dass das Löschen feststeht (`settled.ts`):
 * mit Zustimmung schon vor dem Umbenennen, ohne sie erst nach dem letzten Zählen.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { DeletionRefusal, DeletionResult, NotDeleted } from '../../shared/sandbox/deletion'
import { SANDBOX_MARKER_PATH, withNotDeleted } from '../../shared/sandbox/marker'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Logger } from '../ports/logger'
import type { SandboxFolders } from '../ports/sandbox-folders'
import { isUnchanged, type SandboxChangesOf } from './changes'
import type { CheckedSandbox, SandboxGuard } from './guard'
import { isHeld, moveBack, setAside, unmark, type MovedPair } from './move-pair'
import type { SandboxPlace } from './place'
import { createRemainders, discardBoth, type PlanData, type RemainderOptions, type RemainderReport } from './remainders'
import { settle, unsettle } from './settled'
import type { SandboxUse, SandboxWorkers } from './workers'

interface DeletionParts {
  files: Pick<EnvironmentFiles, 'readText' | 'update'>
  folders: SandboxFolders
  place: SandboxPlace
  guard: SandboxGuard
  workers: Pick<SandboxWorkers, 'look'>
  changesOf: SandboxChangesOf
  planData: PlanData
  log: Pick<Logger, 'error'>
  now?: () => number
}

/** Unter welcher Bedingung eine Sandbox geht. Die Schritte sind dieselben. */
interface DeletionPolicy {
  /** Ob der Nutzer zugestimmt hat: Dann steht das Löschen fest, sobald nichts mehr dagegen spricht. */
  agreed: boolean
  /** Macht sie frei oder nennt, was sie hält. `running` ist kein gescheitertes Löschen. */
  hold(checked: CheckedSandbox, signal: AbortSignal): Promise<'foreign-writer' | 'busy' | 'running' | undefined>
  /** Ob sie weiter gehen darf: direkt vor dem Umbenennen und mit `aside` gleich danach. Sonst `changed`. */
  allows(checked: CheckedSandbox, signal: AbortSignal, aside?: MovedPair): Promise<boolean>
  /** Ob die Markierung den Grund nennt. */
  notes(signal: AbortSignal): boolean
}

const refusal = <R extends DeletionRefusal>(reason: R) => ({ reason })

export function createSandboxDeletion({
  files,
  folders,
  place,
  guard,
  workers,
  changesOf,
  planData,
  log,
  now = Date.now
}: DeletionParts) {
  /** Ein zweiter Aufruf für dieselbe Sandbox bekommt das Ergebnis des ersten. */
  const running = new Map<string, { result: Promise<DeletionResult>; policy: DeletionPolicy }>()

  const report = (what: string) => log.error('sandbox.delete', new Error(what))

  const failedWith =
    <T>(fallback: T) =>
    (error: unknown): T => {
      report(String(error))
      return fallback
    }

  const finishRemainders = createRemainders({
    ...{ files, folders, place, guard, workers, changesOf, planData },
    report,
    now
  })

  /** Der Nutzer hat zugestimmt: Eigenes endet, Änderungen gehen mit. */
  const agreed: DeletionPolicy = { agreed: true, hold: guard.freed, allows: async () => true, notes: () => true }

  /** Ohne Rückfrage: nur, wo nichts läuft und sicher nichts geändert ist. Beendet nichts, dort arbeitet der Nutzer. */
  const silent: DeletionPolicy = {
    agreed: false,
    async hold(checked, signal) {
      const { use } = await guard.look(checked, signal)
      if (use === 'free') return undefined
      return use === 'own' ? 'running' : 'foreign-writer'
    },
    async allows({ path, firstCommit }, signal, aside) {
      if (!aside) return isUnchanged(changesOf(path), signal)
      return aside.worktrees !== 'left' && isUnchanged(changesOf(path, { path: aside.path, firstCommit }), signal)
    },
    // Abgebrochen, etwa weil der Nutzer sie gerade öffnet: Das ist kein gescheitertes Löschen.
    notes: (signal) => !signal.aborted
  }

  /**
   * Zurück nach einem Vermerk, der vielleicht doch geschrieben ist. Bleibt sie liegen, darf der nächste Start sie nicht
   * ohne Zählen löschen: Der Vermerk geht, und nur wenn das nicht sicher gelingt, die ganze Markierung.
   */
  async function takeBack(checked: CheckedSandbox, aside: AbsolutePath): Promise<void> {
    if (await moveBack({ folders, report }, checked)) return
    if (!(await unsettle(files, aside))) await unmark({ folders, report }, aside)
  }

  /** Der letzte Schritt nach allen Prüfungen: umbenennen, löschen, eigene Daten entfernen. */
  async function discardNow(
    checked: CheckedSandbox,
    policy: DeletionPolicy,
    forget: () => Promise<boolean>,
    signal: AbortSignal
  ): Promise<DeletionResult> {
    const { path } = checked
    // Scheitert es ab hier, nimmt `refuse` den Vermerk wieder weg; sonst täte es der nächste Versuch.
    const ready = policy.agreed ? await settle(files, path, now()) : await unsettle(files, path)
    if (!ready) return refuse(checked, policy, 'failed', signal)
    const aside = await setAside({ folders, report }, checked, signal)
    if ('reason' in aside) return refuse(checked, policy, isHeld(aside) ? 'busy' : 'failed', signal)
    if (!(await policy.allows(checked, signal, aside))) {
      // Geht es nicht zurück, bleibt die Markierung ohne Vermerk: Der nächste Start zählt und versucht es wieder.
      await moveBack({ folders, report }, checked)
      return refusal('changed')
    }
    if (!policy.agreed && !(await settle(files, aside.path, now()))) {
      await takeBack(checked, aside.path)
      return refuse(checked, policy, 'failed', signal)
    }
    // Ab hier ist die Sandbox weg: Kein Fehler macht daraus noch ein gescheitertes Löschen.
    const discarded =
      aside.worktrees !== 'left' &&
      (await discardBoth({ folders, report }, aside.path, aside.worktrees, signal).catch(failedWith(false)))
    await forget().catch(failedWith(false))
    return { deleted: true, remainder: !discarded }
  }

  const note = (path: AbsolutePath, reason: NotDeleted['reason']) =>
    files.update(path, SANDBOX_MARKER_PATH, (text) => withNotDeleted(text, { reason, at: now() }))

  async function refuse(
    { path }: CheckedSandbox,
    policy: DeletionPolicy,
    reason: NotDeleted['reason'],
    signal: AbortSignal
  ): Promise<DeletionResult> {
    if (policy.notes(signal)) await note(path, reason)
    return refusal(reason)
  }

  async function run(asked: AbsolutePath, policy: DeletionPolicy, signal: AbortSignal): Promise<DeletionResult> {
    const checked = await guard.check(asked)
    if ('reason' in checked) return checked
    return guard.alone(checked.id, () => runAlone(asked, checked, policy, signal))
  }

  async function runAlone(
    asked: AbsolutePath,
    checked: CheckedSandbox,
    policy: DeletionPolicy,
    signal: AbortSignal
  ): Promise<DeletionResult> {
    const held = await policy.hold(checked, signal)
    if (held === 'running') return refusal(held)
    if (held) return refuse(checked, policy, held, signal)
    const forget = await planData([checked.path, checked.worktrees])
    if (signal.aborted) return refuse(checked, policy, 'busy', signal)
    const gone = await guard.recheck(asked, checked)
    if (gone) return gone === 'failed' ? refuse(checked, policy, gone, signal) : refusal(gone)
    // So spät wie möglich: Bis hierher kann noch etwas entstanden sein.
    if (!(await policy.allows(checked, signal))) return refusal('changed')
    return discardNow(checked, policy, forget, signal)
  }

  function removeWith(policy: DeletionPolicy, path: AbsolutePath, signal: AbortSignal): Promise<DeletionResult> {
    const known = running.get(path)
    // Mit Zustimmung gilt das Ergebnis eines stillen Löschens nur, wenn es gelang.
    if (known?.policy === silent && policy === agreed)
      return known.result.then((result) => ('reason' in result ? removeWith(policy, path, signal) : result))
    if (known) return known.result
    const result = run(path, policy, signal)
      .catch(failedWith<DeletionResult>({ reason: 'failed' }))
      .finally(() => running.delete(path))
    running.set(path, { result, policy })
    return result
  }

  return {
    /**
     * Ob dort gerade etwas arbeitet: für „Bleibt“ und gesperrte Knöpfe. Ändert nichts. `not-sandbox` und
     * `outside-root` wie beim Löschen.
     */
    async use(path: AbsolutePath, signal: AbortSignal): Promise<{ use: SandboxUse } | { reason: DeletionRefusal }> {
      const checked = await guard.check(path)
      return 'reason' in checked ? checked : { use: (await guard.look(checked, signal)).use }
    },

    /**
     * Löscht die Sandbox samt `<Sandbox>.worktrees` und Minimaps Daten dazu, endgültig. Nie eine Ausnahme. Wer das
     * aufruft,
     * - hat den Nutzer gefragt, ob Änderungen in der Sandbox oder ihren Worktrees verloren gehen dürfen; sonst gilt
     *   `removeUnchanged`;
     * - hat jedes Fenster der Sandbox geschlossen: Ein offenes hält Wächter und Terminals und ergibt `busy`;
     * - gibt mit `signal` die Frist vor (`AbortSignal.timeout`) und lässt danach noch Zeit für die eigenen Daten; beim
     *   Beenden der App also etwas weniger als die Frist des Schritts.
     *
     * Bei einem Grund liegt alles noch da, und die Markierung nennt ihn (`notDeleted`); eigene Sessions können schon
     * beendet sein. Mit `remainder` räumt `finishRemainders` den Rest weg.
     */
    remove: (path: AbsolutePath, signal: AbortSignal): Promise<DeletionResult> => removeWith(agreed, path, signal),

    /**
     * Wie `remove`, ohne den Nutzer zu fragen: löscht nur, wo nichts läuft und sicher nichts geändert ist, und beendet
     * nichts. Eine Prüfung vorher ersetzt das nicht: Bis zum Umbenennen kann noch etwas entstehen. `running`, `changed`
     * und einen Abbruch nennt die Markierung nicht.
     */
    removeUnchanged: (path: AbsolutePath, signal: AbortSignal): Promise<DeletionResult> =>
      removeWith(silent, path, signal),

    /**
     * Sie bleibt beim Beenden, weil dort Fremdes arbeitet: Der nächste Start zeigt „Nicht gelöscht“ (Entscheidung 25).
     * Löscht nichts, auch nicht, wenn der fremde Schreiber inzwischen fertig ist.
     */
    async noteForeignWriter(path: AbsolutePath): Promise<void> {
      const checked = await guard.check(path)
      if ('reason' in checked) return
      await guard.alone(checked.id, () => note(checked.path, 'foreign-writer')).catch(failedWith(undefined))
    },

    /**
     * Räumt auf, was früheres Löschen übrig ließ (`.loeschen-<Kennung>`), samt Daten. Ein Ordner ohne passende
     * Markierung bleibt. Steht darin nicht, dass das Löschen feststand, zählt es erst; was nicht sicher unverändert
     * ist, kommt an seinen Platz zurück (`restored`). Reste des Anlegens (`.anlegen-<Kennung>`) gehen nur, wenn `staging` für ihre Kennung `true`
     * sagt: Ob eine laufende Instanz den Ordner gerade füllt, ist hier nicht zu sehen, das muss der Aufrufer
     * ausschließen (Sperre je Instanz). Dasselbe gilt für ein Löschen, das in einer anderen Instanz noch läuft.
     */
    finishRemainders: (options: RemainderOptions): Promise<RemainderReport> =>
      finishRemainders(options).catch(failedWith<RemainderReport>({ finished: [], remaining: [], restored: [] }))
  }
}
