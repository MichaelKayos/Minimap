import { describe, expect, it, vi } from 'vitest'
import { listProfiles, readProfile } from '@src/shared/agent-profiles/read'

// geteilte-domaene/13: Das Projekt-Kit liest und listet Profile mit denselben Funktionen wie die App, ohne Ordner
// und ohne Port.
const LIMIT = 65_536
const profile = (id: string, more = ''): string => `---\nschema_version: 1\nid: ${id}\nname: Prüfung\n---\n${more}`
const bytes = (text: string): number => Buffer.byteLength(text, 'utf8')
const filled = (letter: string, size: number): string => {
  const head = profile('reviewer')
  const body = letter.repeat(Math.floor((size - bytes(head)) / bytes(letter)))
  return head + body + 'a'.repeat(size - bytes(head) - bytes(body))
}

describe('Grenze von 64 KiB', () => {
  it.each(['a', 'ä', '🙂'])('zählt Bytes in UTF-8, nicht Zeichen: Text aus „%s“', (letter) => {
    const below = filled(letter, LIMIT)
    const above = filled(letter, LIMIT + 1)
    expect([bytes(below), bytes(above)]).toEqual([LIMIT, LIMIT + 1])
    expect(readProfile(below)).toMatchObject({ id: 'reviewer' })
    expect(readProfile(above)).toEqual({ reason: 'too-large' })
  })
})

describe('listProfiles', () => {
  const texts: Record<string, string> = {
    'zeta.md': profile('zeta'),
    'alpha.md': profile('alpha', 'Prüft.'),
    'kopie.md': profile('alpha'),
    'ohne-kopf.md': 'Nur Text',
    'neuer.md': profile('neuer').replace('schema_version: 1', 'schema_version: 9'),
    'ohne-namen.md': profile('ohne-namen').replace('name: Prüfung', 'name: ""'),
    'gross.md': profile('gross', 'ä'.repeat(LIMIT / 2)),
    'README.md': profile('readme'),
    '.versteckt.md': profile('versteckt'),
    'notiz.txt': 'Kein Profil'
  }
  const textOf = (file: string): { text: string } => ({ text: texts[file] ?? '' })
  const listed = [
    { file: 'README.md', reason: 'id-mismatch' },
    { file: 'alpha.md', profile: expect.objectContaining({ id: 'alpha', name: 'Prüfung', body: 'Prüft.' }) },
    { file: 'gross.md', reason: 'too-large' },
    { file: 'kopie.md', reason: 'id-mismatch' },
    { file: 'neuer.md', reason: 'unsupported-version' },
    { file: 'ohne-kopf.md', reason: 'invalid-frontmatter' },
    { file: 'ohne-namen.md', reason: 'invalid-fields' },
    { file: 'zeta.md', profile: expect.objectContaining({ id: 'zeta' }) }
  ]

  it('gibt je Datei das Profil oder den Grund, nach Namen sortiert, gleich in welcher Reihenfolge der Ordner sie nennt', () => {
    const names = Object.keys(texts)
    expect(listProfiles(names, textOf)).toEqual(listed)
    expect(listProfiles(names.toReversed(), textOf)).toEqual(listed)
  })

  it('reicht den Grund des Lesers durch und öffnet nur Dateien, deren Name eine ID ist', () => {
    const missing = vi.fn(() => ({ reason: 'missing' as const }))
    expect(listProfiles(['weg.md', 'README.md', 'notiz.txt'], missing)).toEqual([
      { file: 'README.md', reason: 'id-mismatch' },
      { file: 'weg.md', reason: 'missing' }
    ])
    expect(missing.mock.calls).toEqual([['weg.md']])
  })
})
