import { describe, expect, it } from 'vitest'
import { sid } from '@tests/fakes/session-id'
import type { GitFileRow } from '@src/renderer/src/git-bar/file-rows'
import {
  discardOutcomeText,
  discardSelection,
  discardSessionsText,
  discardTitle
} from '@src/renderer/src/git-bar/discard-rules'

const row = (path: string, change: GitFileRow['change'] = 'modified'): GitFileRow => {
  const at = path.lastIndexOf('/')
  return {
    key: `w:${path}`,
    path,
    folder: at < 0 ? '' : path.slice(0, at),
    name: at < 0 ? path : path.slice(at + 1),
    change,
    lines: null,
    target: { kind: change === 'untracked' ? 'untracked' : 'unstaged', path, from: null }
  }
}

describe('discard-rules (git-integration/06)', () => {
  it('trennt verfolgte und neue Dateien, dedupliziert Pfade und lässt Konflikte aus', () => {
    const result = discardSelection([
      row('src/a.ts', 'modified'),
      row('src/a.ts', 'modified'),
      row('neu.txt', 'untracked'),
      row('weg.ts', 'deleted'),
      row('konflikt.md', 'conflict')
    ])

    expect(result.tracked).toEqual(['src/a.ts', 'weg.ts'])
    expect(result.untracked).toEqual(['neu.txt'])
    expect(result.rows.map((item) => item.path)).toEqual(['src/a.ts', 'neu.txt', 'weg.ts'])
  })

  it('nennt im Titel bei einer Datei den Dateinamen, bei mehreren die Anzahl (I5)', () => {
    expect(discardTitle([row('src/a.ts')])).toBe('a.ts verwerfen?')
    expect(discardTitle([row('src/a.ts'), row('neu.txt', 'untracked')])).toBe('2 Änderungen verwerfen?')
  })

  it('nennt laufende Sessions im Ordner mit Titel oder Fallback (I4)', () => {
    expect(discardSessionsText([])).toBeUndefined()
    expect(discardSessionsText([{ id: sid('s1'), title: 'Leiste bauen', status: 'running' }])).toBe(
      '1 Session arbeitet in diesem Ordner: Leiste bauen'
    )
    expect(
      discardSessionsText([
        { id: sid('s1'), title: 'Leiste bauen', status: 'running' },
        { id: sid('s2'), title: '  ', status: 'running' }
      ])
    ).toBe('2 Sessions arbeiten in diesem Ordner: Leiste bauen, Unbenannte Session')
  })

  it('zeigt den Grund einer fehlgeschlagenen Aktion als Wort aus gitActions.reasons', () => {
    expect(discardOutcomeText('refused')).toBe('Verwerfen: Abgelehnt')
    expect(discardOutcomeText('failed', 'permission denied')).toBe('Verwerfen: Fehlgeschlagen — permission denied')
  })
})
