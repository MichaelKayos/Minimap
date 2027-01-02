import { safeParse } from 'valibot'
import { cloudAction, type CloudAction } from '../../../shared/sessions/cloud'

/** Beim Wechsel der Aktion bleiben unsichtbare Felder im Dialog und gehen nie an die CLI. */
export function cloudTarget(
  kind: CloudAction['kind'],
  fields: { environment: string; branch: string; url: string; task: string }
): CloudAction {
  switch (kind) {
    case 'codex-start':
      return { kind, environment: fields.environment.trim(), branch: fields.branch.trim() }
    case 'claude-start':
      return { kind }
    case 'claude-attach':
      return { kind, url: fields.url.trim() }
    case 'codex-status':
    case 'codex-diff':
      return { kind, task: fields.task.trim() }
  }
}

function targetField(key: unknown) {
  if (key === 'branch' || key === 'environment' || key === 'url' || key === 'task') return key
}

/** Bei gesperrtem Start nur auf fehlerhafte Eingaben hinweisen. Leere Pflichtfelder bleiben ohne Fehlermeldung. */
export function cloudProblem(action: CloudAction, prompt: string) {
  const result = safeParse(cloudAction, action)
  if (!result.success) {
    const field = result.issues.find((issue) => issue.path?.[0]?.value)
    return targetField(field?.path?.[0]?.key)
  }
  if (prompt && (action.kind === 'claude-start' || action.kind === 'codex-start')) return action.kind
}
