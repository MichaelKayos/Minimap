import { win32 } from 'node:path'
import * as v from 'valibot'
import { AGENT_API_SERVER } from '../../../shared/agent-api/server-identity'
import { sameFolder, containsPath } from '../../../shared/path-containment'
import type { ProviderAnswer, NativeStart } from '../../../shared/sessions/native-provider'
import type { NativeReply } from '../../ports/native-agent-provider'
import { actionId, nativeRequestId as requestId, subject } from '../../../shared/sessions/native-values'
import type { Message, Rpc } from './rpc'
import { isOwnServer } from './thread-server'
import { changedFiles } from './tool-event'

const command = v.object({
  kind: v.nullish(v.literal('command')),
  command: subject,
  cwd: subject,
  networkApprovalContext: v.nullish(v.never()),
  additionalPermissions: v.nullish(v.never()),
  availableDecisions: v.nullish(v.array(v.unknown()))
})
const files = v.object({
  type: v.literal('fileChange'),
  id: actionId,
  changes: v.pipe(changedFiles, v.nonEmpty())
})
const target = v.object({
  actionId,
  requestId,
  subject,
  kind: v.picklist(['command', 'file']),
  files: v.optional(v.array(subject))
})
/**
 * Die Rückfrage, mit der Codex ein MCP-Werkzeug ohne `readOnlyHint` freigeben lässt (agenten-zugriff/10). `turnId` darf
 * fehlen, darum zählt der Faden.
 */
const elicitation = v.object({
  serverName: v.string(),
  _meta: v.nullish(v.object({ codex_approval_kind: v.nullish(v.string()) }))
})
const ELICITATION = 'mcpServer/elicitation/request'

/** Gehört eine Anfrage zu diesem Lauf? Eine Rückfrage eines MCP-Servers nennt ihn nicht immer, aber ihren Faden. */
export function isAsked({ method, params }: Message, run: { threadId: string; turnId: string }): boolean {
  const named = params['turnId'] ?? undefined
  if (method === ELICITATION && named === undefined) return params['threadId'] === run.threadId
  return named === run.turnId
}

/**
 * Minimaps eigener Server gilt in jedem Profil, wie bei Claude (`session-server-allow`): Ob der Aufruf darf, entscheidet
 * sein Tor mit den Stufen. Der Name allein genügt nicht, auch ein Projekt kann seinen Server so nennen (`isOwnServer`).
 * Jede andere Rückfrage eines MCP-Servers kann hier niemand beantworten: Sie wird abgelehnt, statt den Lauf hängen zu
 * lassen.
 */
async function elicitationAction(rpc: Rpc, params: unknown): Promise<'accept' | 'decline'> {
  const parsed = v.safeParse(elicitation, params)
  if (!parsed.success || parsed.output.serverName !== AGENT_API_SERVER.name) return 'decline'
  if (parsed.output._meta?.codex_approval_kind !== 'mcp_tool_call') return 'decline'
  return (await isOwnServer(rpc)) ? 'accept' : 'decline'
}
type Binding = v.InferOutput<typeof target> & { id: string | number; decision?: 'approve' | 'deny' }
type Emit = (body: object) => void

function commandSubject(cwd: string, params: unknown) {
  const parsed = v.safeParse(command, params)
  if (!parsed.success) return
  const data = parsed.output
  if (!sameFolder(data.cwd, cwd, 'win32')) return
  if (data.availableDecisions && !data.availableDecisions.includes('accept')) return
  return data.command
}

