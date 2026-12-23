import type { WorkflowHttp } from '../ports/workflow-http'
import type { WorktreeFiles } from '../ports/git-files'
import { permitsSessionReuse } from '../../shared/workflows/effects'
import { gitAction } from '../../shared/workflows/git'
import { writesCheckout } from '../../shared/workflows/checkout'
import type { RouteDependencies } from '../ipc/routes/all'
import type { SetupShell } from '../ports/setup-shell'
import {
  createWorkflowGit,
  createExternalExecutor,
  createServiceExecutor,
  type WorkflowExecutor,
  type WorkflowExecution,
  type WorkflowOutcome,
  type WorkflowAuthority
} from '../workflows'
import { serviceAction } from '../../shared/workflows/service'
import { createWorkflowInteractive } from './workflow-interactive'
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

function localAuthority(parts: RouteDependencies): WorkflowAuthority {
  return ({ effect, environment, node }) => {
    const active = parts.registry.environmentPages().some((item) => item.environment.path === environment)
    const target = effect.right !== 'message' || effect.target === 'human:local'
    // Die Freigabe im Plan ersetzt nicht die Einzelbestätigung im Fenster.
    const reuse = permitsSessionReuse(node, effect)
    const connected = effect.right !== 'prompt' || ((effect.target === 'new' || reuse) && parts.claudeReady.ready())
    return {
      allowed: active && target && effect.right !== 'agent',
      connected,
      level: effect.right === 'prompt' && !reuse ? 'workspace' : 'full'
    }
  }
}

function gitFor(parts: RouteDependencies, gitFiles: Pick<WorktreeFiles, 'realPath'>) {
  const { worktrees, list, terminals } = parts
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
    async create(root, base, short, signal) {
      const tree = await worktrees.create(root, { kind: 'new', base, short }, signal)
      return 'path' in tree ? tree : undefined
    },
    async remove(root, folder) {
      const result = await worktrees.removeWorktree(root, folder, {
        sessions: list,
        terminals,
        end: async () => 'failed'
      })
      return result.ok
    }
  })
}

async function reserveStep(input: WorkflowExecution, parts: RouteDependencies) {
  if (writesCheckout(input.run.definition, input.node, input.command.kind)) {
    const claim = await parts.nativeSessions.claimWriter(input.environment, input.cwd ?? input.environment, {
      kind: 'workflow',
      label: input.run.runId,
      canShare: () => input.node.kind !== 'prompt' && !input.signal?.aborted
    })
    return 'value' in claim ? claim.value : claim.reason === 'busy' ? 'checkout-busy' : undefined
  }
  if (!input.cwd || input.cwd === input.environment || gitAction(input.node)?.operation === 'cleanup') return 'free'
  return parts.worktrees.reserveWorktreeShell(input.cwd)
}

function guarded(executor: WorkflowExecutor, parts: RouteDependencies): WorkflowExecutor {
  return {
    available: executor.available,
    async execute(input) {
      const hold = await reserveStep(input, parts)
      if (hold === 'free') return executor.execute(input)
      if (hold === 'checkout-busy') return { value: { kind: 'reject', blockedBy: hold } }
      if (!hold) return { value: { kind: 'reject' } }
      const owner = lendWriter(hold)
      try {
        if (input.signal?.aborted) return { value: { kind: 'reject' } }
        if (input.stillAllowed && !(await input.stillAllowed())) return { value: { kind: 'reject' } }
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
  const interactive = createWorkflowInteractive({
    claimWriter: (...args) => parts.nativeSessions.claimWriter(...args),
    start: {
      platform,
      cli,
      data,
      files,
      sessionIdOf,
      terminals,
      worktrees,
      terminalAllowed: parts.policy.automation,
      holdBackground: list?.holdBackground,
      gitCli: parts.gitCli,
      callOverrides: parts.callOverrides
    },
    resume: {
      ...parts.sessions.resume,
      terminalAllowed: parts.policy.automation,
      holdBackground: list?.holdBackground
    },
    dialog: parts.system.dialog,
    list,
    terminals,
    scopeOf: scopes.scopeOf,
    registry
  })
  const services = createServiceExecutor({
    files,
    shell,
    message: (input) => localMessage(parts, input),
    workflow: async (input) => (input.callChild ? input.callChild(input) : { kind: 'reject' })
  })
  const actors = [interactive, services, git.executor]
  if (http) actors.push(createExternalExecutor(http, (text) => files.hash.sha256OfText(text)))
  return {
    ...parts,
    workflowActors: {
      executors: actors.map((actor) => guarded(actor, parts)),
      prepareWorkspace: git.prepareWorkspace,
      authority: localAuthority(parts)
    }
  }
}
