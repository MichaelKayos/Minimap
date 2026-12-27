/**
 * Der Standard-Skill `minimap-tickets` (setup-onboarding/07, Plan workflows-als-skills S14 (b),
 * ADR 0035): erklärt Agenten ohne Minimap Tickets unter dem Ticket-Ordner, Status, Prüfspalte und
 * Abnahme. Der Text steht unter `content/<sprache>/minimap-tickets.md` und verlinkt die
 * Agenten-Datei und `docs/agents/`, statt sie zu kopieren; die Links gehen vom Ordner des Skills
 * (`.claude/skills/<name>/`, `.agents/skills/<name>/`) drei Stufen hinauf. Rein: gleiche Eingabe,
 * gleiche Bytes.
 */
import type { Language } from '../i18n'
import { assembleSkill, splitFrontmatter, yamlDoubleQuoted, type SkillFile } from '../workflows/skill/document'
import { readFrontmatter } from '../workflows/skill/frontmatter'
import { content, fillSetupPlaceholders } from './templates'

/** Name und Ordner des Skills in beiden Zielen. */
export const TICKETS_SKILL_NAME = 'minimap-tickets'

/**
 * Der Marker `minimap-workflow` des Skills (S4), damit Zustände und Entfernen aus workflows/31
 * unverändert gelten. Die Bibliothek vergibt `workflow-<uuid>`; nur eine von Hand gesetzte ID
 * gleich dieser träfe denselben Ordner.
 */
export const TICKETS_SKILL_ID = 'minimap:tickets'

/** Die Fassung des Inhalts als `minimap-version`; steigt, sobald sich der Text ändert. */
export const TICKETS_SKILL_VERSION = '1'

interface TicketsSkillValues {
  /** Name des Ordners. */
  project: string
  /** Der Ticket-Ordner, relativ zum Ordner. */
  tickets: string
  /** Die Datei mit den Regeln des Projekts. */
  agentFile: 'AGENTS.md' | 'CLAUDE.md'
}

/** Ein Wert innerhalb eines YAML-Strings in doppelten Anführungszeichen: `"` und `\` escaped, eine Zeile. */
const inYamlString = (value: string): string => yamlDoubleQuoted(value).slice(1, -1)

/** Ein Wert im Text: eine Zeile, damit er keine Überschrift oder Liste zerreißt. */
const inLine = (value: string): string => value.replace(/[\r\n\u2028\u2029]+/g, ' ')

const filled = (text: string, values: TicketsSkillValues, escape: (value: string) => string): string =>
  fillSetupPlaceholders(text, { project: escape(values.project), tickets: escape(values.tickets) }).replace(
    /\{\{agentFile\}\}/g,
    values.agentFile
  )

/**
 * Die Dateien des Skills in der gewählten Sprache; beide Ziele bekommen dieselben Bytes. Die Werte
 * kommen aus dem Ordner und dem Dialog: In der Frontmatter stehen sie escaped, im Text auf einer Zeile.
 */
export function ticketsSkill(language: Language, values: TicketsSkillValues): SkillFile[] {
  const template = splitFrontmatter(content(language, TICKETS_SKILL_NAME))
  const head = template && ['---', ...template.head, '---', ''].join('\n')
  const description = head && readFrontmatter(filled(head, values, inYamlString))?.entries.get('description')
  // Eingebauter Inhalt: Fehlt die Beschreibung, ist die Datei kaputt, kein Fall zur Laufzeit.
  if (!template || typeof description !== 'string') throw new Error(`tickets skill invalid: ${language}`)
  return assembleSkill({
    name: TICKETS_SKILL_NAME,
    description,
    metadata: { 'minimap-workflow': TICKETS_SKILL_ID, 'minimap-version': TICKETS_SKILL_VERSION },
    disableModelInvocation: false,
    body: filled(template.rest, values, inLine).replace(/^\n+/, ''),
    references: []
  })
}
