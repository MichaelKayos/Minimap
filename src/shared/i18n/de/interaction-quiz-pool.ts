/** Pool, Zeitgrenze, Widerspruch und Neubewertung im Baustein `quiz` (agent-driven-interactions/32). */
import type { QuizDifficulty } from '../../interactions/quick/quiz-pool'
import type { QuizObjectionTarget } from '../../interactions/quiz-objection'

export const interactionQuizPool = {
  objectives: 'Lernziele',
  difficulty: { basic: 'Grundlagen', intermediate: 'Fortgeschritten', advanced: 'Vertiefung' } satisfies Record<
    QuizDifficulty,
    string
  >,
  /** Wie viele Aufgabengruppen ein Versuch aus dem Pool zieht; ist jede Gruppe eine Aufgabe, heißen sie Aufgaben. */
  drawn: (draw: number, groups: number, tasks: number) =>
    groups === tasks ? `${draw} von ${groups} Aufgaben je Versuch` : `${draw} von ${groups} Aufgabengruppen je Versuch`,
  timeLimit: (minutes: number) => `Zeitgrenze ${minutes} Min.`,
  timeLeft: (minutes: number) => (minutes <= 1 ? 'Noch unter 1 Min.' : `Noch ${minutes} Min.`),
  timeUp: 'Zeit abgelaufen',
  extend: (minutes: number) => `${minutes} Min. mehr Zeit`,
  extended: (count: number) => (count === 1 ? '1-mal verlängert' : `${count}-mal verlängert`),
  object: 'Widersprechen',
  objectAbout: 'Gegenstand',
  objectTargets: { solution: 'Lösung', evidence: 'Beleg' } satisfies Record<QuizObjectionTarget, string>,
  objectText: 'Begründung',
  objectSend: 'Widerspruch senden',
  objectCancel: 'Abbrechen',
  objected: (about: string, version: number, delivery: string) =>
    `Widerspruch zu ${about} · Fassung ${version} · ${delivery}`,
  regrade: (version: number) => `Neu bewerten nach Fassung ${version}`,
  regraded: (version: number, original: string) => `Neu bewertet nach Fassung ${version} · vorher ${original}`,
  before: (status: string) => `vorher ${status}`,
  regradedTo: (version: number) => `neu bewertet (Fassung ${version})`
}

export type InteractionQuizPoolMessages = typeof interactionQuizPool
