import * as v from 'valibot'
import { beforeEach, expect, it } from 'vitest'
import {
  accessAnnouncement,
  askingWord,
  grantMeta,
  minutesLeft,
  offeredLevels,
  offeredTerms,
  preGrantOptions,
  shownGrants,
  statusWord,
  wordParts
} from '@src/renderer/src/agent-access/access-view'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { agentIdSchema, clientIdSchema } from '@src/shared/agent-api/caller'
import type { WindowGrant, WindowRequest } from '@src/shared/agent-api/access-overview'

const MINUTE = 60_000
const codex = { kind: 'client' as const, clientId: v.parse(clientIdSchema, 'codex') }
const minimap = { kind: 'agent' as const, agentId: v.parse(agentIdSchema, 'minimap') }
const grant = (fields: Partial<WindowGrant>): WindowGrant => ({
  holder: codex,
  name: 'Codex',
  level: 'see',
  until: 'app',
  preGranted: false,
  ...fields
})
const request = (name: string): WindowRequest => ({ holder: codex, name, level: 'see', since: 0 })

beforeEach(() => setLanguage('de'))

it('nennt höchste Stufe zuerst und lässt die Ansicht eigener Agenten weg', () => {
  const grants = [
    grant({ name: 'Codex', level: 'view' }),
    grant({ holder: minimap, name: 'minimap', level: 'view' }),
    grant({ holder: minimap, name: 'minimap', level: 'control' })
  ]
  expect(shownGrants(grants).map(({ name, level }) => [name, level])).toEqual([
    ['minimap', 'control'],
    ['Codex', 'view']
  ])
})

it('Wort der Statusleiste: der stärkste und „+n“; ohne Zugriff nichts', () => {
  expect(statusWord({ grants: [grant({}), grant({ level: 'view', name: 'Gemini' })], requests: [] })).toEqual({
    text: 'Codex sieht mit',
    name: 'Codex',
    more: '+1'
  })
  expect(statusWord({ grants: [grant({ name: 'Gemini', level: 'view' })], requests: [] })?.text).toBe(
    'Gemini liest mit'
  )
  expect(statusWord({ grants: [grant({ holder: minimap, level: 'view' })], requests: [] })).toBeUndefined()
})

it('Anfragen als Wort: der Name bei einer, sonst die Zahl', () => {
  expect(askingWord([])).toBeUndefined()
  expect(askingWord([request('Codex')])).toBe('Codex fragt an')
  expect(askingWord([request('Codex'), request('Gemini'), request('Zed')])).toBe('3 Anfragen')
})

it('Ansage: eine neue Anfrage vor einem neuen Zugriff; Gleiches und das Ende sagen nichts', () => {
  expect(accessAnnouncement({}, { asking: 'Codex fragt an' })).toBe('Codex fragt an')
  expect(accessAnnouncement({}, { asking: 'Codex fragt an', word: 'Gemini liest mit' })).toBe('Codex fragt an')
  expect(accessAnnouncement({ asking: 'Codex fragt an' }, { word: 'Codex liest mit' })).toBe('Codex liest mit')
  expect(accessAnnouncement({ word: 'Codex liest mit' }, { word: 'Codex liest mit' })).toBeUndefined()
  expect(accessAnnouncement({ word: 'Codex liest mit' }, {})).toBeUndefined()
})

it('Teile des Worts: nur der Name kürzt sich, das Verb mit seinem Leerzeichen bleibt', () => {
  expect(wordParts('Codex Desktop fragt an', 'Codex Desktop')).toEqual({
    before: '',
    name: 'Codex Desktop',
    after: ' fragt an'
  })
  expect(wordParts('Zugriff für Codex', 'Codex')).toEqual({ before: 'Zugriff für ', name: 'Codex', after: '' })
  expect(wordParts('3 Anfragen')).toEqual({ before: '', name: '', after: '3 Anfragen' })
  expect(wordParts('Codex liest mit', 'Gemini')).toEqual({ before: '', name: '', after: 'Codex liest mit' })
  expect(wordParts('Codex liest mit', '')).toEqual({ before: '', name: '', after: 'Codex liest mit' })
})

it('Restzeit aufgerundet, mindestens eine Minute; Ordner und Frist unter dem Wort', () => {
  expect(minutesLeft({ until: 'app' }, 0)).toBeUndefined()
  expect(minutesLeft({ until: 14 * MINUTE + 1 }, 0)).toBe(15)
  expect(minutesLeft({ until: 10 }, 20)).toBe(1)
  expect(grantMeta(grant({ until: 12 * MINUTE }), 'nordlicht', 0)).toBe('nordlicht · noch 12 Min.')
  expect(grantMeta(grant({ until: 60 * MINUTE }), 'nordlicht', 0)).toBe('nordlicht · noch 1 Std.')
  expect(grantMeta(grant({}), 'nordlicht', 0)).toBe('nordlicht · bis zum Beenden')
  expect(grantMeta(grant({ preGranted: true }), 'nordlicht', 0)).toBe('nordlicht · vorab erteilt')
  setLanguage('en')
  expect(grantMeta(grant({ until: 5 * MINUTE }), 'x', 0)).toBe('x · 5 min left')
})

it('Karte: Stufen bis zur erbetenen, Frist nur für Sehen und Steuern', () => {
  expect(offeredLevels('control', 'client')).toEqual(['view', 'see', 'control'])
  expect(offeredLevels('view', 'client')).toEqual(['view'])
  expect(offeredLevels('control', 'agent')).toEqual(['see', 'control'])
  expect(offeredLevels('see', 'agent')).toEqual(['see'])
  expect(offeredTerms('view')).toEqual([])
  expect(offeredTerms('see')).toEqual(['15m', '1h', 'app'])
})

it('Vorab erteilt: Clients mit „Aus“, eigene Agenten ohne', () => {
  expect(preGrantOptions('client').map(({ value }) => value)).toEqual(['off', 'view', 'see', 'control'])
  expect(preGrantOptions('agent').map(({ label }) => label)).toEqual(['Ansicht', 'Sehen', 'Steuern'])
})
