import { describe, expect, it } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import {
  defaultFor,
  isTemplateId,
  mergeTemplates,
  parseTemplate,
  serializeTemplate,
  shadowedTemplates,
  templateIdOf,
  templatesFor,
  templateTarget,
  ticketEntry,
  type SessionTemplate,
  type TemplateEntry,
  type TemplateOrigin
} from '@src/shared/workflow/templates'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
const config = defaultConfig(titles, 'P', 'F', 'B')

function template(
  id: string,
  origin: TemplateOrigin,
  entries: TemplateEntry[],
  defaults: TemplateEntry[] = []
): SessionTemplate {
  return { id, origin, name: id, description: '', entries, defaults, prompt: `Prompt ${id}` }
}

const sample = `---
name: "Bug-Diagnose"
description: "Bug nachstellen und eingrenzen."
entries:
  - bug-ticket
  - new-bug
default:
  - bug-ticket
target: "build"
---

/diagnosing-bugs {{file}}

Erst nachstellen.
`

describe('Vorlagen-Datei lesen', () => {
  it('liest Name, Beschreibung, Einstiege, Standard, Zielspalte und Prompt', () => {
    expect(parseTemplate('bug-diagnose', 'repo', sample)).toEqual({
      id: 'bug-diagnose',
      origin: 'repo',
      name: 'Bug-Diagnose',
      description: 'Bug nachstellen und eingrenzen.',
      entries: ['bug-ticket', 'new-bug'],
      defaults: ['bug-ticket'],
      target: 'build',
      prompt: '/diagnosing-bugs {{file}}\n\nErst nachstellen.'
    })
  })

  it('liest auch Listen in eckigen Klammern, Texte ohne Anführungszeichen und CRLF', () => {
    const text =
      '---\r\nname: Review\r\nentries: [ticket, new-ticket]\r\ndefault: ["ticket"]\r\n---\r\n/code-review\r\n'
    expect(parseTemplate('review', 'local', text)).toMatchObject({
      name: 'Review',
      entries: ['ticket', 'new-ticket'],
      defaults: ['ticket'],
      prompt: '/code-review'
    })
  })

  it('unterscheidet fehlendes, leeres und gesetztes target', () => {
    const withTarget = (line: string): string | undefined =>
      parseTemplate('a', 'repo', `---\nname: A\nentries: [ticket]\n${line}\n---\nx\n`)?.target
    expect(withTarget('')).toBeUndefined()
    expect(withTarget('target: ""')).toBe('')
    expect(withTarget('target:')).toBe('')
    expect(withTarget('target: verify')).toBe('verify')
    expect(withTarget('target: "gibt-es-nicht"')).toBe('gibt-es-nicht')
    // Was keine Spalten-ID sein kann, zählt wie ein fehlendes Feld.
    expect(withTarget('target: "zwei worte"')).toBeUndefined()
  })

  it('lässt unbekannte Einstiege weg und Standard nur, wo die Vorlage angeboten wird', () => {
    const text =
      '---\nname: A\nentries: [ticket, ticket, irgendwo, new-feature]\ndefault: [new-feature, new-bug]\n---\n'
    const read = parseTemplate('a', 'repo', text)!
    expect(read.entries).toEqual(['ticket', 'new-feature'])
    expect(read.defaults).toEqual(['new-feature'])
    expect(read.prompt).toBe('')
  })

  it('nimmt die ID als Namen, wenn er fehlt', () => {
    expect(parseTemplate('ohne-name', 'repo', '---\nentries: [ticket]\n---\nText')?.name).toBe('ohne-name')
  })

  it('liest optionale provider- und model-Felder und ignoriert unbekannte Werte still', () => {
    const valid = parseTemplate(
      'gemini-review',
      'repo',
      '---\nname: "Gemini Review"\nentries: [ticket]\nprovider: "gemini"\nmodel: "gemini-4-neon-high"\n---\n\nPrüfen.\n'
    )
    expect(valid).toMatchObject({
      id: 'gemini-review',
      provider: 'gemini',
      model: 'gemini-4-neon-high',
      prompt: 'Prüfen.'
    })

    const claudeAlias = parseTemplate(
      'claude-opus',
      'local',
      '---\nname: "Claude Opus"\nentries: [ticket]\nprovider: claude\nmodel: opus\n---\n\nLos.\n'
    )
    expect(claudeAlias).toMatchObject({ provider: 'claude', model: 'opus' })

    const invalid = parseTemplate(
      'ungueltig',
      'repo',
      '---\nname: "Fremd"\nentries: [ticket]\nprovider: "openai"\nmodel: "kein gueltiges modell"\n---\n\nBleibt gültig.\n'
    )
    expect(invalid).toEqual({
      id: 'ungueltig',
      origin: 'repo',
      name: 'Fremd',
      description: '',
      entries: ['ticket'],
      defaults: [],
      prompt: 'Bleibt gültig.'
    })
  })

  it('weist ungültige Dateien ab', () => {
    // Ohne Frontmatter.
    expect(parseTemplate('a', 'repo', 'Nur ein Prompt')).toBeUndefined()
    // Ungültige ID.
    expect(parseTemplate('Gross', 'repo', sample)).toBeUndefined()
    expect(parseTemplate('mit_unterstrich', 'repo', sample)).toBeUndefined()
    // Zu langer Prompt.
    expect(parseTemplate('a', 'repo', `---\nname: A\n---\n${'x'.repeat(10_001)}`)).toBeUndefined()
  })

  it('erkennt IDs und Dateinamen', () => {
    expect(isTemplateId('bug-diagnose')).toBe(true)
    expect(isTemplateId('a1')).toBe(true)
    expect(isTemplateId('-a')).toBe(false)
    expect(isTemplateId('a--b')).toBe(false)
    expect(isTemplateId('con')).toBe(false)
    expect(isTemplateId('a'.repeat(61))).toBe(false)
    expect(templateIdOf('review.md')).toBe('review')
    expect(templateIdOf('Review.md')).toBeUndefined()
    expect(templateIdOf('review.txt')).toBeUndefined()
    expect(templateIdOf('.review.md.minimap-1.tmp')).toBeUndefined()
  })
})

