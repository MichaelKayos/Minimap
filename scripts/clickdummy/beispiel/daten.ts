/**
 * Die eigenen Daten des Beispiels: andere zuletzt geöffnete Ordner als in tests/web/sample-data.ts, dazu die Randfälle
 * und die Lastdaten (user-interface/15).
 */
import { contract } from '@src/shared/contract'
import type { RecentEnvironment } from '@src/shared/environment'
import type { SessionOverviews } from '@src/shared/session'
import type { ClickdummyData, EdgeCase } from '@clickdummy/kit'

export const beispielOrte: RecentEnvironment[] = [
  { name: 'Leuchtturm', path: '/beispiel/leuchtturm', openedAt: Date.UTC(2026, 11, 16, 9, 0) },
  { name: 'Hafenkante', path: '/beispiel/hafenkante', openedAt: Date.UTC(2026, 11, 12, 14, 0) },
  { name: 'Dünenweg', path: '/beispiel/duenenweg', openedAt: Date.UTC(2026, 10, 30, 8, 0) }
]

/** Orte mit ihren Übersichten; ersetzt beide Antworten zusammen, damit sie zueinander passen. */
const orte =
  (places: RecentEnvironment[], overviews: SessionOverviews): ClickdummyData =>
  ({ answer }) => {
    answer(contract.environments.recent, () => places)
    answer(contract.sessions.overviews, () => overviews)
  }

export const beispielDaten: ClickdummyData = orte(beispielOrte, {
  '/beispiel/leuchtturm': { count: 3, status: 'needs-you' },
  '/beispiel/hafenkante': { count: 1, status: 'running' },
  '/beispiel/duenenweg': { count: 0 }
})

/** Sechzig Orte, damit Größenprobleme der Liste früh auffallen. */
const lastOrte: RecentEnvironment[] = Array.from({ length: 60 }, (_, index) => ({
  name: `Ort ${String(index + 1).padStart(2, '0')}`,
  path: `/last/ort-${index + 1}`,
  openedAt: Date.UTC(2026, 11, 16) - index * 36e5
}))

export const lastDaten: ClickdummyData = orte(
  lastOrte,
  Object.fromEntries(
    lastOrte.map(({ path }, index) => [
      path,
      index % 7 === 0 ? { count: 2, status: 'needs-you' } : { count: index % 3, status: 'running' }
    ])
  )
)

export const langerName = 'Ein sehr langer Ordnername, der in keiner Karte Platz findet und umbrechen oder kürzen muss'

export const beispielRandfaelle: Record<string, EdgeCase> = {
  'lange-namen': {
    label: 'Sehr lange Namen',
    data: orte(
      [{ name: langerName, path: `/beispiel/${'tief/'.repeat(12)}ordner`, openedAt: Date.UTC(2026, 11, 16) }],
      {}
    )
  },
  'keine-orte': { label: 'Noch kein Ordner geöffnet', data: orte([], {}) }
}
