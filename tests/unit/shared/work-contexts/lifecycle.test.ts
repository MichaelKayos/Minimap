import { describe, expect, it } from 'vitest'
import {
  LIFECYCLE_STATES,
  lifecycleActions,
  lifecycleBlocks,
  nextLifecycle,
  sourceDefault,
  sourceMode
} from '@src/shared/work-contexts/lifecycle'
import { linkStatus, validRef } from '@src/shared/work-contexts/links'

describe('Lebenszyklus (Ticket 57)', () => {
  it('pausiert nur aktive Stände und setzt pausierte und abgeschlossene fort', () => {
    expect(nextLifecycle({ state: 'active' }, 'pause')).toEqual({ state: 'paused' })
    expect(nextLifecycle({ state: 'paused' }, 'pause')).toBeUndefined()
    expect(nextLifecycle({ state: 'paused' }, 'resume')).toEqual({ state: 'active' })
    expect(nextLifecycle({ state: 'completed' }, 'resume')).toEqual({ state: 'active' })
    expect(nextLifecycle({ state: 'archived', previous: 'paused' }, 'resume')).toBeUndefined()
  })
  it('schließt aktive und pausierte ab, nicht archivierte', () => {
    expect(nextLifecycle({ state: 'active' }, 'complete')).toEqual({ state: 'completed' })
    expect(nextLifecycle({ state: 'paused' }, 'complete')).toEqual({ state: 'completed' })
    expect(nextLifecycle({ state: 'archived', previous: 'active' }, 'complete')).toBeUndefined()
  })
  it.each(['active', 'paused', 'completed'] as const)(
    'archiviert %s und stellt genau diesen Zustand wieder her',
    (state) => {
      const archived = nextLifecycle({ state }, 'archive')
      expect(archived).toEqual({ state: 'archived', previous: state })
      expect(archived && nextLifecycle(archived, 'restore')).toEqual({ state })
    }
  )
  it('stellt ein Archiv ohne bekannten Vorzustand als aktiv wieder her', () => {
    expect(nextLifecycle({ state: 'archived' }, 'restore')).toEqual({ state: 'active' })
    expect(nextLifecycle({ state: 'active' }, 'restore')).toBeUndefined()
  })
  it('nennt je Zustand nur die geltenden Aktionen', () => {
    expect(lifecycleActions({ state: 'active' })).toEqual(['pause', 'complete', 'archive'])
    expect(lifecycleActions({ state: 'paused' })).toEqual(['resume', 'complete', 'archive'])
    expect(lifecycleActions({ state: 'completed' })).toEqual(['resume', 'archive'])
    expect(lifecycleActions({ state: 'archived' })).toEqual(['restore'])
  })
  it('lässt in der Pause nur den Nutzer schreiben, abgeschlossen und archiviert niemanden', () => {
    expect(lifecycleBlocks('active', 'other')).toBeUndefined()
    expect(lifecycleBlocks('paused', 'user')).toBeUndefined()
    expect(lifecycleBlocks('paused', 'other')).toBe('paused')
    for (const state of ['completed', 'archived'] as const) {
      expect(lifecycleBlocks(state, 'user')).toBe('closed')
      expect(lifecycleBlocks(state, 'other')).toBe('closed')
    }
  })
  it('belegt neue Quellen aktiv dynamisch und sonst fest vor; eine getroffene Wahl bleibt bei jedem Zustand', () => {
    expect(LIFECYCLE_STATES.map(sourceDefault)).toEqual(['dynamic', 'fixed', 'fixed', 'fixed'])
    for (const state of LIFECYCLE_STATES) {
      expect(sourceMode(state, 'dynamic')).toBe('dynamic')
      expect(sourceMode(state, 'fixed')).toBe('fixed')
    }
  })
})

describe('Verknüpfungen (Ticket 57)', () => {
  it('nimmt relative Pfade und Branchnamen, keine Ausbrüche aus der Arbeitskopie', () => {
    expect(validRef('ticket', '.scratch/area/issues/57-x.md')).toBe(true)
    expect(validRef('feature', '.scratch/area')).toBe(true)
    for (const bad of ['../x.md', '/etc/passwd', 'C:/x', 'a\\b', 'a//b', 'a/./b', ''])
      expect(validRef('file', bad)).toBe(false)
    expect(validRef('branch', 'feature/m15-57')).toBe(true)
    for (const bad of ['a b', 'a..b', '-x', 'x.lock', 'x/', 'a~1']) expect(validRef('branch', bad)).toBe(false)
  })
  it('kennzeichnet geänderte und fehlende Dateien', () => {
    expect(linkStatus('v1', 'v1')).toBe('current')
    expect(linkStatus('v1', 'v2')).toBe('changed')
    expect(linkStatus('v1', undefined)).toBe('missing')
    expect(linkStatus(undefined, 'v2')).toBe('unknown')
  })
})
