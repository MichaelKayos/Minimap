/** Legt eine Schreibreservierung für ein Fortsetzen an oder gibt eine begrenzte Warteantwort. */
import { waitingOnWriters } from '../terminal/terminal-lifecycle'
import type { SessionId } from '../brands'
import type { AccessEffect, AccessOwnEffect, AccessStep, Of, Resume, SessionAccess } from './session-access-model'

/** Der Eintrag entsteht ohne Warten: So kommt kein zweiter Start dazwischen. */
export function resumeBegin(state: SessionAccess, { resume: id, sessionId, owner }: Of<'resume-begin'>): AccessStep {
  if (sessionId in state.stopping) return resumeRefused(state, sessionId, 'busy')
  const current = state.resuming[sessionId]
  if (current && current.owner !== owner) {
    return resumeRefused(state, sessionId, 'elsewhere')
  }
  // Ein Doppelklick bekommt das Ergebnis des laufenden.
  if (current && current.stage !== 'done')
    return { state, effects: [{ kind: 'resume-joined', resume: current.id, sessionId }] }
  if (sessionId in state.terminals.attached) {
    return resumeRefused(state, sessionId, 'attached')
  }
  // Endet noch ein `attach` der Session, läuft das Fortsetzen erst danach.
  const ending = waitingOnWriters(state.terminals, sessionId)
  if (ending === 'busy') return resumeRefused(state, sessionId, 'busy')
  const resume: Resume = { id, sessionId, owner, stage: ending.length ? 'waiting' : 'running', ending }
  return {
    state: { ...state, resuming: { ...state.resuming, [sessionId]: resume } },
    effects: ending.length ? [] : [{ kind: 'resume-run', resume: id, sessionId }]
  }
}

function resumeRefused(
  state: SessionAccess,
  sessionId: SessionId,
  reason: Extract<AccessEffect, { kind: 'resume-refused' }>['reason']
): AccessStep {
  return { state, effects: [{ kind: 'resume-refused', sessionId, reason }] }
}

export function cancelResume(resume: Resume): AccessOwnEffect {
  return { kind: 'resume-cancelled', resume: resume.id, sessionId: resume.sessionId }
}
