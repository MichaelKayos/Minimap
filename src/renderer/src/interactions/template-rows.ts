/**
 * Die Liste der Standardvorlagen unter „Komponenten“ (agent-driven-interactions/13, Q92: die Liste füllt den
 * Platzhalter aus 07, Favoriten bringt 23): je Vorlage ihr Name und ihr Ziel als Wort, in der Reihenfolge des
 * Katalogs.
 */
import type { InteractionTemplateMessages } from '../../../shared/i18n/de/interaction-templates'
import {
  STANDARD_TEMPLATE_IDS,
  STANDARD_TEMPLATES,
  type StandardTemplateId
} from '../../../shared/interactions/templates'

interface TemplateRow {
  id: StandardTemplateId
  name: string
  goal: string
}

export function templateRows(words: InteractionTemplateMessages): TemplateRow[] {
  return STANDARD_TEMPLATE_IDS.flatMap((id) => {
    const template = STANDARD_TEMPLATES.find((known) => known.id === id)
    return template ? [{ id, name: words.names[id], goal: words.goals[template.goal] }] : []
  })
}