describe('Vorlagen-Datei schreiben', () => {
  it('schreibt das Format der Spec und liest es unverändert zurück', () => {
    const read = parseTemplate('bug-diagnose', 'repo', sample)!
    const text = serializeTemplate(read)
    expect(text).toBe(sample)
    expect(parseTemplate('bug-diagnose', 'repo', text)).toEqual(read)
  })

  it('schreibt leere Listen, Texte mit Anführungszeichen und target nur, wenn gesetzt', () => {
    const content = {
      name: 'Sag "Hallo"',
      description: 'a: b',
      entries: [] as TemplateEntry[],
      defaults: [] as TemplateEntry[],
      prompt: 'P'
    }
    const text = serializeTemplate(content)
    expect(text).toBe('---\nname: "Sag \\"Hallo\\""\ndescription: "a: b"\nentries: []\ndefault: []\n---\n\nP\n')
    expect(parseTemplate('a', 'local', text)).toEqual({ id: 'a', origin: 'local', ...content })
    const stay = serializeTemplate({ ...content, target: '' })
    expect(stay).toContain('target: ""\n')
    expect(parseTemplate('a', 'local', stay)?.target).toBe('')
  })

  it('schreibt provider und model nur wenn gesetzt und liest sie unverändert zurück', () => {
    const withProvider = {
      name: 'Gemini',
      description: 'Mit Modell',
      entries: ['ticket'] as TemplateEntry[],
      defaults: [] as TemplateEntry[],
      provider: 'gemini' as const,
      model: 'gemini-4-neon-high',
      prompt: 'Prüfen'
    }
    const text = serializeTemplate(withProvider)
    expect(text).toContain('provider: "gemini"\nmodel: "gemini-4-neon-high"\n')
    expect(parseTemplate('g', 'repo', text)).toEqual({ id: 'g', origin: 'repo', ...withProvider })

    const withoutProvider = serializeTemplate({
      name: 'Ohne',
      description: '',
      entries: ['ticket'],
      defaults: [],
      prompt: 'Hallo'
    })
    expect(withoutProvider).not.toContain('provider:')
    expect(withoutProvider).not.toContain('model:')
  })

  it('schreibt Standard nur für angebotene Einstiege', () => {
    const text = serializeTemplate({
      name: 'A',
      description: '',
      entries: ['ticket'],
      defaults: ['ticket', 'new-bug'],
      prompt: ''
    })
    expect(text).toBe('---\nname: "A"\ndescription: ""\nentries:\n  - ticket\ndefault:\n  - ticket\n---\n\n')
  })
})

describe('Zusammenführen', () => {
  it('nimmt bei gleicher ID die lokale und sortiert nach ID', () => {
    const repo = [template('umsetzen', 'repo', ['ticket']), template('review', 'repo', ['ticket'])]
    const local = [template('umsetzen', 'local', ['ticket']), template('eigene', 'local', ['new-bug'])]
    expect(mergeTemplates(repo, local).map(({ id, origin }) => `${id}:${origin}`)).toEqual([
      'eigene:local',
      'review:repo',
      'umsetzen:local'
    ])
    expect(shadowedTemplates(repo, local).map(({ id }) => id)).toEqual(['umsetzen'])
  })

  it('bietet je Einstieg nur die passenden Vorlagen an', () => {
    const list = mergeTemplates(
      [template('b', 'repo', ['ticket', 'new-ticket']), template('a', 'repo', ['bug-ticket'])],
      []
    )
    expect(templatesFor(list, 'ticket').map(({ id }) => id)).toEqual(['b'])
    expect(templatesFor(list, 'bug-ticket').map(({ id }) => id)).toEqual(['a'])
    expect(templatesFor(list, 'new-feature')).toEqual([])
  })

  it('nimmt die eingebauten nur für Einstiege, die keine Datei-Vorlage anbietet', () => {
    const builtin = [template('x', 'builtin', ['ticket', 'new-feature'], ['ticket', 'new-feature'])]
    const files = mergeTemplates([template('b', 'repo', ['ticket'])], [])
    expect(templatesFor(files, 'ticket', builtin).map(({ id }) => id)).toEqual(['b'])
    expect(templatesFor(files, 'new-feature', builtin).map(({ id }) => id)).toEqual(['x'])
    expect(templatesFor([], 'ticket', builtin).map(({ id }) => id)).toEqual(['x'])
    expect(defaultFor(files, 'ticket', builtin)?.id).toBe('b')
    expect(defaultFor(files, 'new-feature', builtin)?.id).toBe('x')
  })
})

