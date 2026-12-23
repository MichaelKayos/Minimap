/**
 * Der Skill `minimap-interactions` (agent-driven-interactions/14, Q3, Q49, Q79): wann ein Agent eine Seite in
 * Minimap anbietet, welche Stufe er wählt und wie die Seite ruhig und klar bleibt. Providerübergreifend: Er ist
 * ein Text im Format SKILL.md, den get_docs mit dem Pfad `skill` liefert. Minimap schreibt ihn in keinen Ordner
 * eines Agenten (ADR 0028); eingeschaltet (Einstellung `interactionsSkill`) nennt nur die Anweisung des Servers
 * ihn, ausgeschaltet bleibt nichts zurück.
 *
 * Jede Regel (`SKILL_RULES`) ist an dokumentierten Prüffällen (`SKILL_CASES`) belegt; der Test hält zu jeder
 * Regel eine Prüfung bereit, die an den Fällen scheitert, wenn die Regel nicht mehr stimmt.
 */
import type { DocCall } from './examples'
import { ENGINEERING_EXAMPLES } from './quick-examples-engineering'

/** Die Regeln des Skills mit stabiler ID; die ID nennt den Prüffall im Test. */
export const SKILL_RULES = {
  'chat-for-facts': 'Answer a short factual question in the conversation. Never open a page for it.',
  'facts-first':
    'Settle what you can find out yourself (files, tests, docs) before you ask. Ask only what the user decides.',
  'visual-offer':
    'Offer an interaction when the user compares visual options (layouts, styles, diagrams) or weighs several inputs at once.',
  'offer-does-not-block':
    'An offer you make on your own is non-blocking: keep working and accept an answer in the conversation too.',
  'request-blocks': 'When the user asks for a page, wait for it (blocking) and do not decide in the meantime.',
  'risks-at-options':
    'Show consequences and risks directly at each option (description), not in a separate text before the page.',
  'link-evidence':
    'Link detailed evidence (data node with sources and a relative path, line) instead of pasting it into the page or chat.',
  'one-line-message':
    'Point to the page in one short sentence. Never repeat its options or descriptions in the conversation.',
  'lowest-level': 'Pick the lowest level that fits: quick type, then compose tree, custom page only as a last resort.'
} as const

export type SkillRule = keyof typeof SKILL_RULES

/** Wie ein Agent in einer Lage antwortet: im Gespräch oder mit einer Seite, die er anbietet oder um die gebeten wurde. */
export type SkillCase =
  | { id: string; situation: string; form: 'conversation'; message: string }
  | {
      id: string
      situation: string
      form: 'interaction'
      /** `user-request`: Der Nutzer bat um die Seite; `agent-offer`: Der Agent bietet sie von sich aus an. */
      origin: 'user-request' | 'agent-offer'
      message: string
      call: DocCall
    }

export const SKILL_CASES: readonly SkillCase[] = [
  {
    id: 'short-fact',
    situation: 'The user asks which Node.js version the project needs; package.json says >=22.',
    form: 'conversation',
    message: 'Node.js 22 or newer, as package.json requires under engines.'
  },
  {
    id: 'visual-comparison',
    situation: 'While restyling the weekly report the agent sees three plausible header directions.',
    form: 'interaction',
    origin: 'agent-offer',
    message: 'I put three directions side by side in Minimap; pick one there or just tell me here.',
    call: {
      name: 'create_interaction',
      arguments: {
        requestKey: 'report-style-1',
        mode: 'non-blocking',
        // Dieselben Richtungen wie das Beispiel in get_docs quick/style (46).
        content: ENGINEERING_EXAMPLES.style.content
      }
    }
  },
  {
    id: 'decision-with-risks',
    situation:
      'The user says "let me decide the storage migration in Minimap"; the agent has already measured both paths.',
    form: 'interaction',
    origin: 'user-request',
    message: 'Measurements are in; the decision is open in Minimap.',
    call: {
      name: 'create_interaction',
      arguments: {
        requestKey: 'storage-migration-1',
        mode: 'blocking',
        content: {
          type: 'compose',
          title: 'Storage migration',
          children: [
            {
              kind: 'data',
              id: 'measured',
              title: 'Measured migration time',
              columns: [
                { key: 'path', label: 'Path', kind: 'text' },
                { key: 'minutes', label: 'Duration', unit: 'min', kind: 'number' }
              ],
              rows: [
                { rowId: 'online', cells: ['Online', 42], evidence: { sourceId: 'bench', line: 12 } },
                { rowId: 'offline', cells: ['Offline', 9], evidence: { sourceId: 'bench', line: 18 } }
              ],
              sources: [{ sourceId: 'bench', label: 'bench/migration.csv', path: 'bench/migration.csv' }]
            },
            {
              kind: 'choice',
              id: 'path',
              label: 'How to migrate?',
              options: [
                { id: 'online', label: 'Online', description: 'No downtime; two days of double writes to watch' },
                { id: 'offline', label: 'Offline', description: 'Nine minutes down; rollback only from backup' }
              ]
            }
          ]
        }
      }
    }
  }
]

const caseLine = (each: SkillCase): string =>
  each.form === 'conversation'
    ? `- ${each.situation} Conversation only: "${each.message}"`
    : `- ${each.situation} ${each.origin === 'agent-offer' ? 'Offer' : 'Requested'}, ` +
      `${String(each.call.arguments['mode'])}, content.type ${String(contentTypeOf(each))}: "${each.message}"`

const contentTypeOf = (each: Extract<SkillCase, { form: 'interaction' }>): unknown => {
  const content = each.call.arguments['content']
  return typeof content === 'object' && content !== null && 'type' in content ? content.type : undefined
}

const rules = (ids: readonly SkillRule[]) => ids.map((id) => `- ${SKILL_RULES[id]}`).join('\n')

/** Der Skill als SKILL.md: Kopf mit Name und Beschreibung, dann Regeln, Stufen, Gestaltung und die Prüffälle. */
export function skillText(): string {
  return `---
name: minimap-interactions
description: Decide when to ask the user through a Minimap page instead of the conversation, pick the level and keep the page calm and clear. Use only while the MCP server minimap-interactions is connected.
---

# Minimap interactions

## When to ask in a page

${rules(['chat-for-facts', 'facts-first', 'visual-offer', 'offer-does-not-block', 'request-blocks'])}

## What the page shows

${rules(['risks-at-options', 'link-evidence', 'one-line-message'])}

## Which level

${rules(['lowest-level'])}
- quick: one call with requestKey and content; get_docs {"path":"components"} lists the types, {"path":"quick/<type>"} gives one schema.
- compose: one page from leaves and an optional data node; one value per leaf id comes back.
- custom: inline HTML or a package in the project; it answers only through minimap.select and must pass the publication check.

## Visual quality

- Minimap draws quick and compose pages with its own tokens; do not add colours or fonts.
- Labels of at most six words, one question per page, at most seven options. A recommendation is never a preselection.
- A custom page has a viewport meta tag, loads nothing from outside, works at 360 px wide and in light and dark.

## Restraint

- At most one open page per topic. Never ask the same thing twice; pending is not a no. Do not poll.
- After the answer, confirm with get_response and ackThrough, then continue in the conversation.

## Examples

${SKILL_CASES.map(caseLine).join('\n')}

Details: get_docs {"path":"quickstart"}, {"path":"events"}, {"path":"security"}, {"path":"examples"}.
`
}
