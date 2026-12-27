import { lstat, realpath } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import * as v from 'valibot'
import { entryInside, type PathPlatform, sameFolder } from '../../../shared/path-containment'
import { catalogueTexts, type PromptTextOf } from '../../../shared/prompts/text-of'
import type { ProviderAnswer, NativeStart } from '../../../shared/sessions/native-provider'
import { actionId, identifier, nativeRequestId, subject } from '../../../shared/sessions/native-values'
import type { NativeEvent } from '../../../shared/sessions/native-session'
import type { NativeReply } from '../../ports/native-agent-provider'

type Card = Extract<NativeEvent, { kind: 'requested' }>['request']
type Update =
  | Omit<Extract<NativeEvent, { kind: 'resolved' }>, 'sessionId' | 'runId' | 'sequence'>
  | { kind: 'requested'; request: Card }
type Writer = (line: string | null) => boolean
const event = v.object({
  type: v.picklist(['control_request', 'control_cancel_request']),
  request_id: identifier,
  request: v.optional(v.unknown())
})
const question = v.object({
  question: subject,
  header: v.optional(subject),
  multiSelect: v.optional(v.boolean()),
  options: v.pipe(
    v.array(v.object({ label: subject, description: v.optional(v.string()) })),
    v.nonEmpty(),
    v.maxLength(50)
  )
})
const questions = v.object({ questions: v.pipe(v.array(question), v.nonEmpty(), v.maxLength(4)) })
const file = v.strictObject({ file_path: subject, content: v.string() })
const edit = v.strictObject({
  file_path: subject,
  old_string: v.string(),
  new_string: v.string(),
  replace_all: v.optional(v.boolean())
})
const command = v.object({
  subtype: v.literal('can_use_tool'),
  tool_use_id: actionId,
  tool_name: identifier,
  input: v.unknown()
})
type Command = v.InferOutput<typeof command>
type Question = v.InferOutput<typeof question>
type Pending = {
  id: string
  card: Card
  input: object
  path?: string
  questions?: Question[]
  answers: Map<string, string>
  checking?: boolean
  decision?: ProviderAnswer['decision']
}

function ask(item: Question, id: string, action: Command['tool_use_id']): Card | undefined {
  const labels = item.options.map((o) => o.label)
  const descriptions = item.options
    .filter((o) => item.multiSelect || o.description)
    .map((o) => (o.description ? o.label + ' — ' + o.description : o.label))
  const text = [item.question, ...descriptions].join('\n')
  if (!v.is(subject, text) || new Set(labels).size !== labels.length) return
  return {
    kind: 'question',
    subject: text,
    requestId: v.parse(nativeRequestId, id),
    actionId: action,
    ...(item.multiSelect ? {} : { choices: labels })
  }
}

const bash = v.strictObject({
  command: subject,
  description: v.optional(v.string()),
  timeout: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(600000))),
  run_in_background: v.optional(v.literal(false)),
  dangerouslyDisableSandbox: v.optional(v.literal(false))
})
function shellRequest(id: string, tool: Command): Pending | undefined {
  const read = v.safeParse(bash, tool.input)
  if (!read.success) return
  const text = read.output.command
  if (!text.trim() || /[\p{Cf}\p{Cc}]/u.test(text.replaceAll('\n', '').replaceAll('\t', ''))) return
  const card: Card = {
    kind: 'command',
    subject: text,
    actionId: tool.tool_use_id,
    requestId: v.parse(nativeRequestId, id)
  }
  return { id, card, input: read.output, answers: new Map() }
}

function proposal(tool: Command) {
  if (tool.tool_name === 'Write') {
    const parsed = v.safeParse(file, tool.input)
    if (parsed.success) return { input: parsed.output, operation: 'write' as const, body: parsed.output.content }
  }
  if (tool.tool_name !== 'Edit') return
  const parsed = v.safeParse(edit, tool.input)
  if (!parsed.success) return
  const input = parsed.output
  const before = input.old_string.split('\n').map((line) => '- ' + line)
  const after = input.new_string.split('\n').map((line) => '+ ' + line)
  const operation = input.replace_all ? ('replaceAll' as const) : ('edit' as const)
  return { input, operation, body: [...before, ...after].join('\n') }
}

function prepare(input: NativeStart, id: string, tool: Command, platform: PathPlatform): Pending | undefined {
  const action = tool.tool_use_id
  const answers = new Map<string, string>()
  if (tool.tool_name === 'AskUserQuestion') {
    const parsed = v.safeParse(questions, tool.input)
    if (!parsed.success) return
    const list = parsed.output.questions
    const card = ask(list[0]!, id, action)
    if (!card || new Set(list.map((item) => item.question)).size !== list.length) return
    return { id, card, input: parsed.output, questions: list, answers }
  }
  if (input.config.profile !== 'approval') return
  if (tool.tool_name === 'Bash' && input.config.shell) return shellRequest(id, tool)
  const change = proposal(tool)
  if (!change) return
  const path = target(input.config.cwd, change.input.file_path, platform)
  if (!v.is(subject, path) || change.body.length > 262144) return
  return {
    id,
    card: {
      kind: 'file',
      subject: path,
      change: { operation: change.operation, preview: change.body },
      actionId: action,
      requestId: v.parse(nativeRequestId, id)
    },
    input: { ...change.input, file_path: path },
    path,
    answers
  }
}

