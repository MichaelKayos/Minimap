// Ticket 14: get_docs liefert gezielt die Themen zur Vertragsversion; die Beispiele je Stufe und die Prüffälle des
// Skills passen zu den Schemas des Vertrags, und jede Aussage des Skills ist an einem dokumentierten Fall geprüft.
import * as v from 'valibot'
import { PROJECT_CONTENT_KINDS } from '@src/shared/interactions/project-content'
import { describe, expect, it } from 'vitest'
import { readDoc } from '@src/shared/interactions/docs'
import { LEVEL_EXAMPLES } from '@src/shared/interactions/docs/examples'
import { DOC_PATHS } from '@src/shared/interactions/docs/paths'
import {
  SKILL_CASES,
  SKILL_RULES,
  skillText,
  type SkillCase,
  type SkillRule
} from '@src/shared/interactions/docs/skill'
import { EVENT_KINDS } from '@src/shared/interactions/events'
import { readCreateRequest } from '@src/shared/interactions/interaction'
import { interactionInputSchemas } from '@src/shared/interactions/mcp'
import { LEVELS } from '@src/shared/interactions/purposes'
import { QUICK_TYPE_NAMES } from '@src/shared/interactions/quick'

const valueOf = (path?: string): Record<string, unknown> => {
  const read = readDoc(path)
  if ('reason' in read) throw new Error(`abgewiesen: ${path}`)
  return read.value
}

type Asked = Extract<SkillCase, { form: 'interaction' }>
const asked = SKILL_CASES.filter((each): each is Asked => each.form === 'interaction')
const contentOf = (each: Asked) => each.call.arguments['content'] as Record<string, unknown>

/** Alle Texte eines Inhalts (Beschriftungen, Beschreibungen, Titel), um doppelte Textwände zu finden. */
function textsOf(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(textsOf)
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(textsOf)
  return []
}

describe('get_docs', () => {
  it('kennt jeden Pfad der Werkzeugliste und nennt Vertrag und Fassung der Doku', () => {
    expect(valueOf()).toMatchObject({ contract: 1, docs: 26, path: 'index', paths: DOC_PATHS })
    for (const path of DOC_PATHS) expect(valueOf(path), path).toMatchObject({ contract: 1, path })
    expect(v.safeParse(interactionInputSchemas.get_docs, { path: 'nirgends' }).success).toBe(false)
    expect(readDoc('nirgends')).toEqual({ reason: 'unsupported', path: '/path' })
  })

  it('weist eine andere Hauptversion ab', () => {
    expect(readDoc('quickstart', 2)).toEqual({ reason: 'unsupported', path: '/majorVersion' })
    expect(readDoc('quickstart', 1)).toHaveProperty('value')
  })

  it('liefert Quickstart, Ereignisse, Sicherheit, Komponenten und Beispiele gezielt', () => {
    expect(valueOf('quickstart')['text']).toContain('wait_for_response')
    for (const kind of EVENT_KINDS) expect(valueOf('events')['text']).toContain(kind)
    expect(valueOf('security')['text']).toContain('minimap.select')
    // Ticket 19: Projektinhalte nur als freigegebene Kopie, mit Art und Lesen über minimap.file.
    expect(valueOf('security')['text']).toContain('minimap.file(id)')
    for (const kind of PROJECT_CONTENT_KINDS) expect(valueOf('security')['text']).toContain(kind)
    const components = valueOf('components')['components'] as { type: string; docs: string }[]
    expect(components.map((each) => each.type)).toEqual(QUICK_TYPE_NAMES)
    for (const { docs } of components) expect(DOC_PATHS).toContain(docs)
    expect(valueOf('quick/choice')).toMatchObject({
      returns: '{optionId}',
      schema: { type: 'object', required: expect.arrayContaining(['type', 'options']) }
    })
    expect((valueOf('examples')['examples'] as { level: string }[]).map((each) => each.level)).toEqual(LEVELS)
  })
})

describe('Beispiele je Stufe', () => {
  it.each(LEVEL_EXAMPLES)('$level: der dokumentierte Aufruf ist gültig und landet auf seiner Stufe', (example) => {
    const read = readCreateRequest(example.call.arguments)
    expect(read).not.toHaveProperty('reason')
    expect(read).toMatchObject({ level: example.level })
    for (const next of example.next) expect(next.arguments).toMatchObject({ interactionId: '<id>' })
  })
})

