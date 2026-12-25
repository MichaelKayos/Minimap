/**
 * Die Vorschläge der Agenten für Autopiloten (workflows/78): prüfen, ablegen, auflisten, verwerfen. Ein Vorschlag
 * wirkt nicht: Dieser Dienst schreibt nur seine eigene Ablage, nie in die Bibliothek, die Aktivierungen oder die
 * Freigaben. Einschalten kann allein der Mensch im Dialog, über denselben Weg wie von Hand.
 */
import { holderKey } from '../../../shared/agent-api/caller'
import type { AbsolutePath } from '../../../shared/brands'
import type { StartableAgent } from '../../../shared/contract/workflow-runs'
import { sameFolder, type PathPlatform } from '../../../shared/path-containment'
import type { AutopilotTemplate } from '../../../shared/workflows/autopilot-template'
import { PROPOSAL_SIZE } from '../../../shared/workflows/autopilots/limits'
import type { AutopilotProposal } from '../../../shared/workflows/autopilots/proposal'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import { eventList } from '../../../shared/workflows/event-list'
import type { AutopilotProposals, ProposalInput, ProposalReason, Proposer } from '../../ports/autopilot-proposals'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { WorkflowCipher } from '../../ports/workflow-cipher'
import type { WorkflowProfile } from '../../ports/workflow-profile'
import { createWorkflowLibrary } from '../library'
import { createSecretGuard } from '../policy/secret-guard'
import { sensitive } from '../runs/storage'
import { createActivations } from '../triggers/storage'
import { checkProposal } from './check'
import { autopilotOverview } from './overview'
import { createProposalStorage, type StoredProposal } from './storage'

interface Parts {
  data: WorkflowProfile
  files: EnvironmentFiles
  cipher?: WorkflowCipher | undefined
  platform: PathPlatform
  /** Der Ordner, wie das offene Fenster ihn schreibt: Aktivierungen und Läufe hängen an genau diesem Text. */
  opened: (environment: AbsolutePath) => AbsolutePath
  /** Die Vorlagen der laufenden Erweiterungen in der Sprache der App. */
  templates: () => readonly AutopilotTemplate[]
  agents: (environment: AbsolutePath) => readonly StartableAgent[]
  unattended: (environment: AbsolutePath, definitions: readonly WorkflowDefinition[]) => boolean
  accepts: (event: string) => boolean
  /** Der Bestand der Umgebung ist ein anderer. */
  changed: (environment: AbsolutePath) => void
}

/** Der Dienst mit dem, was nur das Fenster darf: die Liste der Ansicht und Verwerfen. */
export type AutopilotProposalService = ReturnType<typeof createAutopilotProposals>

function visible({ environment: _environment, holder: _holder, ...proposal }: StoredProposal): AutopilotProposal {
  return proposal
}

export function createAutopilotProposals(parts: Parts) {
  const { data, files, platform } = parts
  const storage = createProposalStorage(data, platform)
  const inEnvironment = (environment: AbsolutePath) =>
    storage.read()?.filter((entry) => sameFolder(entry.environment, environment, platform))

  function announced<T extends object>(environment: AbsolutePath, result: T): T {
    if (!('reason' in result)) parts.changed(environment)
    return result
  }

  /** Größe und Geheimnisse, bevor etwas anderes die Eingabe liest. */
  async function contentProblem(environment: AbsolutePath, input: ProposalInput): Promise<ProposalReason | undefined> {
    if (JSON.stringify(input).length > PROPOSAL_SIZE) return 'proposal-too-large'
    const guard = createSecretGuard(data, environment, parts.cipher)
    await guard.ready
    if (!guard.available()) return 'unavailable'
    return sensitive(input, guard.contains) ? 'sensitive' : undefined
  }

  /** Die eingeschalteten Workflows der Umgebung; `undefined`, wenn die Ablage nicht lesbar ist. */
  async function active(environment: AbsolutePath): Promise<WorkflowDefinition[] | undefined> {
    const library = createWorkflowLibrary(files, environment)
    const entries = createActivations(data, environment).read()?.entries
    const all = await library.documents()
    if (!entries || 'reason' in all) return undefined
    const on = new Set(entries.filter(({ status }) => status !== 'paused').map(({ file }) => file))
    return all.documents.filter(({ file }) => on.has(file)).map(({ definition }) => definition)
  }

  async function propose(given: AbsolutePath, { holder, name: proposer }: Proposer, input: ProposalInput) {
    const environment = parts.opened(given)
    const problem = await contentProblem(environment, input)
    if (problem) return { reason: problem }
    const others = await active(environment)
    if (!others) return { reason: 'unavailable' as const }
    const checked = await checkProposal(input, {
      library: createWorkflowLibrary(files, environment),
      templates: parts.templates(),
      agents: parts.agents(environment),
      unattended: (definitions) => parts.unattended(environment, definitions),
      accepts: parts.accepts,
      active: others
    })
    if ('reason' in checked) return checked
    const { parallel = 1, startsPerDay, existing } = input
    const options = { parallel, startsPerDay, existing }
    const draft = { ...checked, ...options, proposer, environment, holder: holderKey(holder) }
    const stored = storage.put(draft, input.proposal)
    return announced(environment, 'reason' in stored ? stored : visible(stored))
  }

  return {
    events: () => eventList(parts.accepts),
    async overview(given, holder) {
      const environment = parts.opened(given)
      const proposals = inEnvironment(environment)
      if (!proposals) return { reason: 'unavailable' }
      const library = createWorkflowLibrary(files, environment)
      return autopilotOverview({ data, library, templates: parts.templates() }, environment, proposals, holder)
    },
    environmentOf: (id) => storage.read()?.find((entry) => entry.id === id)?.environment,
    propose,
    withdraw: (environment, { holder }, id) =>
      announced(environment, storage.withdraw(id, { environment, holder: holderKey(holder) }) ?? { ok: true }),
    /** Die Vorschläge der Umgebung für ihre Fenster, älteste zuerst. */
    list: (environment: AbsolutePath): AutopilotProposal[] => (inEnvironment(environment) ?? []).map(visible),
    discard: (environment: AbsolutePath, target: Pick<AutopilotProposal, 'id' | 'revision'>) =>
      announced(environment, storage.discard(environment, target) ?? { ok: true as const })
  } satisfies AutopilotProposals & Record<string, unknown>
}