function target(cwd: string, raw: string, platform: PathPlatform) {
  if (/[\p{Cc}\p{Bidi_Control}]/u.test(raw) || raw.split(/[\\/]/).includes('..')) return
  const path = resolve(cwd, raw)
  const relative = entryInside(cwd, path, platform)
  if (!relative || relative.split('/').some((part) => /^(?:\.git|\.claude|\.claude\.json)$/i.test(part))) return
  return path
}

// Unmittelbar vor der einmaligen Zustimmung auch vorhandene Verweise und
// Mehrfachverlinkungen prüfen. Die CLI prüft ihre Ordnergrenze unabhängig davon.
async function safeFile(path: string, platform: PathPlatform) {
  try {
    const parent = dirname(path)
    if (!sameFolder(parent, await realpath(parent), platform)) return false
    const info = await lstat(path).catch((error: NodeJS.ErrnoException) => (error.code === 'ENOENT' ? null : undefined))
    if (info === null) return true
    return !!info && info.isFile() && info.nlink === 1 && sameFolder(path, await realpath(path), platform)
  } catch {
    return false
  }
}

/** `text`: die Prompttexte in der Sprache der App, je Ablehnung gefragt (`claude.result.denied`, cli-aufrufe/42). */
export function decisions(
  input: NativeStart,
  emit: (change: Update) => void,
  stop: () => void,
  platform: PathPlatform,
  text: PromptTextOf = catalogueTexts('en')
) {
  const pending = new Map<string, Pending>()
  const seen = new Set<string>()
  const actions = new Set<string>()
  const denied = new Set<string>()
  let write: Writer | undefined
  let ended = false
  function invalidate() {
    ended = true
    pending.clear()
    stop()
  }
  function reply(id: string, updatedInput?: object) {
    const response = updatedInput
      ? { behavior: 'allow', updatedInput }
      : { behavior: 'deny', message: text('claude.result.denied') }
    const line =
      JSON.stringify({ type: 'control_response', response: { subtype: 'success', request_id: id, response } }) + '\n'
    if (!ended && write?.(line)) return true
    invalidate()
    return false
  }
  function finish(item: Pending, decision: ProviderAnswer['decision'] | 'unknown') {
    const { actionId, requestId } = item.card
    pending.delete(item.id)
    emit({ kind: 'resolved', actionId, requestId, decision })
  }
  function control(data: unknown) {
    const parsed = v.safeParse(event, data)
    if (!parsed.success || ended) return invalidate()
    const { type, request_id: id, request } = parsed.output
    if (type === 'control_cancel_request') {
      const item = pending.get(id)
      if (item) finish(item, 'unknown')
      return
    }
    if (seen.has(id)) return invalidate()
    seen.add(id)
    const tool = v.safeParse(command, request)
    if (tool.success) {
      if (actions.has(tool.output.tool_use_id)) return invalidate()
      actions.add(tool.output.tool_use_id)
    }
    const item = tool.success ? prepare(input, id, tool.output, platform) : undefined
    if (!item) {
      if (tool.success) denied.add(tool.output.tool_use_id)
      reply(id)
      return
    }
    pending.set(id, item)
    emit({ kind: 'requested', request: item.card })
  }
  function settled(action: string) {
    for (const item of pending.values()) if (item.card.actionId === action) finish(item, item.decision ?? 'unknown')
  }
  async function answer(answer: ProviderAnswer): Promise<NativeReply<true>> {
    if (answer.sessionId !== input.sessionId || answer.runId !== input.runId) return { reason: 'wrong-run' }
    const item = Array.from(pending.values()).find((row) => row.card.requestId === answer.requestId)
    if (
      !item ||
      item.checking ||
      item.decision ||
      ended ||
      item.card.actionId !== answer.actionId ||
      item.card.subject !== answer.subject
    )
      return { reason: 'wrong-request' }
    if (answer.decision === 'reply') return respond(item, answer.text)
    if (answer.decision === 'approve' && item.card.kind === 'question') return { reason: 'unsupported' }
    item.checking = true
    const permit =
      answer.decision === 'approve' && (item.path ? await safeFile(item.path, platform) : item.card.kind === 'command')
    if (pending.get(item.id) !== item || ended) return { reason: 'wrong-request' }
    item.decision = answer.decision
    if (!permit) {
      item.decision = 'deny'
      denied.add(item.card.actionId)
    }
    return reply(item.id, permit ? item.input : undefined) ? { value: true } : { reason: 'connection-lost' }
  }
  function respond(item: Pending, text: string): NativeReply<true> {
    const list = item.questions
    const current = list?.[item.answers.size]
    if (!list || !current || !text.trim() || !v.is(subject, text)) return { reason: 'invalid-input' }
    if (item.card.choices && !item.card.choices.includes(text)) return { reason: 'invalid-input' }
    item.answers.set(current.question, text)
    const next = list[item.answers.size]
    if (next) {
      const card = ask(next, crypto.randomUUID(), item.card.actionId)
      if (!card) {
        invalidate()
        return { reason: 'invalid-input' }
      }
      finish(item, 'reply')
      item.card = card
      pending.set(item.id, item)
      emit({ kind: 'requested', request: card })
      return { value: true }
    }
    item.decision = 'reply'
    return reply(item.id, { ...item.input, answers: Object.fromEntries(item.answers) })
      ? { value: true }
      : { reason: 'connection-lost' }
  }
  function end() {
    ended = true
    write?.(null)
    write = undefined
  }
  return {
    control,
    answer,
    settled,
    end,
    denied: (id: string) => denied.has(id),
    waiting: () => pending.size > 0,
    onInput: (writer: Writer) => {
      write = writer
    }
  }
}
