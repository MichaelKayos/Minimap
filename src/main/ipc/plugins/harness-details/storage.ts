import { createHash } from 'node:crypto'
import type { AbsolutePath } from '../../../../shared/brands'
import { policyFor, type LogRules } from '../../../../shared/sessions/log-policy'
import type { StorageRequest, StorageReply } from '../../../../shared/harness/storage'
import type { NativeEntry } from '../../../ports/native-history'
import { prune, retentionPlan, type NativeSessions } from '../../../sessions'
import type { Settings } from '../../../settings'
type Services = {
  settings: Pick<Settings, 'get' | 'set'>
  nativeSessions: Pick<NativeSessions, 'runningCount' | 'logBusy' | 'saveLinks'>
}
function preview(entries: NativeEntry[], root: AbsolutePath, rules: LogRules, input: StorageRequest) {
  const policy = input.policy ?? policyFor(rules, root)
  const plan = retentionPlan(entries, policy, input.selected, Date.now())
  const hash = createHash('sha256').update(JSON.stringify([root, rules, input.selected, plan]))
  for (const entry of entries) hash.update(JSON.stringify(entry.verifiedDiffs ?? []))
  return { ...plan, version: hash.digest('hex') }
}
/** Vorschau und Bestätigung prüfen denselben Ordner, dieselben Regeln und den exakten Inhalt.
 * Kein await zwischen Prüfung, Löschvermerk und dem einzigen Schreiber der Sessionhistorie. */
export function manageLogs(
  core: Services,
  entries: NativeEntry[],
  root: AbsolutePath,
  input: StorageRequest
): StorageReply {
  const { nativeSessions, settings } = core
  const rules = settings.get('harnessRules')
  const plan = preview(entries, root, rules, input)
  if (input.confirm === null) return { value: plan }
  if (nativeSessions.runningCount(root) || nativeSessions.logBusy(root)) return { reason: 'busy' }
  if (!input.policy || input.confirm !== plan.version) return { reason: 'stale' }
  const undo = prune(entries, plan.rows)
  if ('reason' in nativeSessions.saveLinks()) {
    undo()
    return { reason: 'storage' }
  }
  const { global, ...local } = input.policy
  const updated = { global, projects: [...rules.projects.filter((item) => item.root !== root), { ...local, root }] }
  settings.set('harnessRules', updated)
  return { value: preview(entries, root, updated, { selected: [], policy: null, confirm: null }) }
}
