import type {
  Interview,
  InterviewActor,
  InterviewKey,
  InterviewNote,
  InterviewReply,
  InterviewState
} from '../../../shared/contract/interviews'
export const actors: InterviewActor[] = ['alex', 'robin', 'sam']
export const fields: InterviewKey[] = [
  'idea',
  'direction',
  'problem',
  'audience',
  'outcome',
  'today',
  'assumptions',
  'questions',
  'flow',
  'extra'
]
export function emptyState(): InterviewState {
  return { defaultActor: 'alex', initiative: { alex: 'active', robin: 'active', sam: 'note' }, interviews: [] }
}
export function begin(actor: InterviewActor): Interview {
  return {
    id: crypto.randomUUID(),
    actor,
    values: {},
    turns: [],
    unsent: '',
    pending: false,
    question: '',
    key: 'idea',
    choices: [],
    notes: [],
    queued: null,
    deep: null,
    suggestion: null
  }
}
export function toggleChoice(current: string, choice: string): string {
  const lines = current.split('\n')
  return lines.includes(choice)
    ? lines.filter((line) => line !== choice).join('\n')
    : [current, choice].filter(Boolean).join('\n')
}
function append(t: Interview, key: InterviewKey, text: string): void {
  t.values[key] = [t.values[key], text].filter(Boolean).join('\n')
}
export function respond(t: Interview, text: string): void {
  if (!t.deep && t.question) t.turns.push({ role: 'actor', text: t.question })
  t.turns.push({ role: 'user', text })
  t.unsent = ''
  if (t.deep) {
    const targets: Partial<Record<InterviewKey, InterviewKey>> = {
      audience: 'outcome',
      problem: 'today',
      direction: 'flow',
      assumptions: 'questions'
    }
    const key = t.deep.kind === 'change' ? (targets[t.deep.key] ?? t.deep.key) : 'direction'
    t.suggestion = { key, text }
    t.deep = null
    return
  }
  t.pendingBase = t.values[t.key] ?? ''
  append(t, t.key, text)
  t.question = ''
  t.choices = []
  t.pending = true
}
export function revisePending(t: Interview, text: string): boolean {
  const last = t.turns.at(-1)
  if (!t.pending || last?.role !== 'user' || !text.trim()) return false
  // Nur die unveränderte automatische Ergänzung mit der Nachricht korrigieren.
  const original = [t.pendingBase, last.text].filter(Boolean).join('\n')
  if (t.values[t.key] === original) t.values[t.key] = [t.pendingBase, text].filter(Boolean).join('\n')
  last.text = text
  return true
}
function deepen(t: Interview, note: InterviewNote): void {
  t.deep = note
  t.turns.push({ role: 'actor', text: note.question })
  t.notes = t.notes.filter((item) => item.question !== note.question)
}
export function discuss(t: Interview, note: InterviewNote): void {
  if (t.queued?.question === note.question) {
    t.queued = null
    return
  }
  if (t.unsent.trim() || t.pending) t.queued = note
  else deepen(t, note)
}
export function mergeNotes(t: Interview, notes: InterviewNote[]) {
  for (const note of notes) if (!t.notes.some((n) => n.text === note.text)) t.notes.push(note)
}
export function receive(t: Interview, reply: InterviewReply, next: Record<InterviewReply['key'], string>): void {
  t.pending = false
  delete t.pendingBase
  if (t.values[reply.key]?.trim()) {
    const topic =
      fields.find((k): k is InterviewReply['key'] => k !== 'idea' && k !== 'title' && !t.values[k]?.trim()) ?? 'extra'
    t.key = topic
    t.question = next[topic]
    t.choices = []
  } else {
    if (reply.text.trim()) t.turns.push({ role: 'actor', text: reply.text })
    t.question = reply.question
    t.choices = reply.choices
    t.key = reply.key
  }
  mergeNotes(t, reply.notes)
  if (t.queued && !t.unsent.trim()) {
    deepen(t, t.queued)
    t.queued = null
  }
}
export function accept(t: Interview): void {
  if (!t.suggestion) return
  append(t, t.suggestion.key, t.suggestion.text)
  t.suggestion = null
}
export function manual(t: Interview, key: InterviewKey, value: string, change: InterviewNote): void {
  const before = t.values[key]
  t.values[key] = value
  if (
    key === 'title' ||
    !before ||
    before.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '') === value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
  )
    return
  t.notes = t.notes.filter((n) => n.kind !== 'change' || n.key !== key)
  t.notes.push(change)
}
