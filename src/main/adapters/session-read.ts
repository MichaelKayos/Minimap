import { failureOf } from '../../shared/failure'
import type { AgentSessions, SessionResult } from '../ports/agent-provider'
import type { LocatedSession, SessionMetadata } from '../ports/agent-session-data'

export async function fromSession<T>(run: () => Promise<T>): Promise<SessionResult<T>> {
  try {
    return { ok: true, value: await run() }
  } catch (error) {
    return { ok: false, failure: failureOf(error) }
  }
}

export function sessionReadSupport(
  listSessions: () => Promise<LocatedSession[]>,
  probes: AgentSessions['probes'],
  metadata: SessionMetadata
): Pick<AgentSessions, 'listSessions' | 'historyOf' | 'probes' | 'metadata'> {
  return {
    listSessions: () => fromSession(listSessions),
    historyOf: (index, ...args) => fromSession(() => index.historyOf(...args)),
    probes: {
      probeList: () => probes.probeList(),
      probeAttach: () => probes.probeAttach(),
      version: () => probes.version()
    },
    metadata
  }
}
