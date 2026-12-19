import { win32 } from 'node:path'
import * as v from 'valibot'
import { sameFolder, containsPath } from '../../../shared/path-containment'
import type { ProviderAnswer, NativeStart } from '../../../shared/sessions/native-provider'
import type { NativeReply } from '../../ports/native-agent-provider'
import { actionId, nativeRequestId as requestId, subject } from '../../../shared/sessions/native-values'
import type { Message, Rpc } from './rpc'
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
const target = v.object({ actionId, requestId, subject, kind: v.picklist(['command', 'file']) })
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
function fileProposal(cwd: string, changes: v.InferOutput<typeof files>['changes']) {
  const lines: string[] = []
  for (const { path, diff, kind } of changes) {
    const destination = kind?.move_path ?? kind?.movePath
    if (!inside(cwd, path) || (destination && !inside(cwd, destination))) return
    if (kind?.move_path && kind.movePath && kind.move_path !== kind.movePath) return
    lines.push(destination ? path + ' → ' + destination : path, diff)
  }
  return lines.join('\n')
}

export function approvals(input: NativeStart, rpc: Rpc, emit: Emit) {
  const { cwd, profile } = input.config
  const proposed = new Map<string, string>()
  const pending = new Map<string, Binding>()
  const seen = new Set<string>()
  function proposal(item: unknown) {
    const parsed = v.safeParse(files, item)
    if (!parsed.success) return
    const { id, changes } = parsed.output
    const text = fileProposal(cwd, changes)
    if (text) proposed.set(id, text)
    else proposed.delete(id)
  }
  function request({ id, method, params }: Message) {
    if (id === undefined || seen.has(String(id))) return
    seen.add(String(id))
    const isCommand = method === 'item/commandExecution/requestApproval'
    const isFile = method === 'item/fileChange/requestApproval'
    if (!isCommand && !isFile) {
      emit({ kind: 'unknown-message', interactive: true })
      rpc.reject(id)
      return
    }
    const action = params['itemId']
    const description = isCommand ? commandSubject(cwd, params) : proposed.get(String(action))
    const parsed = v.safeParse(target, {
      kind: isCommand ? 'command' : 'file',
      actionId: action,
      requestId: String(id),
      subject: description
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
