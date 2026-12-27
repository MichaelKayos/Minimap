import { defineStore } from 'pinia'
import type { HistoryScope } from '../../../shared/git/explore'

interface Position {
  scope: HistoryScope
  query: string
  hash: string | undefined
  pinned: string
  count: number
  scroll: number
}
/** Auswahl und ungespeicherte Konfliktauflösungen nur für die Lebensdauer des Fensters. */
export const useGitCenterPosition = defineStore('git-center-position', () => {
  const positions = new Map<string, Position>()
  type Draft = { before: string; index: string; result: string }
  const drafts = new Map<string, Draft>()
  return {
    conflictDraft: (key: string) => drafts.get(key),
    keepConflict: (key: string, value: Draft) => {
      drafts.set(key, value)
    },
    forgetConflict: (key: string) => {
      drafts.delete(key)
    },
    read: (folder: string) => positions.get(folder),
    save(folder: string, value: Position) {
      if (folder) positions.set(folder, value)
    }
  }
})
