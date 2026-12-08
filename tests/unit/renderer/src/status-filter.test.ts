import { computed, nextTick, shallowRef } from 'vue'
import { describe, expect, it } from 'vitest'
import { session } from '../../builders'
import type { Session } from '../../../../src/shared/session'
import {
  clearsFilterOn,
  countDisabled,
  countsShown,
  countTitle,
  filterAfterCounts,
  isFilteredOut,
  isStateKnown,
  statusCounts,
  toggledFilter,
  useStatusFilter,
  type StatusCount
} from '../../../../src/renderer/src/status-filter'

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
  it('ein Klick filtert, ein zweiter hebt auf, ein anderer wechselt', () => {
    expect(toggledFilter(undefined, 'free')).toBe('free')
    expect(toggledFilter('free', 'free')).toBeUndefined()
    expect(toggledFilter('free', 'running')).toBe('running')
  })

  it('hat keine Session mehr den Status, gilt der Filter nicht mehr', () => {
    const counts: StatusCount[] = [{ status: 'free', count: 0 }, { status: 'running', count: 2 }]
    expect(filterAfterCounts('free', counts)).toBeUndefined()
    expect(filterAfterCounts('running', counts)).toBe('running')
    expect(filterAfterCounts(undefined, counts)).toBeUndefined()
    expect(filterAfterCounts('needs-you', counts)).toBeUndefined()
    expect(filterAfterCounts('free', [{ status: 'free', count: undefined }])).toBeUndefined()
  })

  it('blendet andere Status aus; eine neue Session ohne Status bleibt sichtbar', () => {
    expect(isFilteredOut(undefined, busy)).toBe(false)
    expect(isFilteredOut('running', busy)).toBe(false)
    expect(isFilteredOut('needs-you', busy)).toBe(true)
    expect(isFilteredOut('needs-you', {})).toBe(false)
  })

  it('ein Zähler ohne Sessions ist aus, außer er hebt seinen Filter auf', () => {
    expect(countDisabled(undefined, { status: 'free', count: 0 })).toBe(true)
    expect(countDisabled(undefined, { status: 'free', count: undefined })).toBe(true)
    expect(countDisabled('free', { status: 'free', count: 0 })).toBe(false)
    expect(countDisabled('running', { status: 'free', count: 3 })).toBe(false)
  })

  it('„braucht dich“ nennt im Tooltip das Kürzel zur nächsten', () => {
    expect(countTitle('needs-you', 'Ctrl+Shift+A')).toBe(
      'Nur diese zeigen, noch einmal klicken für alle. Nächste, die dich braucht: Ctrl+Shift+A')
    expect(countTitle('free', 'Ctrl+Shift+A')).toBe('Nur diese zeigen, noch einmal klicken für alle')
  })

  it('Esc hebt nur einen gesetzten Filter auf, und nur, wenn niemand Esc schon nahm', () => {
    expect(clearsFilterOn({ key: 'Escape', defaultPrevented: false }, 'free')).toBe(true)
    expect(clearsFilterOn({ key: 'Escape', defaultPrevented: false }, undefined)).toBe(false)
    expect(clearsFilterOn({ key: 'Escape', defaultPrevented: true }, 'free')).toBe(false)
    expect(clearsFilterOn({ key: 'Enter', defaultPrevented: false }, 'free')).toBe(false)
  })
})

describe('useStatusFilter', () => {
  function setup(initial: Session[]) {
    const sessions = shallowRef(initial)
    const counts = computed(() => statusCounts(sessions.value, sessions.value))
    return { filter: useStatusFilter(() => counts.value), sessions }
  }

  it('Klick, zweiter Klick, „Alle zeigen“ sagt, welcher Filter es war', () => {
    const { filter } = setup([review, busy])
    filter.toggle('needs-you')
    expect(filter.filter.value).toBe('needs-you')
    expect(filter.filteredOut(busy)).toBe(true)
    expect(filter.filteredOut(review)).toBe(false)
    filter.toggle('needs-you')
    expect(filter.filter.value).toBeUndefined()
    filter.toggle('running')
    expect(filter.clear()).toBe('running')
    expect(filter.filter.value).toBeUndefined()
    expect(filter.clear()).toBeUndefined()
  })

  it('hebt sich auf, sobald keine Session mehr den Status hat, sonst bleibt er', async () => {
    const { filter, sessions } = setup([review, busy])
    filter.toggle('needs-you')
    sessions.value = [review, busy, idle]
    await nextTick()
    expect(filter.filter.value).toBe('needs-you')
    sessions.value = [busy, idle]
    await nextTick()
    expect(filter.filter.value).toBeUndefined()
  })
})
