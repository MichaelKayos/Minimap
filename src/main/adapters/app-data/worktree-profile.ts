import * as v from 'valibot'
import { worktreeOwner } from '../../../shared/contract/git'
import { isPortBase } from '../../../shared/git/worktree-agent'
import { asObject } from '../../../shared/util/as-object'
import { orUndefined } from '../../../shared/util/lenient'
import { APP_FILES, type AppData } from '../../ports/app-data'
import { usableContent } from '../../ports/stored-content'
import type { WorktreeProfile } from '../../ports/worktree-profile'

const remembered = v.object({
  owner: orUndefined(worktreeOwner),
  automaticBranch: orUndefined(v.string()),
  base: orUndefined(v.string()),
  commitsOn: orUndefined(v.string()),
  seen: orUndefined(v.pipe(v.number(), v.minValue(0))),
  portBase: orUndefined(v.pipe(v.number(), v.check(isPortBase))),
  removed: orUndefined(v.literal(true)),
  prepared: orUndefined(v.literal(false))
})

const approval = v.object({ commands: v.array(v.string()) })
export function jsonWorktrees(data: Pick<AppData, 'read' | 'setKey'>): WorktreeProfile {
  function write(file: typeof APP_FILES.worktrees | typeof APP_FILES.worktreeSetup, root: string, value: unknown) {
    return data.setKey(file, root, value).ok
  }
  return {
    load() {
      const read = usableContent(data.read(APP_FILES.worktrees))
      if (read.reason) return undefined
      return Object.fromEntries(
        Object.entries(read.value ?? {}).map(([root, stored]) => {
          const entries = Object.entries(asObject(stored)).flatMap(([path, value]) => {
            const parsed = v.safeParse(remembered, value)
            return parsed.success ? [[path, parsed.output]] : []
          })
          return [root, Object.fromEntries(entries)]
        })
      )
    },
    save: (root, value) => write(APP_FILES.worktrees, root, value),
    commands(root) {
      const read = usableContent(data.read(APP_FILES.worktreeSetup))
      if (read.reason) return 'unavailable'
      const parsed = v.safeParse(approval, read.value?.[root])
      return parsed.success ? parsed.output.commands : undefined
    },
    approve: (root, commands) => write(APP_FILES.worktreeSetup, root, commands && { commands: [...commands] })
  }
}
