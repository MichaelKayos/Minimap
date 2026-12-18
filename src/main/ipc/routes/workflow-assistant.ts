import * as v from 'valibot'
import { profileIdSchema } from '../../../shared/agent-inbox/model'
import { workflowAssistant } from '../../../shared/contract/workflow-assistant'
import { messages } from '../../../shared/i18n/current'
import { relativePath } from '../../../shared/workflow/paths'
import type { AbsolutePath } from '../../../shared/brands'
import { readEditableInboxProfile } from '../../agent-inbox'
import type { AgentProvider } from '../../ports/agent-provider'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { DialogHost } from '../../ports/host-dialog'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Terminals } from '../../terminal'
import type { ScopeOf } from '../../page/window-scope'
import { askWorkflowAssistant } from '../../workflows'
import type { AppRouter } from '../sender'
import { environmentPathIn } from './window'

interface Parts {
  provider: AgentProvider | undefined
  registry: Pick<WindowRegistry, 'environmentOf'>
  files: EnvironmentFiles
  dialog: Pick<DialogHost, 'message'>
  scopeOf: ScopeOf
  lease: Terminals['withBackgroundLease']
}
async function known(files: EnvironmentFiles, root: AbsolutePath, kind: 'agent' | 'skill', name: string) {
  if (kind === 'agent') {
    const id = name.slice('agent:'.length)
    if (!name.startsWith('agent:') || !v.is(profileIdSchema, id)) return false
    const result = await readEditableInboxProfile(files, root, id)
    return 'profile' in result && !!result.profile
  }
  if (!/^[a-zA-Z0-9_-]+$/u.test(name)) return false
  const entry = relativePath('.claude/skills/' + name + '/SKILL.md')
  return !!entry && (await files.kind(root, entry, { follow: false })) === 'file'
}
export function routeWorkflowAssistant(router: AppRouter, parts: Parts) {
  const path = environmentPathIn(parts.registry)
  return router.area(workflowAssistant, {
    async ask(input, page) {
      const scope = parts.scopeOf(page)
      const root = path(page)
      const stop = new AbortController()
      const cancel = scope.own({ dispose: () => stop.abort() })
      const labels = messages().workflows.canvas.assistant
      try {
        return await askWorkflowAssistant(
          {
            provider: parts.provider,
            lease: parts.lease,
            known: (kind, name) => known(parts.files, root, kind, name),
            async allow() {
              const decision = await parts.dialog.message(page, {
                kind: 'question',
                message: labels.approve,
                detail: [labels.disclosure, root, input.instructions].join('\n\n'),
                buttons: [labels.cancel, labels.allow],
                defaultId: 0,
                cancelId: 0
              })
              return decision === 1 && scope.alive && parts.registry.environmentOf(page)?.path === root
            }
          },
          root,
          input,
          stop.signal
        )
      } finally {
        scope.disown(cancel)
      }
    }
  })
}
