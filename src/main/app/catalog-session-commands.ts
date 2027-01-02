/** Der Katalog verwendet die Start- und Beendigungswege des Kerns. Eine Übergabe liest nur den eigenen Ordner. */
import { localOwner } from '../ports/connection'
import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import type { SessionStartInput, SessionStartReason } from '../../shared/agent-api/operations/manage-sessions'
import { absolutePathSchema, type AbsolutePath, type SessionId } from '../../shared/brands'
import { isAccountStop } from '../../shared/cli-calls/types'
import { pathPlatformFor, sameFolder } from '../../shared/path-containment'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import { providerId } from '../../shared/sessions/native-values'
import type { SessionCommands } from '../agent-api'
import type { NativeFolders } from '../ports/native-folders'
import type { ProviderRegistry } from '../providers'
import type { ImplOf } from '../../shared/capabilities'
import { renameSession, type RenameDependencies } from '../rename'
import { resolveFolder } from '../environment'
import {
  sessionControl,
  terminalStarts,
  provisionChatWorktree,
  sessionHandover,
  type SessionService,
  type Sessions,
  nativeStarts,
  type NativeSessions,
  type NewSessionDependencies
} from '../sessions'
import type { Terminals } from '../terminal'
import { reserveAutomaticFolder } from './autopilot-parts'
import { sessionStartRequests } from './session-start-requests'

interface Parts {
  needsApproval(root: AbsolutePath): Promise<boolean>
  stop(id: SessionId): Promise<{ ok: boolean }>
  dependencies: NewSessionDependencies
  native: NativeSessions
  sessions: Pick<Sessions, 'sessionHistory' | 'cwdInEnvironment'>
  book: SessionService
  rename: RenameDependencies
  terminals: Pick<Terminals, 'closeTerminal' | 'isDirectTerminal'>
  providers: Pick<ProviderRegistry, 'resolve'>
  folders: NativeFolders
  pulls(): ImplOf<'pull-request-sessions', 'main'> | undefined
  promptText: PromptTextOf
}
const unavailable = { reason: 'unavailable' } as const
const busy = { reason: 'session-busy' } as const
const missing = { reason: 'no-folder' } as const
const denied = { reason: 'permission-required' } as const
type StartResult = { value: SessionId } | { reason: SessionStartReason }
/** Wie ein gescheiterter Start im Katalog heißt; was fehlt, ist `unavailable`. */
const START_FAILURES: Readonly<Partial<Record<string, { reason: SessionStartReason }>>> = {
  busy,
  'folder-busy': busy,
  'session-busy': busy,
  'missing-folder': missing,
  'permission-required': denied,
  'invalid-input': denied
}
const failure = (reason: string) => (isAccountStop(reason) ? { reason } : (START_FAILURES[reason] ?? unavailable))

