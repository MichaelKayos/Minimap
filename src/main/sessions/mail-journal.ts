import { openRequests } from '../../shared/sessions/native-session'
import { randomUUID } from 'node:crypto'
import { mailTurnId as command } from '../../shared/sessions/native-mail'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import type { SessionId } from '../../shared/brands'
import type { MailJob, MailVoice, MailTarget, MailSummary } from '../../shared/sessions/native-mail'
import type { NativeReason } from '../../shared/sessions/native-values'
import type { NativeEntry } from './native-store'

export type Part = MailVoice | MailSummary
export function label(entry: NativeEntry) {
  return entry.title?.trim().slice(0, 100).trim() || entry.conversation.snapshot.sessionId.slice(0, 8)
}
export function voice(target: MailTarget, entry?: NativeEntry): MailVoice {
  const sessionId = target.kind === 'session' ? target.sessionId : undefined
  const name = target.kind === 'new' ? target.name : entry ? label(entry) : target.sessionId.slice(0, 8)
  return { target, messageId: randomUUID(), attempt: 0, sessionId, name, status: 'waiting' }
}
export { command }
export function active(part: Part) {
  return ['running', 'needs-you', 'starting'].includes(part.status)
}
export function outstanding(part: Part) {
  return active(part) || part.status === 'waiting' || part.status === 'paused'
}
export function fail(part: Part, reason: NativeReason) {
  part.reason = reason
  part.status = ['unclear', 'timeout', 'connection-lost', 'invalid-result'].includes(reason) ? 'unclear' : 'failed'
}
export function reconcile(part: Part, entry: NativeEntry) {
  const { snapshot, history } = entry.conversation
  const turn = history.find((t) => t.commandId === command(part))
  if (!turn) return fail(part, 'unclear')
  const events = turn.events
  const end = events.at(-1)
  if (end?.kind === 'completed') {
    const result = events.flatMap((event) => (event.kind === 'text-delta' ? [event.text] : [])).join('')
    part.answer = result.slice(0, 16000)
    part.partial = result.length > 16000
    part.status = 'answered'
  } else if (end?.kind === 'failed') fail(part, end.reason)
  else if (end?.kind === 'interrupted') part.status = 'cancelled'
  else if (snapshot.phase === 'active' && events.some((e) => e.kind === 'started' && e.runId === snapshot.runId))
    part.status = openRequests(snapshot).length ? 'needs-you' : 'running'
  else if (snapshot.phase === 'ended' || turn !== history.at(-1)) fail(part, 'unclear')
}
export function visibleJobs(entries: NativeEntry[], id: SessionId) {
  const result: MailJob[] = []
  const turns = new Set(
    entries.find((e) => e.conversation.snapshot.sessionId === id)?.conversation.history.map((t) => t.commandId)
  )
  for (const entry of entries) {
    for (const job of entry.mail ?? []) {
      if (job.sessionId !== entry.conversation.snapshot.sessionId) continue
      if (job.sessionId === id) {
        result.push(job)
        continue
      }
      // Vor der tatsächlichen Übergabe sieht das Ziel weder Entwurf noch zurückgezogene Nachricht.
      const voices = job.voices.filter((v) => v.sessionId === id && turns.has(command(v)))
      if (voices.length) result.push({ ...job, voices, summaries: [] })
    }
  }
  return result.sort((a, b) => a.created - b.created)
}
export function question(job: MailJob, v: MailVoice) {
  const origin = JSON.stringify({ from: job.name, actor: job.actor, request: job.id })
  const role = v.target.kind === 'new' ? (v.target.instructions ?? v.target.role) : undefined
  return ['Minimap · ' + origin, role, job.text].filter(Boolean).join('\n\n')
}
/** Die Bitte um Zusammenfassung: Wortlaut aus dem Katalog der Prompttexte (`mail.summary`, cli-aufrufe/22). */
export function synthesis(job: MailJob, part: MailSummary, texts: PromptTextOf) {
  const rows = job.voices.map((v) => ({
    name: v.name,
    status: part.included.includes(v.messageId) ? v.status : 'not-included',
    partial: !!v.partial || (v.answer?.length ?? 0) > 3600,
    answer: part.included.includes(v.messageId) ? v.answer?.slice(0, 3600) : undefined
  }))
  return [texts('mail.summary'), JSON.stringify({ question: job.text, replies: rows })].join('\n')
}
