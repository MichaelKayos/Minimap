/** Die späten Plätze des Zusammenbaus (prozesse-und-zusammenbau/03): Ein zu früher Aufruf nennt den Teil, der fehlt. */
import { expect, it } from 'vitest'
import { lateParts, type LateParts } from '@src/main/app/phases/late-parts'

// Als `Record`: Ein neuer Platz ohne Zeile hier übersetzt nicht.
const names: Record<keyof LateParts, true> = {
  windows: true,
  events: true,
  agentApi: true,
  opener: true,
  runtimes: true,
  git: true,
  sessions: true,
  nativeSessions: true,
  actions: true,
  costs: true,
  autopilot: true,
  claudeStatus: true,
  historyGuard: true,
  hosted: true,
  quitting: true,
  menu: true
}

it.each(Object.keys(names) as (keyof LateParts)[])('ein früher Aufruf von %s scheitert mit dem Namen', (name) => {
  expect(() => lateParts().get(name)).toThrow(`compose: not ready: ${name}`)
})

it('gibt nach dem Eintragen genau diesen Teil, auch durch einen Rückruf von vorher', () => {
  const late = lateParts()
  const later = () => late.get('events')
  const events: LateParts['events'] = { publish: () => {} }
  late.bind({ events })
  expect(later()).toBe(events)
  expect(() => late.get('quitting')).toThrow('compose: not ready: quitting')
})
