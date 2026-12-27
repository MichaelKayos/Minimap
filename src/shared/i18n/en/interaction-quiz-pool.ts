/** Pool, Zeitgrenze, Widerspruch und Neubewertung im Baustein `quiz` (agent-driven-interactions/32). */
import type { InteractionQuizPoolMessages } from '../de/interaction-quiz-pool'

export const interactionQuizPool: InteractionQuizPoolMessages = {
  objectives: 'Learning goals',
  difficulty: { basic: 'Basics', intermediate: 'Intermediate', advanced: 'Advanced' },
  drawn: (draw: number, groups: number, tasks: number) =>
    groups === tasks ? `${draw} of ${groups} tasks per attempt` : `${draw} of ${groups} task groups per attempt`,
  timeLimit: (minutes: number) => `Time limit ${minutes} min`,
  timeLeft: (minutes: number) => (minutes <= 1 ? 'Less than 1 min left' : `${minutes} min left`),
  timeUp: 'Time is up',
  extend: (minutes: number) => `${minutes} min more time`,
  extended: (count: number) => (count === 1 ? 'Extended once' : `Extended ${count} times`),
  object: 'Object',
  objectAbout: 'Concerning',
  objectTargets: { solution: 'Solution', evidence: 'Evidence' },
  objectText: 'Reason',
  objectSend: 'Send objection',
  objectCancel: 'Cancel',
  objected: (about: string, version: number, delivery: string) =>
    `Objection to ${about} · version ${version} · ${delivery}`,
  regrade: (version: number) => `Regrade against version ${version}`,
  regraded: (version: number, original: string) => `Regraded against version ${version} · before ${original}`,
  before: (status: string) => `before ${status}`,
  regradedTo: (version: number) => `regraded (version ${version})`
}
