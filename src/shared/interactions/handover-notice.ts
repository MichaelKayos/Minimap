/**
 * Die Nachricht `handoff`, mit der die Agent Inbox eine Übergabe zustellt (agent-driven-interactions/21, Q29): ein
 * Gespräch an den gewählten Agenten mit den Abschnitten, die die Inbox für eine Übergabe verlangt (Ziel, Quelle,
 * Entscheidungen, Artefakte, offene Fragen, nächster Schritt). Rein; die Wörter kommen aus dem Katalog.
 */
import type { Interaction } from './interaction'

/** Die Überschriften der Inbox (`inbox.handoffHeadings`). */
export interface HandoffHeadings {
  goal: string
  source: string
  decisions: string
  artifacts: string
  questions: string
  nextStep: string
}

/** Die Sätze der Nachricht (`interactions.handover.notice`). */
export interface NoticeWords {
  title(name: string): string
  goal(name: string): string
  source(id: string, version: number): string
  decisions(from: string): string
  artifacts: string
  questions(carried: number): string
  nextStep(id: string): string
}

interface NoticeFacts {
  /** Der Name der Entscheidung, wie die Liste ihn zeigt. */
  name: string
  /** Der bisherige Empfänger, etwa `claude` in seiner Session. */
  from: string
  /** Wie viele unzugestellte Ereignisse mitgingen. */
  carried: number
}

export function handoverNotice(
  interaction: Pick<Interaction, 'id' | 'version'>,
  facts: NoticeFacts,
  words: NoticeWords,
  headings: HandoffHeadings
): { title: string; body: string } {
  const section = (heading: string, text: string) => `## ${heading}\n\n${text}`
  const body = [
    section(headings.goal, words.goal(facts.name)),
    section(headings.source, words.source(interaction.id, interaction.version)),
    section(headings.decisions, words.decisions(facts.from)),
    section(headings.artifacts, words.artifacts),
    section(headings.questions, words.questions(facts.carried)),
    section(headings.nextStep, words.nextStep(interaction.id))
  ].join('\n\n')
  return { title: words.title(facts.name), body }
}
