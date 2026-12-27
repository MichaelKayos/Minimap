/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): Claude-Chat nativ, die Zeile für stdin aus `claudeInput`
 * (`adapters/claude-native/request.ts`, seit cli-aufrufe/16 über den Kodierer `claude`). Aufgezeichnet als JSON; der
 * Test prüft zusätzlich, dass die Zeile genau die kompakte Form dieses Werts mit Zeilenende ist, damit die Aufzeichnung
 * die Bytes des Drahts festhält. Der Chat hat keinen Text aus dem Katalog, darum nur `.en`: Die Sprache ändert nichts.
 */
import { it, expect } from 'vitest'
import { parse } from 'valibot'
import { claudeInput } from '@src/main/adapters/claude-native/request'
import { nativeStart } from '@src/shared/sessions/native-provider'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

const sessionId = '8205d849-41ed-46ae-b51c-d64d21359215'
const config = { cwd: '/projekt', model: 'default', effort: null, profile: 'read-only' }

function line(patch: object) {
  const composed = claudeInput(
    parse(nativeStart, { sessionId, runId: 'lauf', config, references: [], ...patch }),
    new Map([['review', '# Review\nPrüfe jede Änderung gegen das Ticket.']])
  )
  expect(composed?.kind).toBe('stream-json')
  const text = composed!.value
  const value: unknown = JSON.parse(text)
  expect(JSON.stringify(value) + '\n').toBe(text)
  return value
}

it('nur Nutzertext', () => {
  expectGolden('claude-chat/text.en.json', line({ prompt: 'Fasse die Änderungen zusammen.\n--model other' }))
})

it('mit Verweis, Bild und Skill', () => {
  const references = [
    { kind: 'file', entry: 'README.md' },
    { kind: 'lines', entry: 'src/a.ts', from: 2, to: 3 },
    { kind: 'attachment', name: 'bild.png' },
    { kind: 'skill', id: 'review' }
  ]
  const contents = [
    { index: 0, text: '# Projekt\n' },
    { index: 1, text: 'const a = 1\nconst b = 2\n' },
    { index: 2, text: 'data:image/png;base64,iVBORw0KGgo=' }
  ]
  expectGolden('claude-chat/verweis-bild-skill.en.json', line({ prompt: 'Prüfe den Anhang.', references, contents }))
})

it('jede Art von Verweis, in ihrer Reihenfolge', () => {
  const references = [
    { kind: 'file', entry: 'docs/a.md', version: 'v1' },
    { kind: 'quote', text: 'Zitat aus dem Chat' },
    {
      kind: 'review-line',
      sequence: 3,
      entry: 'src/b.ts',
      side: 'diff',
      version: 'abc',
      line: 7,
      text: 'const c = 3'
    },
    { kind: 'attachment', name: 'notiz.txt' },
    { kind: 'attachment', name: 'foto.JPG' },
    { kind: 'glance' },
    { kind: 'attachment', name: 'bild.webp' },
    { kind: 'skill', id: 'review', version: 's1' }
  ]
  const contents = [
    { index: 6, text: 'data:image/webp;base64,UklGRgAAAABXRUJQ' },
    { index: 5, text: 'data:image/png;base64,iVBORw0KGgo=' },
    { index: 4, text: 'data:image/jpeg;base64,/9j/' },
    { index: 3, text: 'Notiz\tmit Tab\n' },
    { index: 0, text: '# A\n' }
  ]
  expectGolden('claude-chat/alle-verweise.en.json', line({ prompt: 'Vergleiche.', references, contents }))
})
