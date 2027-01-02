import { readRoutineReply } from '../../providers'
import { createStateSource } from '../../page/state-source'
import { createRoutines } from '../../device-sessions'
import { RECIPIENT } from '../../ports/data-folder'
import type { RouteDependencies } from './route-dependencies'
import type { setupPolicy } from './setup-policy'
import type { NewSessionRouteDependencies } from './new-session'

export function sessionRouteParts(
  parts: RouteDependencies,
  setupAllowed: ReturnType<typeof setupPolicy>
): NewSessionRouteDependencies {
  return {
    ...parts,
    holdBackground: parts.list?.holdBackground,
    chatAllowed: setupAllowed,
    terminalAllowed: parts.policy?.terminal
  }
}

export function routineParts(parts: RouteDependencies, feed: Parameters<typeof createRoutines>[0]['feed']) {
  return (
    parts.routines &&
    createRoutines({
      readRoutineReply,
      checks: createStateSource<[]>(),
      changes: createStateSource<[]>(),
      ...parts.routines,
      events: parts.events,
      feed,
      open: parts.opener.chosenEnvironments,
      agents: () => parts.capabilities?.get('agent-profiles'),
      accounts: parts.unattendedAccount,
      policy: parts.policy,
      turnsFor: (id, root) => {
        const turns = parts.providers.resolve(id)?.turns
        if (!turns) return
        return {
          turns: parts.policy.turns(turns, id, 'routine', root),
          current: () => parts.providers.resolve(id)?.turns === turns
        }
      },
      devices: parts.devices,
      folders: parts.git.nativeFolders,
      lease: parts.terminals.withBackgroundLease,
      closed: (root) => parts.files.dataFolder?.closed(root, RECIPIENT) ?? Promise.resolve(false)
    })
  )
}
