import { terminal } from '../../shared/contract/terminal'
import { MAX_PROMPT } from '../../shared/contract/values'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { WindowConnection } from '../ports/connection'
import { publish } from '../page/publish'
import { lendWriter, type StartInput } from '../sessions'
import type { StartSessionResult, ResumeSessionResult } from '../../shared/session'
import type { PromptRequest } from '../workflows'
import type { NativeFolders } from '../ports/native-folders'
import { deliverPrompt } from './workflow-prompt'
import { confirmSession, resolveSession, stillSelected, type ConsentParts } from './workflow-session-consent'

interface Parts extends ConsentParts {
  claimWriter?: NativeFolders['claimWriter']
  permitted: (root: string, cwd: string, model: string | undefined) => boolean
  start: (request: PromptRequest, input: StartInput) => Promise<StartSessionResult>
  resume: (request: PromptRequest, id: SessionId) => Promise<ResumeSessionResult>
  scopeOf: (page: WindowConnection) => { alive: boolean }
  project: (page: WindowConnection) => AbsolutePath | undefined
}
const failed = { reason: 'fail' } as const
const uncertain = { reason: 'unknown' } as const

function instruction(request: PromptRequest) {
  const text = request.prompt.replaceAll('\r\n', '\n').trim()
  if (!text || text.length > MAX_PROMPT || /^[!/]/u.test(text)) return undefined
  // Escape, Terminalkürzel und einzelne Wagenrückläufe dürfen nicht aus einem Platzhalter stammen.
  for (const char of text) {
    const code = char.charCodeAt(0)
    if ((code < 32 && char !== '\n' && char !== '\t') || (code >= 127 && code <= 159)) return undefined
  }
  return request.skill ? 'Skill ' + request.skill + '\n' + text : text
}

type Current = () => boolean

/** Die Freigabe und das Fenster müssen beide noch gelten, auch nach der asynchronen Prüfung. */
async function allowed(request: PromptRequest, current: Current) {
  return current() && (await request.stillAllowed()) && current()
}

type Resolved = NonNullable<Awaited<ReturnType<typeof resolveSession>>>

async function sendExisting(parts: Parts, request: PromptRequest, session: Resolved, text: string, current: Current) {
  const { id } = session
  const { page } = request
  const { terminals } = parts
  const original = session.location === 'app' ? terminals.terminalForInput(id) : undefined
  if (session.location === 'app' && !original) return failed
  if (!(await confirmSession(parts, request, session, text))) return failed
  const approved = async () => (await stillSelected(parts, request, session)) && (await allowed(request, current))
  if (!current() || !(await approved())) return failed
  if (!original) {
    const result = await parts.resume({ ...request, stillAllowed: approved }, id)
    if (result.outcome !== 'resumed') return result.outcome === 'elsewhere' ? failed : uncertain
  }
  if (!(await allowed(request, current))) return uncertain
  publish(page, terminal.show, id)
  const delivered = await deliverPrompt(
    {
      current,
      stillAllowed: request.stillAllowed,
      verifyTarget: () => stillSelected(parts, request, session, true),
      connection: () =>
        terminals.terminalOwner(id)?.id === page.id ? (original ?? terminals.terminalForInput(id)) : undefined,
      listed: () => parts.list.listedAfresh(id)
    },
    text
  )
  return delivered ? { sessionId: id } : uncertain
}

async function existing(parts: Parts, request: PromptRequest, prompt: string, alive: Current) {
  if (request.reuse?.level !== 'full' || request.readOnly) return failed
  const session = await resolveSession(parts, request)
  if (!session) return failed
  const { id } = session
  const current = () => alive() && !parts.terminals.isStopping(id)
  if (!(await allowed(request, current)) || !parts.terminals.beginPrompt(id)) return failed
  try {
    const hold = await parts.claimWriter?.(request.environment, request.cwd ?? request.environment, {
      kind: 'workflow',
      label: request.reuse.runId,
      reuse: id
    })
    if (hold && 'reason' in hold) return hold.reason === 'busy' ? { reason: 'checkout-busy' as const } : failed
    const owner = hold && lendWriter(hold.value)
    try {
      return await sendExisting(parts, { ...request, takeWriter: owner?.take }, session, prompt, current)
    } finally {
      owner?.dispose()
    }
  } finally {
    parts.terminals.endPrompt(id)
  }
}

/** Verwendet dieselbe Fensterbindung, Startreservierung und Fortsetzung wie die manuellen Sessions. */
export function createPromptPort(parts: Parts) {
  return {
    async send(request: PromptRequest) {
      const { page, environment, target, signal, model, effort } = request
      const scope = parts.scopeOf(page)
      const alive = () =>
        scope.alive &&
        !signal?.aborted &&
        !page.isClosed() &&
        !page.isLoading() &&
        parts.project(page) === environment &&
        parts.permitted(environment, request.cwd ?? environment, target === 'new' ? model : undefined)
      const prompt = instruction(request)
      if (!prompt || !(await allowed(request, alive))) return failed
      const guarded = { ...request, stillAllowed: () => allowed(request, alive) }
      if (target !== 'new') return existing(parts, guarded, prompt, alive)
      const result = await parts.start(guarded, {
        folder: '',
        model,
        effort,
        prompt,
        permissionMode: request.readOnly ? 'plan' : 'manual'
      })
      if (!result.ok || !(await allowed(request, alive))) return uncertain
      parts.list.schedulePush()
      publish(page, terminal.show, result.sessionId)
      return { sessionId: result.sessionId }
    }
  }
}
