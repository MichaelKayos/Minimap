/**
 * Was die Agenten-API von den Autopiloten braucht (workflows/78): lesen und vorschlagen, nie einschalten. Der Dienst
 * steht in `src/main/workflows/proposals/`; die Handler kennen nur diesen Port.
 */
import type * as v from 'valibot'
import type { AccessHolder } from '../../shared/agent-api/caller'
import type {
  AUTOPILOT_REASONS,
  autopilotEvents,
  autopilotList,
  autopilotPropose
} from '../../shared/agent-api/operations/propose-an-autopilot'
import type { AbsolutePath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { AutopilotProposal } from '../../shared/workflows/autopilots/proposal'

export type ProposalReason = keyof typeof AUTOPILOT_REASONS
export type ProposalInput = v.InferOutput<typeof autopilotPropose.input>
type EventList = v.InferOutput<typeof autopilotEvents.output>
export type AutopilotOverview = v.InferOutput<typeof autopilotList.output>

/** Wer vorschlägt, wie das Tor ihn erkannt hat: sein Halter und der Name, unter dem Minimap ihn zeigt. */
export interface Proposer {
  readonly holder: AccessHolder
  readonly name: string
}

export interface AutopilotProposals {
  events(): EventList
  overview(environment: AbsolutePath, holder: AccessHolder): Promise<AutopilotOverview | Refused<'unavailable'>>
  /** Die Umgebung eines Vorschlags, damit das Tor einen aus einer anderen abweist. */
  environmentOf(id: string): AbsolutePath | undefined
  propose(
    environment: AbsolutePath,
    proposer: Proposer,
    input: ProposalInput
  ): Promise<AutopilotProposal | Refused<ProposalReason>>
  withdraw(
    environment: AbsolutePath,
    proposer: Proposer,
    id: string
  ): { readonly ok: true } | Refused<'not-found' | 'not-own' | 'unavailable'>
}
