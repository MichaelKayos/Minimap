/**
 * Die Ausführer der Wirkungen von `nextAccess` (aus `terminals.ts` gelöst):
 * die des Lebenszyklus, die Schritte eines Anhängens und das Fortsetzen. Die
 * übrigen liest, wer das Ereignis schickte.
 */
import type { SessionId } from '../../shared/brands'
import type { AccessEffect } from '../../shared/sessions/session-access'
import type { AttemptRun } from './attach-attempt'
import { lifecyclePerformers, type Performers, type Runtime } from './terminal-runtime'

export function accessPerformers(
  runtimes: Map<number, Runtime>,
  attempts: ReadonlyMap<number, AttemptRun>,
  resumes: ReadonlyMap<number, { run(): void; cancel(): void }>,
  changed: (exitedId?: SessionId) => void
): Performers<AccessEffect> {
  return {
    ...lifecyclePerformers(runtimes, changed),
    'look-up': (effect) => attempts.get(effect.attempt)?.['look-up'](effect),
    check: (effect) => attempts.get(effect.attempt)?.check(effect),
    ready: (effect) => attempts.get(effect.attempt)?.ready(effect),
    'attach-admitted'() {},
    'attach-rejected'() {},
    denied: (effect) => attempts.get(effect.attempt)?.denied(effect),
    'resume-run': ({ resume }) => resumes.get(resume)?.run(),
    'resume-cancelled': ({ resume }) => resumes.get(resume)?.cancel(),
    'resume-joined'() {},
    'resume-refused'() {},
    'stop-run'() {},
    'stop-joined'() {},
    'stop-refused'() {},
    'prompt-refused'() {},
    'rename-refused'() {}
  }
}
