import { randomUUID } from 'node:crypto'
import { safeParse } from 'valibot'
import type { SessionId } from '../../shared/brands'
import type { PreviewAgent, PreviewRequest, PreviewState } from '../../shared/sessions/native-preview'
import { asObject } from '../../shared/util/as-object'
import { readCheckRef } from '../../shared/studio/check-tab'
import type { WindowConnection } from '../ports/connection'
import type { NetworkNotice } from '../ports/browser-host'
import type { ConnectionScope } from '../page/connection-scope'
import type { previewGuests } from './preview-guests'
import { toolsFor, stepInput, type Step } from './preview-tools'

type Guests = ReturnType<typeof previewGuests>
type Action = PreviewRequest['action']
type Status = NonNullable<PreviewState['step']>
type Result = { step: Status; image?: Uint8Array }
type Binding = {
  page: WindowConnection
  sessionId: SessionId
  scope: ConnectionScope
  allowed: (write: boolean) => boolean
}
type Grant = {
  agent: PreviewAgent
  binding: Binding
  guest: NonNullable<ReturnType<Guests['verify']>>
  refs: Set<string>
  close: () => void
  log: string
  network: NetworkNotice[]
}
const denied = { step: { reason: 'approval-revoked' } } as const
const invalid = { step: { reason: 'invalid' } } as const
const stale = { step: { reason: 'stale-document' } } as const
const maxAge = 15 * 60_000
const maxHistory = 20
function pathOf(url: string) {
  try {
    return new URL(url).pathname.slice(0, 2000)
  } catch {
    return ''
  }
}

function report(step: Status): Pick<PreviewAgent['history'][number], 'state' | 'detail'> {
  if ('reason' in step) return { state: 'failed', detail: step.reason }
  const value = asObject(step.result)
  if (typeof value['failed'] === 'string') return { state: 'failed', detail: value['failed'] }
  const proof = asObject(value['evidence'])
  const finding = asObject(proof['finding'])
  const point = asObject(value['viewport'] ?? proof['viewport'])
  const size = typeof point['width'] === 'number' ? point['width'] + ' × ' + point['height'] : ''
  const detail = [finding['role'], finding['name'] ?? finding['route'], size].filter(Boolean).join(' · ')
  if (typeof value['passed'] === 'boolean') return { state: value['passed'] ? 'passed' : 'failed', detail }
  return { state: 'completed', detail }
}
function validRef(grant: Grant, ref: string, epoch: number) {
  if (!grant.refs.has(ref)) return
  const target = readCheckRef(ref)
  if (target?.documentEpoch === epoch) return target.node
}
function rememberRefs(grant: Grant, result: unknown) {
  grant.refs.clear()
  const { elements } = asObject(result)
  if (Array.isArray(elements))
    for (const item of elements) {
      const { ref } = asObject(item)
      if (typeof ref === 'string') grant.refs.add(ref)
    }
}
function resultFor(grant: Grant, step: Step): unknown {
  if (step.name === 'check_viewport') {
    const { width, height } = step.input
    grant.agent.viewport = { width, height, revision: (grant.agent.viewport?.revision ?? 0) + 1 }
    return { viewport: { width, height } }
  }
  return step.name === 'check_scroll' ? { scrolled: true } : { typed: true }
}

async function action(
  guests: Guests,
  grant: Grant,
  step: Step,
  documentEpoch: number,
  allowed: () => boolean
): Promise<Result> {
  const { tabId } = grant.agent
  const { host, studio } = guests
  const { name, input } = step
  const document = { tabId, documentEpoch }
  if ('ref' in input && !validRef(grant, input.ref, documentEpoch)) return stale
  if (name === 'check_logs') return { step: { ok: true, result: { console: grant.log, network: [...grant.network] } } }
  if (name === 'check_inspect') return inspect(guests, grant, input.ref, documentEpoch)
  if (name === 'check_type' || name === 'check_scroll' || name === 'check_viewport') {
    const data = interaction(step, grant, documentEpoch)
    if (!data || !host.interact) return invalid
    const done = await host.interact(document, data, allowed)
    return { step: done === true ? { ok: true, result: resultFor(grant, step) } : done }
  }
  const answer = await studio.runCheck(tabId, grant.guest.grant.root, name, input, allowed)
  if ('reason' in answer) return { step: answer }
  if (name === 'check_snapshot') rememberRefs(grant, answer.result)
  return checkedResult(answer, guests, grant, documentEpoch)
}
async function inspect(guests: Guests, grant: Grant, ref: string, documentEpoch: number): Promise<Result> {
  const backendNodeId = validRef(grant, ref, documentEpoch)
  if (!backendNodeId) return stale
  const info = await guests.host.describe({ tabId: grant.agent.tabId, documentEpoch, backendNodeId })
  return { step: 'reason' in info ? info : { ok: true, result: info } }
}
function checkedResult(
  answer: Extract<Awaited<ReturnType<Guests['studio']['runCheck']>>, { ok: true }>,
  guests: Guests,
  grant: Grant,
  documentEpoch: number
): Result {
  const { tabId } = grant.agent
  const evidence = answer.evidence
  if (evidence?.finding.kind === 'capture') {
    const image = guests.take(grant.guest.grant, {
      kind: 'capture',
      tabId,
      captureId: evidence.finding.capture,
      epoch: documentEpoch
    })
    if (!image) return stale
    return { step: { ok: true, result: { captured: true, viewport: evidence.viewport, at: evidence.at } }, image }
  }
  if (evidence) return { step: { ok: true, result: { ...asObject(answer.result), evidence } } }
  return { step: { ok: true, result: answer.result } }
}
function interaction(step: Step, grant: Grant, epoch: number) {
  if (step.name === 'check_viewport') return { kind: 'viewport' as const, ...step.input }
  if (step.name === 'check_scroll') return { kind: 'scroll' as const, ...step.input }
  if (step.name === 'check_type') {
    const node = validRef(grant, step.input.ref, epoch)
    if (node) return { kind: 'type' as const, node, text: step.input.text }
  }
}

