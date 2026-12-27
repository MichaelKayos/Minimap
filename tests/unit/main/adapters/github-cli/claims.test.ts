/** Die Markierungen auf GitHub (workflows/85, ADR 0052): die genauen Aufrufe, die Nummer genau, Unlesbares nie als frei. */
import { describe, expect, it } from 'vitest'
import { fakeGitHubClaims } from '@tests/fakes/github-claims'
import { commitOf } from '@tests/fakes/watched-pulls'

const me = { machineId: 'id-1', machine: '@Büro', at: 1000 }

describe('Anspruch auf GitHub', () => {
  it('schreibt genau ein Tag-Objekt und eine Referenz, ohne Namen und E-Mail des Kontos', async () => {
    const github = fakeGitHubClaims()
    const made = await github.remote().create(12, me)
    expect(made).toMatchObject({ value: { number: 12, content: me } })
    const tag = 'value' in made && made.value.tag
    expect(github.calls).toEqual([
      { method: 'GET', path: 'pulls/12', fields: {} },
      {
        method: 'POST',
        path: 'git/tags',
        fields: {
          tag: 'minimap-claim-pr-12',
          message: '{"version":1,"machineId":"id-1","machine":"@Büro","at":1000}',
          object: commitOf('a'),
          type: 'commit',
          'tagger[name]': 'Minimap',
          'tagger[email]': 'claims@minimap.invalid'
        }
      },
      { method: 'POST', path: 'git/refs', fields: { ref: 'refs/minimap/claims/pr-12', sha: tag } }
    ])
  })

  it('löscht nur die eine Referenz; eine schon gelöschte ist kein Fehler', async () => {
    const github = fakeGitHubClaims()
    github.claim(3, me)
    github.claim(33, me)
    expect(await github.remote().remove(3)).toEqual({ value: true })
    expect(await github.remote().remove(3)).toEqual({ value: true })
    expect(github.writes()).toEqual(Array(2).fill('DELETE git/refs/minimap/claims/pr-3'))
    expect(github.holder(33)).toBe('@Büro')
  })

  it('verwechselt PR 3 nicht mit PR 33', async () => {
    const github = fakeGitHubClaims()
    github.claim(33, me)
    expect(await github.remote().read(3)).toEqual({ value: undefined })
    expect(await github.remote().read(33)).toMatchObject({ value: { number: 33, content: me } })
  })

  it('liest alle über mehrere Seiten, und jedes Tag nur einmal', async () => {
    const github = fakeGitHubClaims()
    for (let number = 1; number <= 130; number++) github.claim(number, me)
    const remote = github.remote()
    const listed = await remote.list()
    expect('value' in listed && listed.value).toHaveLength(130)
    github.calls.splice(0)
    await remote.list()
    expect(github.calls.map(({ path }) => path)).toEqual([
      'git/matching-refs/minimap/claims/pr-?per_page=100&page=1',
      'git/matching-refs/minimap/claims/pr-?per_page=100&page=2'
    ])
  })

  it.each([
    ['kein JSON', 'hallo'],
    ['eine andere Fassung', '{"version":2,"machineId":"id-1","machine":"Büro","at":1}'],
    ['ohne Kennung', '{"version":1,"machine":"Büro","at":1}'],
    ['ein Name mit Umbruch', '{"version":1,"machineId":"id-1","machine":"Bü\\nro","at":1}']
  ])('nennt eine unlesbare Markierung ohne Inhalt, nicht als frei: %s', async (_name, message) => {
    const github = fakeGitHubClaims()
    const tag = github.claim(12, message)
    const remote = github.remote()
    expect(await remote.read(12)).toEqual({ value: { number: 12, tag, content: undefined } })
    await remote.read(12)
    expect(github.calls.filter(({ path }) => path.startsWith('git/tags/'))).toHaveLength(1)
  })

  it('nennt eine Referenz auf etwas anderes als ein Tag ebenso', async () => {
    const github = fakeGitHubClaims()
    const tag = github.claim(12, me, 'commit')
    expect(await github.remote().read(12)).toEqual({ value: { number: 12, tag, content: undefined } })
  })

  it('liest nichts halb: Scheitert ein Tag, scheitert das Lesen', async () => {
    const github = fakeGitHubClaims()
    github.claim(12, me)
    github.world.fails = ({ path }) => (path.startsWith('git/tags/') ? 'offline' : undefined)
    expect(await github.remote().list()).toEqual({ reason: 'offline' })
  })

  it('hält ein unsichtbares Repository nicht für frei', async () => {
    const github = fakeGitHubClaims()
    github.world.fails = () => 'hidden'
    expect(await github.remote().read(12)).toEqual({ reason: 'unavailable' })
  })
})
