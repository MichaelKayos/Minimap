import type { WorkflowHttp } from '../ports/workflow-http'
import type { WorktreeFiles } from '../ports/git-files'
import { agentView } from '../ports/data-folder'
import { permitsSessionReuse, promptLevel } from '../../shared/workflows/effects'
import { targets } from '../../shared/provider-settings'
import { folderKey, pathPlatformFor } from '../../shared/path-containment'
import { gitAction } from '../../shared/workflows/git'
import { sharesCheckout, writesCheckout } from '../../shared/workflows/checkout'
import type { RouteDependencies } from '../ipc/routes/all'
import type { SetupShell } from '../ports/setup-shell'
import {
  createWorkflowGit,
  createExternalExecutor,
  createServiceExecutor,
  refused,
  type WorkflowExecutor,
  type WorkflowExecution,
  type WorkflowOutcome,
  type WorkflowAuthority
} from '../workflows'
import { serviceAction } from '../../shared/workflows/service'
import { createWorkflowInteractive } from './workflow-interactive'
import { sessionActivity } from './workflow-session-activity'
import { workflowSessionHalt } from './workflow-session-halt'
import { autopilotSessions } from './autopilot-parts'
import { workflowAccounts } from './workflow-account'
import { workflowAgents, type WorkflowAgents } from './workflow-agents'
import { lendWriter } from '../sessions'

async function localMessage(parts: RouteDependencies, input: WorkflowExecution): Promise<WorkflowOutcome> {
  const action = serviceAction(input.node)
  // Keine Zustellung an Agenten ohne bestätigte logische Inbox und aktuelle Verbindung.
  if (action?.kind !== 'message' || action.target !== 'human:local' || input.signal?.aborted) return { kind: 'reject' }
  // Die Zustellung bietet eine Erweiterung als Fähigkeit (erweiterungen/26); ohne Anbieter, oder wenn er nicht
  // erreichbar ist, wie ohne Inbox.
  const delivery = parts.capabilities?.get('message-delivery')
  if (!delivery) return { kind: 'reject' }
  const sent = await delivery.deliver({ environment: input.environment, text: action.text, target: action.target })
  if ('value' in sent) return { kind: 'complete', outputs: { threadId: sent.value.threadId } }
  return sent.reason === 'uncertain' ? { kind: 'unknown' } : { kind: 'reject' }
}

function localAuthority(parts: RouteDependencies, agents: WorkflowAgents): WorkflowAuthority {
  return ({ definition, effect, environment, node }) => {
    // Offen heißt mit Fenster oder ohne (workflow-board/77).
    const active = parts.opener.openEnvironments().includes(environment)
    const target = effect.right !== 'message' || effect.target === 'human:local'
    // Die Freigabe im Plan ersetzt nicht die Einzelbestätigung im Fenster.
    const reuse = permitsSessionReuse(node, effect)
    const starts = effect.right === 'prompt' && effect.target === 'new'
    const provider = starts ? agents.resolve(environment, definition, node) : undefined
    const connected = effect.right !== 'prompt' || (starts ? !!provider : reuse && agents.list(environment).length > 0)
    return {
      allowed: active && target && effect.right !== 'agent',
      connected,
      ...(provider && { provider }),
      level: effect.right === 'prompt' ? promptLevel(node, effect) : 'full'
    }
  }
}

function gitFor(parts: RouteDependencies, gitFiles: Pick<WorktreeFiles, 'realPath'>) {
  const { worktrees, list, terminals } = parts
  const paths = pathPlatformFor(parts.platform.id)
  return createWorkflowGit({
    // Erst beim Schritt gelesen, wie jede Abhängigkeit der Routen.
    get git() {
      return parts.git.workflow
    },
    data: parts.workflows,
    hash: (text) => parts.files.hash.sha256OfText(text),
    async status(folder) {
      const status = await parts.git.checkout.status(folder)
      return 'value' in status ? status.value : null
    },
    real: (path) => gitFiles.realPath(path),
    adopt: (root, path) => worktrees.adopt(root, path),
    automatic: (root, { path, branch }) =>
      worktrees
        .viewsOf(root)
        .some(
          (tree) =>
            tree.automaticBranch === branch &&
            !tree.lockedByOther &&
            folderKey(tree.path, paths) === folderKey(path, paths)
        ),
    async occupy(root, path, runId) {
      const claim = await parts.nativeSessions.claimWriter(root, path, { kind: 'workflow', label: runId })
      if ('value' in claim) return claim.value
      return { reason: claim.reason === 'busy' ? 'checkout-busy' : 'worktree-missing' }
    },
    async create(root, base, short, signal, pull) {
      const named = pull && { pullRequestBranch: pull.branch, existingBranch: pull.existing }
      const tree = await worktrees.create(root, { kind: 'new', base, short, ...named }, signal)
      return 'path' in tree ? tree : undefined
    },
    async remove(root, folder) {
      const result = await worktrees.removeWorktree(root, folder, {
        sessions: list,
        terminals,
        end: async () => 'failed'
      })
      return result.ok
    },
    discard: (root, tree, commit) => worktrees.discardOfRun(root, tree, commit, { sessions: list, terminals }),
    async furnish(root, path, signal) {
      const place = await worktrees.agentWorktreeOf(root, path)
      const silent = { phase: () => undefined, output: () => undefined }
      await worktrees.prepare(root, path, place, { ...silent, signal })
    }
  })
}

