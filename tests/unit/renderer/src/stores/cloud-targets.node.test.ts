import { createPinia, setActivePinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import { useCloudStart } from '@src/renderer/src/composables/use-direct-start'
import { useCloudTargetsStore } from '@src/renderer/src/stores/cloud-targets'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { deferred } from '@tests/support/deferred'

const project = { name: 'Projekt', path: '/repo' }
const other = { ...project, path: '/other' }

function windowStores() {
  setActivePinia(createPinia())
  const environment = useEnvironmentStore()
  environment.environment = project
  return { environment, targets: useCloudTargetsStore() }
}

it('merkt je Anbieter fünf verschiedene Kennungen in der Reihenfolge ihrer letzten Verwendung', () => {
  const { targets } = windowStores()
  for (const id of ['A', 'B', 'C', 'D', 'E', 'F']) {
    targets.remember({ kind: 'codex-status', task: id })
    targets.remember({ kind: 'claude-attach', url: 'session_' + id })
  }
  targets.remember({ kind: 'codex-diff', task: 'C' })
  targets.remember({ kind: 'claude-attach', url: 'https://claude.ai/code/session_D' })
  expect(targets.recent.codex).toEqual(['C', 'F', 'E', 'D', 'B'])
  expect(targets.recent.claude).toEqual(['session_D', 'session_F', 'session_E', 'session_C', 'session_B'])
})

it('trennt gleiche Projektnamen nach Pfad und startet in einem neuen Fenster leer', () => {
  const { targets, environment } = windowStores()
  targets.remember({ kind: 'codex-status', task: 'task_1' })
  environment.environment = other
  expect(targets.recent.codex).toEqual([])
  targets.remember({ kind: 'codex-diff', task: 'task_2' })
  environment.environment = project
  expect(targets.recent.codex).toEqual(['task_1'])
  expect(windowStores().targets.recent.codex).toEqual([])
})

it('übernimmt weder neue Aufträge noch Kennungen ohne Projekt', () => {
  const { targets, environment } = windowStores()
  targets.remember({ kind: 'codex-start', environment: 'env', branch: 'work' })
  targets.remember({ kind: 'claude-start' })
  environment.environment = null
  targets.remember({ kind: 'claude-attach', url: 'cse_1' })
  expect(targets.recent).toEqual({ codex: [], claude: [] })
  environment.environment = project
  expect(targets.recent).toEqual({ codex: [], claude: [] })
})

it('verwirft eine Bestätigung nach einem Projektwechsel', async () => {
  const { targets, environment } = windowStores()
  const pending = deferred<{ value: true }>()
  vi.spyOn(useShellsStore(), 'startAgent').mockReturnValueOnce(pending.promise)
  const result = useCloudStart()({ instanceId: 'codex', prompt: '', cloud: { kind: 'codex-status', task: 'task_1' } })
  environment.environment = other
  pending.resolve({ value: true })
  await result
  expect(targets.recent.codex).toEqual([])
  environment.environment = project
  expect(targets.recent.codex).toEqual([])
})
