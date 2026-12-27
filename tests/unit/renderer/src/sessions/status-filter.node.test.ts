import { describe, expect, it } from 'vitest'
import type { Session } from '@src/shared/session'
import { session } from '../../../builders'
import {
  clearsFilterOn,
  countDisabled,
  countsShown,
  countTitle,
  isFilteredOut,
  isStateKnown,
  pickedStatus,
  statusCounts
} from '@src/renderer/src/sessions/status-filter'

const review = session({ id: 'a', status: 'needs-you', location: 'background' })
const busy = session({ id: 'b', status: 'running', location: 'background' })
const idle = session({ id: 'c', status: 'free', location: 'terminal' })
const idle2 = session({ id: 'd', status: 'free', location: 'background' })

describe('isStateKnown', () => {
  it('ohne Liste unbekannt, eine leere Liste ist bekannt', () => {
    expect(isStateKnown(undefined)).toBe(false)
    expect(isStateKnown([])).toBe(true)
  })

  it('ohne gelungene Abfrage fehlen Status und Ort; den Ort „App“ kennt die App selbst', () => {
    expect(isStateKnown([session(), session({ location: 'app' })])).toBe(false)
    expect(isStateKnown([session({ location: 'terminal' })])).toBe(true)
    expect(isStateKnown([session({ status: 'ended' })])).toBe(true)
  })
})

describe('statusCounts', () => {
  it('zählt je Status im Raster, ohne „beendet“, in der Folge der Status', () => {
    const inRaster = [review, busy, idle, idle2]
    expect(statusCounts(inRaster, inRaster)).toEqual([
      { status: 'needs-you', count: 1 },
      { status: 'free', count: 2 },
      { status: 'running', count: 1 }
    ])
  })

  it('auch archivierte zeigen, dass die Abfrage gelang; gezählt wird nur das Raster', () => {
    const archived = session({ id: 'x', status: 'free', archived: true })
    const counts = statusCounts([archived, session({ id: 'y' })], [session({ id: 'y' })])
    expect(counts.every(({ count }) => count === 0)).toBe(true)
  })

  it('mit Filter zählt sie nur passende Sessions, den Stand prüft sie an allen (app-rahmen/74)', () => {
    const codex = session({ id: 'e', status: 'free', location: 'background', providerId: 'codex', kind: 'native' })
    const inRaster = [review, busy, idle, codex]
    const onlyCodex = (one: Session) => one.providerId === 'codex'
    expect(statusCounts(inRaster, inRaster, onlyCodex)).toEqual([
      { status: 'needs-you', count: 0 },
      { status: 'free', count: 1 },
      { status: 'running', count: 0 }
    ])
    expect(statusCounts([session()], [session()], onlyCodex).every(({ count }) => count === undefined)).toBe(true)
  })

  it('ohne bekannten Stand ohne Zahl', () => {
    expect(statusCounts([session()], [session()]).every(({ count }) => count === undefined)).toBe(true)
    expect(statusCounts(undefined, undefined).every(({ count }) => count === undefined)).toBe(true)
  })
})

describe('countsShown', () => {
  const known = statusCounts([review], [review])
  it('nur mit Sessions im Raster und bekanntem Stand (L7)', () => {
    expect(countsShown([review], known)).toBe(true)
    expect(countsShown([], statusCounts([], []))).toBe(false)
    expect(countsShown(undefined, known)).toBe(false)
    expect(countsShown([session()], statusCounts([session()], [session()]))).toBe(false)
  })
})

describe('Filter', () => {
  it('ein Klick setzt genau diesen Status, ein zweiter hebt ihn auf (Entscheidung 18)', () => {
    expect(pickedStatus([], 'free')).toEqual(['free'])
    expect(pickedStatus(['free'], 'free')).toEqual([])
    expect(pickedStatus(['free'], 'running')).toEqual(['running'])
    // Aus dem Menü mehrere gewählt: Jeder Zähler setzt genau seinen Status, auch ein gewählter.
    expect(pickedStatus(['needs-you', 'running'], 'running')).toEqual(['running'])
    expect(pickedStatus(['needs-you', 'running'], 'needs-you')).toEqual(['needs-you'])
    expect(pickedStatus(['needs-you', 'running'], 'free')).toEqual(['free'])
  })

  it('blendet andere Status aus; eine neue Session ohne Status bleibt sichtbar', () => {
    expect(isFilteredOut([], busy)).toBe(false)
    expect(isFilteredOut(['running'], busy)).toBe(false)
    expect(isFilteredOut(['needs-you', 'running'], busy)).toBe(false)
    expect(isFilteredOut(['needs-you'], busy)).toBe(true)
    expect(isFilteredOut(['needs-you'], {})).toBe(false)
  })

  it('ein Zähler ohne Sessions ist aus, außer er hebt seinen Filter auf', () => {
    expect(countDisabled([], { status: 'free', count: 0 })).toBe(true)
    expect(countDisabled([], { status: 'free', count: undefined })).toBe(true)
    expect(countDisabled(['free'], { status: 'free', count: 0 })).toBe(false)
    expect(countDisabled(['running'], { status: 'free', count: 3 })).toBe(false)
  })

  it('„braucht dich“ nennt im Tooltip das Kürzel zur nächsten', () => {
    expect(countTitle('needs-you', 'Ctrl+Shift+A')).toBe(
      'Nur diese zeigen, noch einmal klicken für alle. Nächste, die dich braucht: Ctrl+Shift+A'
    )
    expect(countTitle('free', 'Ctrl+Shift+A')).toBe('Nur diese zeigen, noch einmal klicken für alle')
  })

  it('Esc hebt nur einen gesetzten Filter auf, und nur, wenn niemand Esc schon nahm', () => {
    expect(clearsFilterOn({ key: 'Escape', defaultPrevented: false }, ['free'])).toBe(true)
    expect(clearsFilterOn({ key: 'Escape', defaultPrevented: false }, [])).toBe(false)
    expect(clearsFilterOn({ key: 'Escape', defaultPrevented: true }, ['free'])).toBe(false)
    expect(clearsFilterOn({ key: 'Enter', defaultPrevented: false }, ['free'])).toBe(false)
  })
})
