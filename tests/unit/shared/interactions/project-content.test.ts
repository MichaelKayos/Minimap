// Ticket 19 (Q66): Projektinhalte kommen als ausgewählte Kopie einer bestimmten Art in eine Custom-Seite. Die Art
// legt fest, welche Dateien sie meint und wie die Kopie im Gast ankommt; ein fremder Pfad bleibt draußen.
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { fileRequestsSchema } from '@src/shared/interactions/file-access'
import { copyTypeOf, isTextCopy, PROJECT_CONTENT_KINDS } from '@src/shared/interactions/project-content'

const accepts = (kind: string, path: string) => v.is(fileRequestsSchema, [{ id: 'x', kind, path, purpose: 'p' }])

describe('Projektinhalte als Kopie (Ticket 19)', () => {
  it.each([
    ['document', 'docs/architecture.md'],
    ['ticket', '.scratch/agent-driven-interactions/issues/19-projekt.md'],
    ['csv', 'fixtures/daten/umsatz.csv'],
    ['json', 'fixtures/daten/plan.json'],
    ['diff', '.scratch/agent-driven-interactions/research/aenderung.diff'],
    ['image', 'docs/assets/board.png'],
    ['research', '.scratch/agent-driven-interactions/research/auswahlseiten/leselast.md'],
    ['answer', '.scratch/agent-driven-interactions/research/antwort.md']
  ])('nimmt %s aus %s an', (kind, path) => {
    expect(accepts(kind, path)).toBe(true)
  })

  it('kennt genau die acht Arten aus Q66', () => {
    expect(PROJECT_CONTENT_KINDS).toEqual(['document', 'ticket', 'csv', 'json', 'diff', 'image', 'research', 'answer'])
  })

  it.each([
    ['ticket', 'docs/plan.md'],
    ['ticket', '.scratch/x/issues/ohne-nummer.md'],
    ['csv', 'daten/umsatz.json'],
    ['image', 'docs/plan.svg'],
    ['diff', 'docs/plan.md'],
    ['document', 'tools/setup.exe']
  ])('lehnt eine Datei ab, die nicht zur Art passt: %s %s', (kind, path) => {
    expect(accepts(kind, path)).toBe(false)
  })

  it.each([
    ['absolut', '/etc/passwd.md'],
    ['Laufwerk', 'C:/Windows/win.md'],
    ['nach oben', '../geheim.md'],
    ['nach oben in der Mitte', 'docs/../../geheim.md'],
    ['Punkt als Name', 'docs/./plan.md'],
    ['Git-Ordner', '.git/config.txt'],
    ['Rückstrich', 'docs\\plan.md'],
    ['leerer Name', 'docs//plan.md'],
    ['Steuerzeichen', 'docs/pl\u0001an.md']
  ])('lehnt einen fremden Pfad ab: %s', (_name, path) => {
    expect(accepts('document', path)).toBe(false)
  })

  it('lehnt eine unbekannte Art ab', () => {
    expect(accepts('secret', 'docs/plan.md')).toBe(false)
  })

  it('ohne Art gelten weiter die Regeln aus Ticket 10', () => {
    expect(v.is(fileRequestsSchema, [{ id: 'x', path: 'docs/plan.json', purpose: 'p' }])).toBe(true)
    expect(v.is(fileRequestsSchema, [{ id: 'x', path: '.scratch/a/issues/01-a.md', purpose: 'p' }])).toBe(false)
  })

  it('liefert Text als Text und Bilder als Bild aus, nie als Seite oder Skript', () => {
    expect(copyTypeOf({ kind: 'document', path: 'docs/a.md' })).toBe('text/markdown; charset=utf-8')
    expect(copyTypeOf({ kind: 'csv', path: 'a.csv' })).toBe('text/csv; charset=utf-8')
    expect(copyTypeOf({ kind: 'diff', path: 'a.patch' })).toBe('text/x-diff; charset=utf-8')
    expect(copyTypeOf({ kind: 'json', path: 'a.json' })).toBe('application/json; charset=utf-8')
    expect(copyTypeOf({ kind: 'image', path: 'a.JPG' })).toBe('image/jpeg')
    expect(copyTypeOf({ path: 'a.js' })).toBe('text/javascript; charset=utf-8')
    expect(isTextCopy({ kind: 'image', path: 'a.png' })).toBe(false)
    expect(isTextCopy({ kind: 'ticket', path: '.scratch/a/issues/01-a.md' })).toBe(true)
    expect(isTextCopy({ path: 'a.json' })).toBe(false)
  })
})
