import { describe, expect, it } from 'vitest'
import { causeWord, refusalWord, ticketSections } from '@src/renderer/src/autopilot/autopilot-view'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import type { AutopilotView } from '@src/shared/autopilot/runs'
import { messages } from '@src/shared/i18n/current'
import type { FailedStart } from '@src/shared/autopilot/watch'

/** Gründe gescheiterter Starts als Wort aus dem Katalog (Q78), Ablehnungen von „Erneut starten“ (Q75, Q77). */

const path = '.scratch/alpha/issues/02-t.md'
const failed = (fields: Partial<FailedStart> = {}): FailedStart => ({
  ticket: path,
  reason: 'start-failed',
  at: 5,
  ...fields
})

describe('causeWord', () => {
  it('nennt jeden Grund als Wort, nie als Kennung', () => {
    setLanguage('de')
    expect(causeWord(failed({ reason: 'no-template' }))).toBe('keine passende Vorlage')
    expect(causeWord(failed({ reason: 'wrong-type' }))).toBe('weder Aufgabe noch Bug')
    expect(causeWord(failed({ reason: 'no-move' }))).toBe('Ticket rückt nicht weiter')
    expect(causeWord(failed({ reason: 'link-failed' }))).toBe('Eintrag ins Ticket gescheitert')
    expect(causeWord(failed({ reason: 'worktree-missing' }))).toBe('Worktree fehlt')
  })

  it('ist genauer, wo der Start mehr weiß: Grund von Git, Zustimmung, Vertrauen, nicht gefunden', () => {
    setLanguage('de')
    expect(causeWord(failed({ reason: 'worktree-failed', worktreeReason: 'exists' }))).toBe('kein freier Name')
    expect(causeWord(failed({ reason: 'worktree-failed' }))).toBe('Worktree nicht angelegt')
    expect(causeWord(failed({ reason: 'prepare-failed', failure: 'setup-approval' }))).toBe('Befehle nicht zugelassen')
    expect(causeWord(failed({ reason: 'prepare-failed', failure: 'preparation-failed' }))).toBe('Einrichten scheiterte')
    expect(causeWord(failed({ failure: 'workspace-trust' }))).toBe('Ordner nicht vertraut')
    expect(causeWord(failed({ failure: 'cli-failed', launched: true }))).toBe('Session nicht gefunden')
    expect(causeWord(failed({ failure: 'cli-failed' }))).toBe('Claude startete nicht')
  })

  it('auf Englisch', () => {
    setLanguage('en')
    expect(causeWord(failed({ reason: 'no-template' }))).toBe('no compatible template')
    expect(causeWord(failed({ reason: 'worktree-failed', worktreeReason: 'exit' }))).toBe('Git refused')
    setLanguage('de')
  })
})

describe('Hängengeblieben mit Ursache (Q78)', () => {
  it('die Zeile trägt die Ursache als Wort, die Ausgabe bleibt die des Schritts', () => {
    setLanguage('de')
    const view: AutopilotView = {
      known: true,
      on: true,
      concurrency: 1,
      running: 0,
      trigger: { kind: 'set', column: 'ready' },
      starting: [],
      pickable: [],
      held: [],
      claimed: [],
      stuck: [{ ticket: path, failed: failed({ reason: 'prepare-failed', output: 'npm ERR!' }) }],
      runs: []
    }
    expect(ticketSections(view, [], []).stuck).toEqual([
      expect.objectContaining({ result: 'prepare-failed', cause: 'Einrichten scheiterte', output: 'npm ERR!' })
    ])
  })
})

describe('Freigegebene Entscheidung ging nicht hinaus (cli-aufrufe/53)', () => {
  const view = (result: 'needs-you' | 'stuck' | 'check-red', stuck: AutopilotView['stuck'] = []): AutopilotView => ({
    known: true,
    on: true,
    concurrency: 1,
    running: 0,
    trigger: { kind: 'set', column: 'ready' },
    starting: [],
    pickable: [],
    held: [],
    claimed: [],
    stuck,
    runs: [{ ticket: path, start: 1, result, failure: 'flag-unknown', ...(result !== 'needs-you' && { end: 2 }) }]
  })

  it('der Grund steht als Wort in Arbeit und danach unter Hängengeblieben', () => {
    setLanguage('de')
    const word = messages().failures.refusals['flag-unknown']
    expect(ticketSections(view('needs-you'), [], []).working).toEqual([expect.objectContaining({ cause: word })])
    expect(ticketSections(view('stuck', [{ ticket: path }]), [], []).stuck[0]?.cause).toBe(word)
  })

  it('ein Fehlstart nennt seine eigene Ursache, ein roter Check keine', () => {
    setLanguage('de')
    const again = [{ ticket: path, failed: failed({ reason: 'no-move' }) }]
    expect(ticketSections(view('stuck', again), [], []).stuck[0]?.cause).toBe('Ticket rückt nicht weiter')
    expect(ticketSections(view('check-red', [{ ticket: path }]), [], []).stuck[0]?.cause).toBeUndefined()
  })
})

describe('refusalWord (Q75, Q77)', () => {
  it('unbekannter Status und fehlender Worktree-Ordner sind Ablehnungen mit Wort', () => {
    expect(refusalWord({ reason: 'unknown' })).toBe('unknown')
    expect(refusalWord({ reason: 'worktree-missing' })).toBe('worktree-missing')
    expect(refusalWord({ reason: 'diverged' })).toBe('diverged')
    expect(refusalWord({ reason: 'link-failed' })).toBeUndefined()
  })
})
