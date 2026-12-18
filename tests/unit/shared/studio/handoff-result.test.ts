import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { splitHead } from '@src/shared/frontmatter'
import { handoffText, type HandoffContent } from '@src/shared/studio/handoff'
import { MAX_AGENT_FIELD, readHandoffBody } from '@src/shared/studio/handoff-result'

const de = messagesFor('de').studio.handoff.document
const en = messagesFor('en').studio.handoff.document
const words = [de, en]
const first = 'an-01m9j631vryj1tbam6'
const second = 'an-01m9j6fccr5vx1ywcy'

const fixture =
  Object.values(
    import.meta.glob<string>('../../../../fixtures/design-studio/studio/handoffs/*.md', {
      query: '?raw',
      import: 'default',
      eager: true
    })
  )[0] ?? ''
const bodyOf = (text: string): string => splitHead(text)!.body

const content = (comment = 'Beschriftung ausschreiben.'): HandoffContent => ({
  id: 'ho-01m9j8wh4r6m9wcn36',
  prototype: { id: 'pr-01m9fh5nt0garhjtdh', name: 'Kundenliste' },
  createdAt: '2026-12-11T10:02:55.000Z',
  instruction: 'Überarbeite die Kundenliste.',
  items: [
    { no: '01', note: { id: first, revision: 2, route: '/kunden', viewport: { width: 1440, height: 900 }, comment } },
    {
      no: '02',
      note: { id: second, revision: 1, route: '/kunden', viewport: { width: 390, height: 844 }, comment: 'Filter.' }
    }
  ]
})

describe('Ergebnis einer Auftragsdatei lesen (Q15, S8)', () => {
  it('liest das Beispiel: eingefrorene Kopien und je Rückmeldung eine Agentennotiz', () => {
    const body = readHandoffBody(bodyOf(fixture), words, [first, second])
    expect(body.frozen).toEqual([
      {
        no: '01',
        note: first,
        revision: 2,
        comment: '„+ Neu“ lässt offen, was angelegt wird. Beschriftung „Kunde anlegen“, auf Mobil sichtbar halten.'
      },
      { no: '02', note: second, revision: 1, comment: 'Filter unter der Suche umbrechen, ohne waagrechtes Scrollen.' }
    ])
    expect(body.result?.notes).toEqual([
      {
        note: first,
        agent: {
          change: 'Beschriftung „Kunde anlegen“, Icon-Button mit Text ab 390 px.',
          files: '`.scratch/kunden/prototype/kundenliste/clickdummy.html`',
          check: 'nicht geprüft',
          open: 'keine'
        }
      },
      {
        note: second,
        agent: {
          change: 'Filterleiste mit `flex-wrap`.',
          files: '`.scratch/kunden/prototype/kundenliste/clickdummy.html`',
          check: 'nicht geprüft',
          open: 'keine'
        }
      }
    ])
  })

  it('eine frisch angelegte Datei hat noch kein Ergebnis: nur der Hinweis der App', () => {
    const text = handoffText(content(), de)
    const body = readHandoffBody(bodyOf(text), words, [first, second])
    expect(body.result).toBeUndefined()
    expect(body.frozen.map(({ note, revision }) => `${note}@${revision}`)).toEqual([`${first}@2`, `${second}@1`])
  })

  it('eine Zeile ======= im Ergebnis ist Markdown, kein Konflikt', () => {
    const text = `${handoffText(content(), de)}\n### ${first}\n\nZusammenfassung\n=======\n\n- Änderung: Text\n`
    const body = readHandoffBody(bodyOf(text), words, [first, second])
    expect(body.result?.notes).toEqual([{ note: first, agent: { change: 'Text', text: 'Zusammenfassung\n=======' } }])
  })

  it('liest CRLF wie LF', () => {
    const text = `${handoffText(content(), de)}\n### ${first}\n- Änderung: Text\n`.replace(/\n/g, '\r\n')
    expect(readHandoffBody(bodyOf(text), words, [first]).result?.notes).toEqual([
      { note: first, agent: { change: 'Text' } }
    ])
  })

  it('es zählt die letzte Überschrift „Ergebnis“, auch wenn ein Kommentar selbst eine enthält', () => {
    const text = handoffText(content('Siehe unten\n\n## Ergebnis\n\n### an-01m9j6fccr5vx1ywcy\n- Änderung: falsch'), de)
    const body = readHandoffBody(bodyOf(text), words, [first, second])
    expect(body.result).toBeUndefined()
    expect(body.frozen[0]?.comment).toContain('- Änderung: falsch')
  })

  it('Text ohne Rückmeldungs-ID gilt für alle Rückmeldungen ohne eigene Notiz', () => {
    const text = `${handoffText(content(), de)}\nBeides umgesetzt.\n\n### 01 · ${second}@1\n- Offen: Icon\n`
    expect(readHandoffBody(bodyOf(text), words, [first, second]).result?.notes).toEqual([
      { note: first, agent: { text: 'Beides umgesetzt.' } },
      { note: second, agent: { open: 'Icon' } }
    ])
  })

  it('liest die englische Datei, fette Bezeichner und kürzt zu lange Felder', () => {
    const long = 'x'.repeat(MAX_AGENT_FIELD + 50)
    const text = `${handoffText(content(), en)}\n### ${first}\n* **Change:** ${long}\n- check: browser\n`
    const agent = readHandoffBody(bodyOf(text), words, [first]).result?.notes[0]?.agent
    expect(agent?.change).toHaveLength(MAX_AGENT_FIELD)
    expect(agent?.check).toBe('browser')
  })

  it('eine Notiz zu einer Rückmeldung, die nicht im Auftrag steht, bleibt erhalten', () => {
    const text = `${handoffText(content(), de)}\n### an-01m9j724zga7v0yajd\n- Änderung: anderes\n`
    expect(readHandoffBody(bodyOf(text), words, [first]).result?.notes).toEqual([
      { note: 'an-01m9j724zga7v0yajd', agent: { change: 'anderes' } }
    ])
  })
})
