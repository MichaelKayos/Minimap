import * as v from 'valibot'
import { reviewReference } from '../../../shared/review-notes'
import type { EditorProfile } from '../../ports/editor-profile'
import { APP_FILES, type AppData } from '../../ports/app-data'
import { readMarkdownDraft, writeMarkdownDraft } from './markdown-drafts'
import { filesOf } from './markdown-history'

export function jsonEditor(data: AppData): EditorProfile {
  const file = APP_FILES.reviewCompletions
  return {
    history: (root) => filesOf(data, root),
    readDraft: (root, path) => readMarkdownDraft(data, root, path),
    writeDraft: (root, change) => writeMarkdownDraft(data, root, change),
    confirmations(root) {
      const current = data.inspect(file)
      if (current.kind === 'unavailable') return undefined
      return (id, version) => {
        if (current.kind !== 'read') return false
        const proof = v.safeParse(reviewReference, current.value[JSON.stringify([root, id])])
        return proof.success && proof.output.id === id && proof.output.version === version
      }
    },
    confirm(root, id, version) {
      const key = JSON.stringify([root, id])
      const current = data.inspect(file)
      if (current.kind === 'unavailable') return false
      if (version === undefined && (current.kind !== 'read' || current.value[key] === undefined)) return true
      try {
        return data.setKey(file, key, version === undefined ? undefined : { id, version }) !== false
      } catch {
        return false
      }
    }
  }
}
