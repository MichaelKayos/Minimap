import type { PrAction, PrReason, PullRequest } from '../../shared/pull-requests'
function noteDetails(action: Extract<PrAction, { kind: 'note' }>) {
  return {
    ...(action.base ? { base: action.base } : {}),
    ...(action.excerpt ? { excerpt: action.excerpt } : {}),
    ...(action.verdict ? { verdict: action.verdict } : {})
  }
}
export function localChange(p: PullRequest, action: PrAction): PrReason | undefined {
  if (action.kind === 'link-session') {
    p.sessions = [...new Set([...(p.sessions ?? []), action.session])]
    return
  }
  if (action.kind === 'favorite') {
    p.favorite = !p.favorite
    return
  }
  return reviewNote(p, action)
}
function reviewNote(p: PullRequest, action: PrAction): PrReason | undefined {
  if (action.kind === 'note') {
    if (!action.text.trim()) return 'invalid'
    p.notes.push({
      text: action.text,
      head: action.head,
      resolved: action.resolved ?? false,
      createdAt: Date.now(),
      ...noteDetails(action)
    })
    p.approval = null
    return
  }
  return changeDiscussion(p, action)
}
function changeDiscussion(p: PullRequest, action: PrAction): PrReason | undefined {
  if (action.kind === 'reply') {
    const note = p.notes[action.index]
    if (!note || !action.text.trim()) return 'invalid'
    note.replies = [...(note.replies ?? []), { text: action.text, at: Date.now() }]
    return
  }
  if (action.kind === 'resolve') {
    const note = p.notes[action.index]
    if (!note) return 'missing'
    note.resolved = true
    return
  }
  return 'unsupported'
}
