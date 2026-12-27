import { expect, it } from 'vitest'
import { repositoryOf } from '@src/shared/sessions/native-folder-facts'

it('macht aus HTTPS, SSH und der Kurzform dieselbe Webadresse', () => {
  const expected = { name: 'MichaelKayos/Minimap', url: 'https://github.com/MichaelKayos/Minimap' }
  expect(repositoryOf('https://github.com/MichaelKayos/Minimap.git')).toEqual(expected)
  expect(repositoryOf('https://github.com/MichaelKayos/Minimap')).toEqual(expected)
  expect(repositoryOf('git@github.com:MichaelKayos/Minimap.git\n')).toEqual(expected)
  expect(repositoryOf('ssh://git@github.com/MichaelKayos/Minimap.git')).toEqual(expected)
  expect(repositoryOf('ssh://git@GitHub.com:22/MichaelKayos/Minimap')).toEqual(expected)
})

it('nimmt Untergruppen mit und lässt Zugangsdaten weg', () => {
  expect(repositoryOf('https://user:token@gitlab.example.org/gruppe/unter/projekt.git')).toEqual({
    name: 'gruppe/unter/projekt',
    url: 'https://gitlab.example.org/gruppe/unter/projekt'
  })
})

it('ergibt nichts für lokale, unverschlüsselte und seltsame Adressen', () => {
  for (const remote of [
    undefined,
    '',
    '/srv/git/minimap.git',
    'C:\\repos\\minimap',
    'file:///srv/git/minimap.git',
    'http://github.com/a/b',
    'https://github.com/nur-einer',
    'https://github.com/a/../b',
    'git@github.com:a/b c',
    'https://exa mple.com/a/b'
  ])
    expect(repositoryOf(remote)).toBeUndefined()
})

it('ergibt nichts, wenn Name oder Adresse für den Vertrag zu lang wären', () => {
  const long = Array.from({ length: 30 }, (_, index) => 'gruppe' + index + 'abcd').join('/')
  expect(long.length).toBeGreaterThan(300)
  expect(repositoryOf('https://gitlab.example.org/' + long)).toBeUndefined()
  const host = Array.from({ length: 40 }, () => 'a'.repeat(60)).join('.')
  expect(repositoryOf('https://' + host + '/a/b')).toBeUndefined()
  expect(repositoryOf('https://gitlab.example.org/' + long.slice(0, 290).replace(/\/$/, ''))).toBeDefined()
})