/** Eine native Session belegt ihren Ordner für den ganzen Lauf selbst; doppelt belegt lehnte sie ihn ab. */
function claimsItself({ environment, node, run }: WorkflowExecution, agents: WorkflowAgents) {
  return node.kind === 'prompt' && agents.resolve(environment, run.definition, node)?.kind === 'native'
}

async function reserveStep(input: WorkflowExecution, parts: RouteDependencies, agents: WorkflowAgents) {
  if (writesCheckout(input.run.definition, input.node, input.command.kind)) {
    if (claimsItself(input, agents)) return 'free'
    const claim = await parts.nativeSessions.claimWriter(input.environment, input.cwd ?? input.environment, {
      kind: 'workflow',
      label: input.run.runId,
      attended: sharesCheckout(input.run, input.node) || undefined,
      canShare: () => input.node.kind !== 'prompt' && !input.signal?.aborted
    })
    return 'value' in claim ? claim.value : claim.reason === 'busy' ? 'checkout-busy' : undefined
  }
  if (!input.cwd || input.cwd === input.environment || gitAction(input.node)?.operation === 'cleanup') return 'free'
  return parts.worktrees.reserveWorktreeShell(input.cwd)
}

function guarded(executor: WorkflowExecutor, parts: RouteDependencies, agents: WorkflowAgents): WorkflowExecutor {
  return {
    available: executor.available,
    needsWindow: executor.needsWindow,
    async execute(input) {
      const hold = await reserveStep(input, parts, agents)
      if (hold === 'free') return executor.execute(input)
      if (hold === 'checkout-busy') return { value: { kind: 'reject', blockedBy: hold } }
      if (!hold) return { value: refused(input) }
      const owner = lendWriter(hold)
      try {
        if (input.signal?.aborted) return { value: { kind: 'reject' } }
        if (input.stillAllowed && !(await input.stillAllowed())) return { value: refused(input) }
        return await executor.execute(input.node.kind === 'prompt' ? { ...input, takeWriter: owner.take } : input)
      } finally {
        owner.dispose()
      }
    }
  }
}

export function withWorkflowActors(
  parts: RouteDependencies,
  shell: SetupShell,
  gitFiles: Pick<WorktreeFiles, 'realPath'>,
  http?: WorkflowHttp
): RouteDependencies {
  const git = gitFor(parts, gitFiles)
  const { platform, cli, data, files, sessionIdOf, terminals, worktrees, list, scopes, registry } = parts
  const agents = workflowAgents(parts)
  const terminalAllowed: RouteDependencies['policy']['terminal'] = (
    root,
    cwd,
    model,
    id = targets.background.instanceId
  ) => parts.policy.allows(root, { instanceId: id, kind: 'terminal', autonomous: true, model }, cwd)
  const resume = { ...parts.sessions.resume, terminalAllowed, holdBackground: list?.holdBackground }
  const interactive = createWorkflowInteractive({
    agents,
    autoHidden: async (folder) => {
      try {
        return await data.autoModeHidden(folder, await platform.shellVariables(data.settingsVariables))
      } catch {
        return true
      }
    },
    allows: parts.policy.allows,
    accounts: parts.unattendedAccount,
    native: parts.nativeSessions,
    claimWriter: (...args) => parts.nativeSessions.claimWriter(...args),
    start: {
      platform,
      cli,
      data,
      files,
      sessionIdOf,
      terminals,
      worktrees,
      terminalAllowed,
      directTerminalFor: parts.directTerminalFor,
      holdBackground: list?.holdBackground,
      gitCli: parts.gitCli,
      callOverrides: parts.callOverrides
    },
    resume,
    dialog: parts.system.dialog,
    list,
    terminals,
    scopeOf: scopes.scopeOf,
    text: (id) => parts.prompts.filled(id),
    registry,
    // Erst beim Schritt gelesen, wie jede Abhängigkeit der Routen.
    git: { head: (folder) => parts.git.workflow.head(folder) }
  })
  const services = createServiceExecutor({
    // Ziel und Arbeitsordner stehen in der BPMN-Datei, die ein Agent schreiben kann (agenten-zugriff/65).
    files: agentView(files),
    shell,
    message: (input) => localMessage(parts, input),
    workflow: async (input) => (input.callChild ? input.callChild(input) : { kind: 'reject' })
  })
  const haltParts: Parameters<typeof workflowSessionHalt>[0] = {
    stop: parts.sessions.stop,
    resume: { ...resume, terminals },
    terminals,
    sessionsOf: autopilotSessions(list, parts.nativeSessions?.overview).sessionsOf,
    claimWriter: (...args) => parts.nativeSessions.claimWriter(...args),
    accounts: parts.unattendedAccount && workflowAccounts(parts.unattendedAccount, resume.cli),
    text: (id) => parts.prompts.filled(id)
  }
  const actors = [interactive, services, git.executor]
  if (http) actors.push(createExternalExecutor(http, (text) => files.hash.sha256OfText(text)))
  return {
    ...parts,
    workflowActors: {
      executors: actors.map((actor) => guarded(actor, parts, agents)),
      prepareWorkspace: git.prepareWorkspace,
      releaseWorkspaces: git.releaseWorkspaces,
      authority: localAuthority(parts, agents),
      agents: agents.offered,
      checking: parts.claudeReady.checking,
      unattended: agents.unattended,
      haltSessions: workflowSessionHalt(haltParts),
      haltTickets: workflowSessionHalt(haltParts, 'autopilot'),
      sessionActivity: sessionActivity(list, parts.nativeSessions?.overview)
    }
  }
}