export function previewAgent(guests: Guests) {
  const active = new Map<SessionId, Grant>()
  function bound(grant: Grant) {
    const { binding, agent, guest } = grant
    return (
      binding.scope.alive &&
      Date.now() < agent.expiresAt &&
      binding.allowed(agent.scope === 'test') &&
      guests.verify(binding.page, agent.tabId) === guest
    )
  }
  function current(id: SessionId) {
    const grant = active.get(id)
    if (!grant) return
    if (bound(grant)) return grant
    grant.close()
  }
  function revoke(binding: Binding) {
    const grant = active.get(binding.sessionId)
    if (grant?.binding.scope === binding.scope) grant.close()
  }
  function authorize(binding: Binding, request: Extract<Action, { kind: 'grant' }>) {
    const { page, sessionId, scope } = binding
    const guest = guests.verify(page, request.tabId)
    if (
      !request.confirmed ||
      !guest ||
      guest.grant.sessionId !== sessionId ||
      !binding.allowed(request.scope === 'test')
    )
      return false
    const tab = guests.studio.checkTab(request.tabId)
    if (!tab || tab.guest.crashed || tab.guest.documentEpoch !== request.epoch) return false
    active.get(sessionId)?.close()
    const agent: PreviewAgent = {
      grantId: randomUUID(),
      tabId: request.tabId,
      scope: request.scope,
      expiresAt: Date.now() + maxAge,
      tools: toolsFor(request.scope),
      history: []
    }
    function close() {
      scope.disown(cleanup)
      clearTimeout(timer)
      if (active.get(sessionId) === grant) active.delete(sessionId)
      network?.dispose()
    }
    const cleanup = { dispose: close }
    const grant: Grant = { agent, binding, guest, refs: new Set(), close, log: '', network: [] }
    const network = guests.host.network?.(request.tabId, (item) => {
      if (current(sessionId) !== grant) return
      grant.network.push(item)
      if (grant.network.length > 32) grant.network.shift()
    })
    const timer = setTimeout(close, maxAge)
    timer.unref?.()
    active.set(sessionId, grant)
    scope.own(cleanup)
    return true
  }
  const events = guests.studio.onHostEvent((event) => {
    const id = 'document' in event ? event.document.tabId : event.tabId
    for (const grant of active.values()) {
      if (grant.agent.tabId !== id) continue
      if (event.kind === 'closed' || event.kind === 'crashed' || event.kind === 'debugger-detached') grant.close()
      if (event.kind === 'document') grant.refs.clear()
    }
  })
  guests.consoleForAgent((id, line) => {
    if (
      /authorization|cookie|secret|password|token|api[_-]?key|bearer|private key|github_pat_|gh[pousr]_|sk[-_]|xox[baprs]-/i.test(
        line
      )
    )
      return
    const text = line.replace(/(https?:\/\/[^\s?#]+)[?#][^\s]*/g, '$1')
    for (const grant of active.values()) if (grant.agent.tabId === id) grant.log = (grant.log + text).slice(-4096)
  })
  async function execute(grant: Grant, step: Step): Promise<Result> {
    const { agent, binding } = grant
    const get = () => guests.studio.checkTab(agent.tabId)
    const tab = get()
    if (!tab || tab.guest.crashed) return stale
    const { documentEpoch } = tab.guest
    const valid = () => current(binding.sessionId) === grant
    const permitted = () => valid() && get()?.guest.documentEpoch === documentEpoch
    agent.running = step.name
    try {
      const reply = await action(guests, grant, step, documentEpoch, permitted).catch(() => invalid)
      if (!valid()) return denied
      const navigation = step.name === 'check_open' || step.name === 'check_click'
      if (!navigation && !permitted()) return stale
      const record = { name: step.name, at: Date.now(), route: pathOf(get()?.guest.url ?? ''), ...report(reply.step) }
      agent.history = [...agent.history, record].slice(-maxHistory)
      return reply
    } finally {
      delete agent.running
    }
  }
  function own(binding: Binding) {
    const grant = current(binding.sessionId)
    if (grant?.binding.scope === binding.scope) return grant
  }
  async function run(binding: Binding, request: Extract<Action, { kind: 'step' }>): Promise<Result> {
    const grant = own(binding)
    if (!grant || grant.agent.grantId !== request.grantId) return denied
    if (grant.agent.running) return { step: { reason: 'busy' } }
    const parsed = safeParse(stepInput, { name: request.name, input: request.input })
    if (!parsed.success) return invalid
    if (!grant.agent.tools.some((tool) => tool.name === parsed.output.name))
      return { step: { reason: 'outside-scope' } }
    return execute(grant, parsed.output)
  }
  function dispose() {
    events.dispose()
    for (const grant of active.values()) grant.close()
  }
  return {
    authorize,
    revoke,
    run,
    dispose,
    state: (binding: Binding) => own(binding)?.agent,
    browserGrant: (id: SessionId) => current(id)?.agent.grantId
  }
}
