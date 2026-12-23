import type { StandardTemplateId, TemplateGoal } from '../../interactions/templates'

/** Die Standardvorlagen unter „Komponenten“ (agent-driven-interactions/13): Name je Vorlage und Ziel als Wort. */
export const interactionTemplates = {
  list: 'Vorlagen',
  names: {
    decision: 'Entscheidung',
    compare: 'Vergleich',
    grilling: 'Fragerunde',
    architecture: 'Architektur',
    wizard: 'Konfigurator',
    ranking: 'Rangfolge',
    review: 'Review',
    report: 'Bericht',
    matrix: 'Entscheidungsmatrix',
    diff: 'Änderungsvergleich',
    quiz: 'Quiz'
  } satisfies Record<StandardTemplateId, string>,
  goals: { decision: 'Entscheiden', quiz: 'Lernen', report: 'Prüfen' } satisfies Record<TemplateGoal, string>
}

export type InteractionTemplateMessages = typeof interactionTemplates
