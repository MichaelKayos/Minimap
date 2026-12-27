import { ref } from 'vue'
import type { RecentEnvironment } from '../../../shared/environment'
import type { SandboxChangesReply } from '../../../shared/sandbox/changes'
import { latest } from '../util/latest'

/**
 * Die Änderungen der Sandboxes auf der Startseite (sandbox-projekt/03). Sie kommen nach der Liste, eine nach der
 * anderen: So laufen nie viele `git` zugleich. Bis zur neuen Antwort bleibt die alte stehen; ein neues `load`
 * überholt das vorige.
 */
export function useSandboxChanges(fetch: (path: string) => Promise<SandboxChangesReply>) {
  const changes = ref<Record<string, SandboxChangesReply>>({})
  const next = latest()

  async function load(environments: readonly RecentEnvironment[] = []): Promise<void> {
    const isLatest = next()
    for (const { path, sandbox, missing } of environments) {
      if (!sandbox || missing) continue
      const reply = await fetch(path).catch((): SandboxChangesReply => ({ reason: 'unknown' }))
      if (!isLatest()) return
      changes.value = { ...changes.value, [path]: reply }
    }
  }

  return { changes, load }
}