describe('Standard je Einstieg', () => {
  it('nimmt die Vorlage mit default für den Einstieg', () => {
    const list = mergeTemplates([template('a', 'repo', ['ticket']), template('b', 'repo', ['ticket'], ['ticket'])], [])
    expect(defaultFor(list, 'ticket')?.id).toBe('b')
  })

  it('tragen ihn mehrere: zuerst die lokale, dann die erste nach ID', () => {
    const repo = [template('a', 'repo', ['ticket'], ['ticket']), template('c', 'repo', ['ticket'], ['ticket'])]
    expect(defaultFor(mergeTemplates(repo, []), 'ticket')?.id).toBe('a')
    expect(defaultFor(mergeTemplates(repo, [template('d', 'local', ['ticket'], ['ticket'])]), 'ticket')?.id).toBe('d')
  })

  it('trägt ihn keine, gilt die erste angebotene nach ID', () => {
    const list = mergeTemplates([template('z', 'repo', ['ticket']), template('m', 'repo', ['ticket'])], [])
    expect(defaultFor(list, 'ticket')?.id).toBe('m')
    expect(defaultFor(list, 'new-bug')).toBeUndefined()
  })

  it('bei „Session ohne Feature“ gilt nur eine markierte als Standard, nie die erste nach ID', () => {
    const list = mergeTemplates([template('a', 'repo', ['session']), template('b', 'repo', ['session', 'ticket'])], [])
    expect(defaultFor(list, 'session')).toBeUndefined()
    expect(templatesFor(list, 'session').map(({ id }) => id)).toEqual(['a', 'b'])
    expect(defaultFor(list, 'ticket')?.id).toBe('b')
    const marked = mergeTemplates(
      [template('a', 'repo', ['session']), template('b', 'repo', ['session'], ['session'])],
      []
    )
    expect(defaultFor(marked, 'session')?.id).toBe('b')
  })

  it('liest und schreibt den Einstieg session', () => {
    const read = parseTemplate(
      'frei',
      'repo',
      '---\nentries:\n  - session\n  - ticket\ndefault: [session]\n---\n\n/grilling {{file}}\n'
    )
    expect(read).toMatchObject({ entries: ['ticket', 'session'], defaults: ['session'], prompt: '/grilling {{file}}' })
    expect(serializeTemplate(read!)).toContain('entries:\n  - ticket\n  - session\ndefault:\n  - session\n')
  })

  it('liest und schreibt die Einstiege des Autopiloten, zuletzt in der Folge', () => {
    const read = parseTemplate(
      'auto',
      'repo',
      '---\nentries:\n  - auto-bug-ticket\n  - auto-ticket\n  - ticket\ndefault: [auto-ticket]\n---\n\n/implement-ticket {{file}}\n'
    )
    expect(read).toMatchObject({
      entries: ['ticket', 'auto-ticket', 'auto-bug-ticket'],
      defaults: ['auto-ticket'],
      prompt: '/implement-ticket {{file}}'
    })
    expect(serializeTemplate(read!)).toContain(
      'entries:\n  - ticket\n  - auto-ticket\n  - auto-bug-ticket\ndefault:\n  - auto-ticket\n'
    )
  })

  it('der Einstieg einer Ticket-Karte ist nie einer des Autopiloten', () => {
    expect(ticketEntry({ type: 'task' })).toBe('ticket')
    expect(ticketEntry({ type: 'bug' })).toBe('bug-ticket')
    expect(ticketEntry({ type: 'research' })).toBe('ticket')
  })

  it('zählt den Standard einer verdeckten Repo-Vorlage nicht', () => {
    const repo = [template('a', 'repo', ['ticket'], ['ticket']), template('b', 'repo', ['ticket'])]
    const local = [template('a', 'local', ['ticket'])]
    expect(defaultFor(mergeTemplates(repo, local), 'ticket')?.origin).toBe('local')
    expect(defaultFor(mergeTemplates(repo, local), 'ticket')?.id).toBe('a')
  })
})

describe('Zielspalte', () => {
  it('fehlt target, gilt sessionTarget der Konfiguration', () => {
    expect(templateTarget({}, config)).toBe('build')
    expect(templateTarget({}, { ...config, sessionTarget: '' })).toBe('')
  })

  it('target "" lässt das Ticket stehen', () => {
    expect(templateTarget({ target: '' }, config)).toBe('')
  })

  it('nimmt eine vorhandene Spalte, eine unbekannte zählt wie ein fehlendes target', () => {
    expect(templateTarget({ target: 'verify' }, config)).toBe('verify')
    expect(templateTarget({ target: 'gibt-es-nicht' }, config)).toBe('build')
  })
})