function inside(cwd: string, path: string) {
  const target = win32.resolve(cwd, path)
  return containsPath(cwd, target, 'win32') && !sameFolder(cwd, target, 'win32')
}
/** Ein genannter Pfad relativ zum Arbeitsordner, Zeichen für Zeichen; nichts, wo ein System ihn anders läse. */
function entryOf(cwd: string, path: string): string | undefined {
  if (cwd.startsWith('/') && path.includes('\\')) return
  const relative = [`${cwd}/`, `${cwd}\\`].some((start) => path.startsWith(start)) ? path.slice(cwd.length + 1) : path
  return /^(?:[a-z]:|[\\/])/i.test(relative) ? undefined : relative.replaceAll('\\', '/')
}
function fileProposal(cwd: string, changes: v.InferOutput<typeof files>['changes']) {
  const lines: string[] = []
  const named: (string | undefined)[] = []
  for (const { path, diff, kind } of changes) {
    const destination = kind?.move_path ?? kind?.movePath
    if (!inside(cwd, path) || (destination && !inside(cwd, destination))) return
    if (kind?.move_path && kind.movePath && kind.move_path !== kind.movePath) return
    named.push(entryOf(cwd, path), ...(destination ? [entryOf(cwd, destination)] : []))
    lines.push(destination ? path + ' → ' + destination : path, diff)
  }
  const entries = named.filter((entry) => entry !== undefined)
  return { subject: lines.join('\n'), ...(entries.length === named.length && { files: entries }) }
}

export function approvals(input: NativeStart, rpc: Rpc, emit: Emit) {
  const { cwd, profile } = input.config
  const proposed = new Map<string, { subject: string; files?: string[] }>()
  const pending = new Map<string, Binding>()
  const seen = new Set<string>()
  function proposal(item: unknown) {
    const parsed = v.safeParse(files, item)
    if (!parsed.success) return
    const { id, changes } = parsed.output
    const change = fileProposal(cwd, changes)
    if (change) proposed.set(id, change)
    else proposed.delete(id)
  }
  function request({ id, method, params }: Message) {
    if (id === undefined || seen.has(String(id))) return
    seen.add(String(id))
    if (method === ELICITATION) {
      void elicitationAction(rpc, params).then((action) =>
        // `content` leer, wie gemessen (`research/codex-messung`): Die Freigabe hat kein Formular.
        rpc.send({ id, result: action === 'accept' ? { action, content: {} } : { action } })
      )
      return
    }
    const isCommand = method === 'item/commandExecution/requestApproval'
    const isFile = method === 'item/fileChange/requestApproval'
    if (!isCommand && !isFile) {
      emit({ kind: 'unknown-message', interactive: true })
      rpc.reject(id)
      return
    }
    const action = params['itemId']
    const description = isCommand ? { subject: commandSubject(cwd, params) } : proposed.get(String(action))
    const parsed = v.safeParse(target, {
      kind: isCommand ? 'command' : 'file',
      actionId: action,
      requestId: String(id),
      ...description
    })
    if (profile !== 'approval' || (isCommand && !input.config.shell) || !parsed.success || params['grantRoot']) {
      rpc.send({ id, result: { decision: 'decline' } })
      return
    }
    pending.set(parsed.output.requestId, { ...parsed.output, id })
    emit({ kind: 'requested', request: parsed.output })
  }
  function answer(input: ProviderAnswer): NativeReply<true> {
    const binding = pending.get(input.requestId)
    if (!binding || binding.decision || binding.actionId !== input.actionId || binding.subject !== input.subject)
      return { reason: 'wrong-request' }
    if (input.decision === 'reply') return { reason: 'unsupported' }
    binding.decision = input.decision
    return rpc.send({ id: binding.id, result: { decision: input.decision === 'approve' ? 'accept' : 'decline' } })
      ? { value: true }
      : { reason: 'connection-lost' }
  }
  function resolve(id: unknown) {
    const binding = pending.get(String(id))
    if (!binding || binding.id !== id) return
    pending.delete(binding.requestId)
    emit({
      kind: 'resolved',
      actionId: binding.actionId,
      requestId: binding.requestId,
      decision: binding.decision ?? 'unknown'
    })
  }
  return { request, resolve, answer, proposal, waiting: () => pending.size > 0 }
}