export function catalogSessionCommands(parts: Parts): SessionCommands {
  const { native, book, dependencies, sessions } = parts
  const platform = pathPlatformFor(dependencies.platform.id)
  async function promptOf(
    root: AbsolutePath,
    input: SessionStartInput
  ): Promise<{ value: string } | { reason: SessionStartReason }> {
    if (!input.source) return { value: input.prompt }
    const source = book.read.get(input.source)
    const local = source?.place.environment === root ? source : undefined
    const chat = local?.kind === 'native' || (!local && 'value' in native.find(root, input.source))
    if (!local && !chat && !(await sessions.cwdInEnvironment(root, input.source)))
      return { reason: 'not-found' } as const
    const reply = await sessionHandover(
      {
        native: chat ? native : undefined,
        historyOf: sessions.sessionHistory,
        cwdInEnvironment: sessions.cwdInEnvironment,
        promptText: parts.promptText
      },
      root,
      {
        sessionId: local?.backend.catalogueId ?? local?.backend.handles.at(-1) ?? input.source,
        prompt: input.prompt,
        parts: { ask: true, latest: true, files: true }
      }
    )
    if ('value' in reply) return reply
    return { reason: reply.reason === 'too-large' ? 'history-too-large' : 'no-history' } as const
  }
  async function place(root: AbsolutePath, input: SessionStartInput, signal: AbortSignal) {
    if (input.pullRequest) {
      const result = await parts.pulls()?.place({ root, id: input.pullRequest })
      if (!result || 'reason' in result || !result.value.worktree) return
      const path = result.value.worktree
      return dependencies.worktrees.rootsOf(root).find((item) => sameFolder(item, path, platform))
    }
    if (!input.worktree) return resolveFolder(dependencies.files, root, input.directory)
    if (await parts.needsApproval(root)) return { reason: 'setup-approval' } as const
    const result = await provisionChatWorktree(
      dependencies,
      root,
      { kind: 'new', ...input.worktree },
      localOwner(() => !signal.aborted),
      signal,
      (cwd) =>
        !signal.aborted &&
        native.permits(root, { kind: input.kind, instanceId: input.provider }, v.parse(absolutePathSchema, cwd))
    )
    if (result.ok) return result.path
    return {
      reason: result.failure.kind === 'setup-approval' ? ('setup-approval' as const) : ('no-worktree' as const),
      ...(result.worktree && { detail: { worktree: result.worktree } })
    }
  }
  async function optionsFor(
    root: AbsolutePath,
    input: SessionStartInput
  ): Promise<{ value: SessionStartInput } | { reason: SessionStartReason }> {
    if (!input.prompt.trim() && !input.source)
      return input.kind === 'native' ? { reason: 'no-history' as const } : denied
    if (input.kind === 'terminal') return input.model ? denied : { value: input }
    const id = v.parse(providerId, input.provider)
    const provider = native.providerFor(id)
    const offered = await provider?.capabilities()
    if (!provider || !offered || 'reason' in offered) return unavailable
    const options = native.permittedOptions(root, provider.id, offered.value)
    const model = input.model ?? options.models[0]?.id
    if (!model || !options.models.some((item) => item.id === model) || !options.profiles.includes('read-only'))
      return denied
    return { value: { ...input, model } }
  }
  /** Ein sicher nicht übergebener Auftrag kann nach voller Platte als leerer Chat übrig sein. */
  async function cleanPrepared(root: AbsolutePath, request: string) {
    const row = book.read
      .snapshot()
      .records.find(
        (item) =>
          item.place.environment === root && item.origin.firstTurn === 'prepared' && item.origin.request === request
      )
    if (!row) return true
    const found = native.find(root, row.id)
    if ('reason' in found) return native.isDeleted(row.id) && book.commands.remove(row.id)
    if (found.value.snapshot.phase !== 'ended') return false
    return (await nativeStarts.discard(native, found.value)) && book.commands.remove(row.id)
  }
  async function chat(
    root: AbsolutePath,
    cwd: string,
    input: SessionStartInput,
    prompt: string,
    signal: AbortSignal,
    by?: string
  ): Promise<StartResult> {
    const id = v.parse(providerId, input.provider)
    const model = input.model
    if (!model) return denied
    const list = await native.folders(root)
    if ('reason' in list) return failure(list.reason)
    const folder = list.value.find((item) => sameFolder(item.path, cwd, platform))
    if (!folder) return missing
    if (signal.aborted) return unavailable
    if (!prompt.trim()) return { reason: 'no-history' }
    if (input.request && !(await cleanPrepared(root, input.request))) return busy
    if (signal.aborted) return unavailable
    const result = await nativeStarts.begin(
      native,
      { root, folder: folder.key, provider: id, request: input.request },
      (item) =>
        nativeStarts.submit(
          item,
          {
            sessionId: item.snapshot.sessionId,
            commandId: input.request ?? randomUUID(),
            prompt,
            references: [],
            options: { model, profile: 'read-only', effort: null }
          },
          async () => !signal.aborted,
          false,
          () => !signal.aborted,
          undefined,
          undefined,
          by
        )
    )
    if ('reason' in result) return failure(result.reason)
    native.overview.list(root)
    return { value: result.value.snapshot.sessionId }
  }
  async function terminal(
    root: AbsolutePath,
    cwd: string,
    input: SessionStartInput,
    prompt: string,
    signal: AbortSignal
  ): Promise<StartResult> {
    const deps = {
      ...dependencies,
      request: input.request,
      literalPrompt: true,
      canLaunch: async () => !signal.aborted,
      reserveManual: (path: AbsolutePath) => reserveAutomaticFolder(parts.folders, root, path, platform)
    }
    const tree = input.worktree || input.pullRequest
    const reply = await terminalStarts.start(
      deps,
      root,
      { providerId: input.provider, folder: tree ? '' : input.directory, prompt },
      // Kein Fenster wird diesen Hintergrundstart übernehmen.
      localOwner(() => false),
      undefined,
      undefined,
      tree ? { kind: 'existing', path: cwd } : undefined,
      undefined,
      signal
    )
    return reply.ok ? { value: reply.sessionId } : failure(reply.failure.kind)
  }
  type Reply = Awaited<ReturnType<SessionCommands['start']>>
  function previous(root: AbsolutePath, matches: (id?: string) => boolean) {
    const entries = native.relations(root)
    const row = book.read
      .snapshot()
      .records.find(
        (item) =>
          item.origin.firstTurn !== 'prepared' && item.place.environment === root && matches(item.origin.request)
      )
    if (row) {
      const command = row.origin.request
      const chat =
        'value' in entries && entries.value.find(({ conversation }) => conversation.snapshot.sessionId === row.id)
      const rejected = chat && chat.refusals?.find((item) => item.commandId === command)
      return { session: row.id, command, ...(rejected && { failure: failure(rejected.reason) }) }
    }
    if ('reason' in entries) return
    const saved = entries.value.find(({ conversation }) => matches(conversation.history[0]?.commandId))?.conversation
    if (saved) return { session: saved.snapshot.sessionId, command: saved.history[0]?.commandId }
    return
  }
  function validate(root: AbsolutePath, input: SessionStartInput) {
    if ((input.pullRequest && input.worktree) || ((input.pullRequest || input.worktree) && input.directory))
      return missing
    const provider = parts.providers.resolve(input.provider)
    if (!provider) return unavailable
    if (input.kind === 'terminal' && provider.terminal?.strategy === 'direct') return { reason: 'no-window' } as const
    if (input.kind === 'terminal' && !provider.terminal) return unavailable
    const off = native.accountStop(root, v.parse(providerId, input.provider), root)
    if (off) return { reason: off }
    return
  }
  async function registered(
    root: AbsolutePath,
    input: SessionStartInput,
    session: SessionId,
    cwd: string
  ): Promise<Reply> {
    if (input.kind === 'terminal' && !book.read.get(session))
      book.reports.background(session, root, cwd, input.provider)
    const stable = book.read.get(session)?.id ?? session
    book.reports.catalog(stable, root, input.request)
    const linked = input.pullRequest
      ? await parts
          .pulls()
          ?.link({ root, id: input.pullRequest, session })
          .catch(() => undefined)
      : undefined
    return {
      ok: true,
      value: {
        session: stable,
        ...(input.pullRequest && (!linked || 'reason' in linked) && { unlinked: true as const })
      }
    }
  }
  async function editChat(root: AbsolutePath, session: SessionId, name?: string) {
    const found = native.find(root, session)
    if ('reason' in found) return { reason: 'not-found' } as const
    if (name !== undefined) {
      if ('reason' in native.overview.rename(root, session, name)) return unavailable
      book.commands.rename(session, name)
      return { ok: true, value: { session } } as const
    }
    if (!(await sessionControl.stop('interrupt', found.value))) return busy
    native.overview.list(root)
    return { ok: true, value: { session } } as const
  }
  function absentPlace(input: SessionStartInput) {
    return input.pullRequest || input.worktree ? ({ reason: 'no-worktree' } as const) : missing
  }
  async function launch(
    root: AbsolutePath,
    input: SessionStartInput,
    signal: AbortSignal,
    by?: string
  ): Promise<Reply> {
    const refusal = validate(root, input)
    if (refusal) return refusal
    const prompt = await promptOf(root, input)
    if ('reason' in prompt) return prompt
    const options = await optionsFor(root, input)
    if ('reason' in options) return options
    if (signal.aborted) return unavailable
    const cwd = await place(root, input, signal)
    if (cwd && typeof cwd !== 'string') return cwd
    if (!cwd) return absentPlace(input)
    if (signal.aborted) return unavailable
    const result = await (input.kind === 'native' ? chat : terminal)(root, cwd, options.value, prompt.value, signal, by)
    if ('reason' in result) return input.worktree ? { ...result, detail: { worktree: cwd } } : result
    return registered(root, input, result.value, cwd)
  }
  return {
    start: sessionStartRequests(launch, previous),
    async edit(root, row, name) {
      const session = row.id
      if (row.kind === 'native') return editChat(root, session, name)
      const handle = row.backend.catalogueId ?? row.backend.handles.at(-1) ?? session
      if (name !== undefined) {
        if (!(await renameSession(parts.rename, root, handle, name, false)).ok) return busy
        book.commands.rename(session, name)
      } else if (parts.terminals.isDirectTerminal(session)) {
        if (!(await parts.stop(session)).ok) return busy
      } else if (book.read.get(session)?.origin.catalogStart) {
        if (!(await parts.stop(handle)).ok) return busy
      } else return unavailable
      return { ok: true, value: { session } }
    }
  }
}
