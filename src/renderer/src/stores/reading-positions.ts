import { defineStore } from 'pinia'
import { fileOf } from '../frame/content-queries'
import { activePaneOf } from '../frame/view-reducer'
import type { ReadingPosition, View } from '../frame/view-history'
import { useSettingsStore } from './settings'
import { useEnvironmentStore } from './environment'
import { MARKDOWN_POSITION_FILES } from '../../../shared/settings'

interface ModeBinding {
  capture: () => ReadingPosition['source']
  restore: (source: ReadingPosition['source']) => void
}

/** Eine Scrollbewegung verändert nur die Lesestelle. Gespeichert wird beim Verlassen der Darstellung. */
export const useReadingPositionsStore = defineStore('reading-positions', () => {
  const env = useEnvironmentStore()
  const settings = useSettingsStore()
  const modes = new Map<string, ModeBinding>()
  const readers = new Map<string, HTMLElement>()
  const pending = new Map<string, ReadingPosition>()
  const key = (path: string) => JSON.stringify([env.environment?.path, path])

  function bindMode(path: string, binding: ModeBinding) {
    modes.set(path, binding)
    const waiting = pending.get(path)
    if (waiting) restore(waiting)
    return () => {
      if (modes.get(path) === binding) modes.delete(path)
    }
  }

  function capture(view: View): ReadingPosition | undefined {
    const path = fileOf(activePaneOf(view)?.content)
    if (!path) return undefined
    const source = modes.get(path)?.capture()
    if (source) return { path, top: 0, source }
    const reader = readers.get(path)
    return reader ? { path, top: Math.max(0, reader.scrollTop) } : undefined
  }

  function restore(position: ReadingPosition) {
    const binding = modes.get(position.path)
    if (position.source) {
      if (!binding) {
        pending.set(position.path, position)
        return
      }
      pending.delete(position.path)
      binding.restore(position.source)
      return
    }
    const reader = readers.get(position.path)
    if (reader) reader.scrollTop = position.top
    else {
      pending.set(position.path, position)
      binding?.restore(undefined)
    }
  }

  function attach(path: string, reader: HTMLElement) {
    const id = key(path)
    readers.set(path, reader)
    const previous = settings.values.markdownPositions[id] ?? 0
    const target = pending.get(path)?.top ?? previous
    pending.delete(path)
    reader.scrollTop = target
    let top = reader.scrollTop
    const remember = () => {
      top = Math.max(0, reader.scrollTop)
    }
    reader.addEventListener('scroll', remember, { passive: true })
    return () => {
      reader.removeEventListener('scroll', remember)
      if (readers.get(path) !== reader) return
      readers.delete(path)
      if (top === previous) return
      const next = Object.entries(settings.values.markdownPositions).filter(([file]) => file !== id)
      if (top > 0) next.push([id, top])
      settings.set('markdownPositions', Object.fromEntries(next.slice(-MARKDOWN_POSITION_FILES)))
    }
  }

  return { bindMode, attach, capture, restore }
})