/** Je Regel des Skills eine Prüfung an den dokumentierten Fällen; ein neuer Satz ohne Prüfung bricht den Test. */
const RULE_CHECKS: Record<SkillRule, () => void> = {
  'chat-for-facts': () => {
    const facts = SKILL_CASES.filter((each) => each.form === 'conversation')
    expect(facts.length).toBeGreaterThan(0)
    for (const each of facts) {
      expect(each).not.toHaveProperty('call')
      expect(each.message.length).toBeLessThanOrEqual(200)
    }
  },
  'facts-first': () => {
    // Was schon feststeht, steht als Daten mit Beleg in der Seite, gefragt wird nur die Entscheidung.
    const risky = asked.find((each) => each.id === 'decision-with-risks')!
    const children = contentOf(risky)['children'] as { kind: string }[]
    expect(children.map((each) => each.kind)).toEqual(['data', 'choice'])
  },
  'visual-offer': () => {
    const visual = asked.find((each) => each.id === 'visual-comparison')!
    expect(visual.origin).toBe('agent-offer')
    expect(contentOf(visual)['type']).toBe('style')
  },
  'offer-does-not-block': () => {
    const offers = asked.filter((each) => each.origin === 'agent-offer')
    expect(offers.length).toBeGreaterThan(0)
    for (const each of offers) expect(readCreateRequest(each.call.arguments)).toMatchObject({ mode: 'non-blocking' })
  },
  'request-blocks': () => {
    const requests = asked.filter((each) => each.origin === 'user-request')
    expect(requests.length).toBeGreaterThan(0)
    for (const each of requests) expect(readCreateRequest(each.call.arguments)).toMatchObject({ mode: 'blocking' })
  },
  'risks-at-options': () => {
    const risky = asked.find((each) => each.id === 'decision-with-risks')!
    const choice = (contentOf(risky)['children'] as { kind: string; options?: { description?: string }[] }[]).find(
      (each) => each.kind === 'choice'
    )!
    for (const option of choice.options!) expect(option.description).toBeTruthy()
  },
  'link-evidence': () => {
    const risky = asked.find((each) => each.id === 'decision-with-risks')!
    const data = (contentOf(risky)['children'] as Record<string, unknown>[])[0]!
    for (const source of data['sources'] as { path?: string }[]) expect(source.path).toMatch(/^[^/\\]/)
    for (const row of data['rows'] as { evidence?: { line?: number; excerpt?: string } }[]) {
      expect(row.evidence?.line).toBeGreaterThan(0)
      expect(row.evidence).not.toHaveProperty('excerpt')
    }
  },
  'one-line-message': () => {
    for (const each of asked) {
      expect(each.message.length, each.id).toBeLessThanOrEqual(120)
      expect(each.message.split(/[.;!?]\s/).length, each.id).toBeLessThanOrEqual(2)
      for (const text of textsOf(contentOf(each)).filter((text) => text.length > 3))
        expect(each.message, each.id).not.toContain(text)
    }
  },
  'lowest-level': () => {
    // Keine eigene Seite, wo ein Typ reicht; ein Compose-Baum nur, wenn er mehr als einen Baustein braucht.
    for (const each of asked) {
      const read = readCreateRequest(each.call.arguments)
      if ('reason' in read) throw new Error(each.id)
      expect(['quick', 'compose'], each.id).toContain(read.level)
      if (read.level === 'compose') expect((read.content['children'] as unknown[]).length).toBeGreaterThan(1)
    }
  }
}

describe('Skill minimap-interactions', () => {
  it('ist ein SKILL.md mit Namen, Beschreibung, jeder Regel und jedem Prüffall', () => {
    const text = skillText()
    expect(text).toMatch(/^---\nname: minimap-interactions\ndescription: .+\n---\n/)
    for (const rule of Object.values(SKILL_RULES)) expect(text).toContain(rule)
    for (const each of SKILL_CASES) expect(text).toContain(each.message)
    expect(valueOf('skill')).toMatchObject({ text, rules: SKILL_RULES, cases: SKILL_CASES })
  })

  // Kriterium 2: Der Skill erklärt Auswahl der Stufe, visuelle Qualität und zurückhaltenden Einsatz.
  it('erklärt in eigenen Abschnitten die Stufe, die visuelle Qualität und die Zurückhaltung', () => {
    const sections = new Map(
      skillText()
        .split(/^## /m)
        .slice(1)
        .map((part) => [part.slice(0, part.indexOf('\n')), part.slice(part.indexOf('\n'))] as const)
    )
    expect([...sections.keys()]).toEqual(
      expect.arrayContaining(['Which level', 'Visual quality', 'Restraint', 'Examples'])
    )
    const level = sections.get('Which level')!
    expect(level).toContain(SKILL_RULES['lowest-level'])
    for (const name of ['quick:', 'compose:', 'custom:']) expect(level).toContain(name)
    const visual = sections.get('Visual quality')!
    expect(visual).toContain('own tokens')
    expect(visual).toContain('never a preselection')
    expect(visual).toContain('360 px')
    expect(visual).toContain('light and dark')
    const restraint = sections.get('Restraint')!
    expect(restraint).toContain('At most one open page per topic')
    expect(restraint).toContain('pending is not a no')
    expect(restraint).toContain('Do not poll')
  })

  it('zeigt drei Beispiele: Sachfrage im Gespräch, Angebot und Benutzerauftrag', () => {
    expect(SKILL_CASES).toHaveLength(3)
    expect(SKILL_CASES.map((each) => (each.form === 'conversation' ? each.form : each.origin))).toEqual([
      'conversation',
      'agent-offer',
      'user-request'
    ])
  })

  it('jeder Prüffall mit Seite ist ein gültiger Aufruf', () => {
    for (const each of asked) expect(readCreateRequest(each.call.arguments), each.id).not.toHaveProperty('reason')
  })

  it.each(Object.keys(SKILL_RULES) as SkillRule[])('Regel %s hält an den dokumentierten Fällen', (rule) => {
    RULE_CHECKS[rule]()
  })
})
