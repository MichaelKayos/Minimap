import { describe, expect, it } from 'vitest'
import {
  commentText,
  fileHeader,
  firstSentence,
  splitDocumentReferences,
  vueScript
} from '../../../scripts/lib/doc-comments.mjs'

describe('fileHeader', () => {
  const header = '/** Wofür die Datei da ist. */'

  it.each([
    ['einer Leerzeile', `${header}\n\nexport const a = 1\n`],
    ['einer Leerzeile mit CRLF', `${header}\r\n\r\nexport const a = 1\r\n`],
    ['einem Import', `${header}\nimport { a } from './a'\n`],
    ['einer Weitergabe', `${header}\nexport { a } from './a'\n`],
    ['einer Weitergabe von Typen', `${header}\nexport type { A } from './a'\n`],
    ['einem zweiten Doc-Kommentar', `${header}\n/** Zu a. */\nexport const a = 1\n`],
    ['dem Ende der Datei', header]
  ])('gilt der Datei vor %s', (_, text) => {
    expect(fileHeader(text)).toBe(header)
  })

  it('gilt der Deklaration, an der er direkt steht', () => {
    expect(fileHeader(`${header}\nexport const a = 1\n`)).toBeUndefined()
  })

  it('darf nach BOM und Zeilenkommentaren stehen, nicht nach Code', () => {
    expect(fileHeader(`\uFEFF// eslint-disable-next-line\n${header}\n\nconst a = 1`)).toBe(header)
    expect(fileHeader(`const a = 1\n${header}\n\n`)).toBeUndefined()
  })
})

describe('vueScript', () => {
  it('nimmt das Skript mit setup und nennt seine Zeile', () => {
    const text = '<script lang="ts">\nconst x = 1\n</script>\n<script setup lang="ts">\nconst y = 2\n</script>\n'
    expect(vueScript(text)).toEqual({ code: '\nconst y = 2\n', line: 4 })
  })

  it('liefert nichts ohne Skript', () => {
    expect(vueScript('<template><p /></template>')).toBeUndefined()
  })
})

describe('commentText', () => {
  it('entfernt Rahmen und Sterne, behält Absätze und Listen', () => {
    expect(commentText('/**\n * Eins.\n *\n * - zwei\n *   weiter\n */')).toBe('Eins.\n\n- zwei\n  weiter')
    expect(commentText('/** Kurz. */')).toBe('Kurz.')
  })
})

describe('firstSentence', () => {
  it.each([
    ['Eins. Zwei.', 'Eins.'],
    ['Über\nzwei Zeilen. Danach.', 'Über zwei Zeilen.'],
    ['Liest `a.b. C` ganz. Danach.', 'Liest `a.b. C` ganz.'],
    ['Farben, z. B. Rot, zählen. Danach.', 'Farben, z. B. Rot, zählen.'],
    ['Ab dem 1. Januar gilt es. Danach.', 'Ab dem 1. Januar gilt es.'],
    ['Nur eine Einleitung:\n- Punkt', 'Nur eine Einleitung:'],
    ['', '']
  ])('%j wird %j', (text, sentence) => {
    expect(firstSentence(text)).toBe(sentence)
  })
})

describe('splitDocumentReferences', () => {
  it('trennt Dokumente und ADRs vom Text und verliert nichts', () => {
    const text = 'Siehe docs/howto/dialog.md, GLOSSARY.md und ADR 0024.'
    const pieces = splitDocumentReferences(text)
    expect(pieces.filter(({ document }) => document).map(({ document }) => document)).toEqual([
      'docs/howto/dialog.md',
      'GLOSSARY.md'
    ])
    expect(pieces.find(({ adr }) => adr)).toEqual({ text: 'ADR 0024', adr: '0024' })
    expect(pieces.map((piece) => piece.text).join('')).toBe(text)
  })
})
