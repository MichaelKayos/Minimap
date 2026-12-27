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
      const current = data.read(file)
      if (!current.ok) return undefined
      return (id, version) => {
        const proof = v.safeParse(reviewReference, current.value?.[JSON.stringify([root, id])])
        return proof.success && proof.output.id === id && proof.output.version === version
      }
    },
    confirm(root, id, version) {
      const key = JSON.stringify([root, id])
      const current = data.read(file)
      if (!current.ok) return false
      if (version === undefined && current.value?.[key] === undefined) return true
      return data.setKey(file, key, version === undefined ? undefined : { id, version }).ok
    }
  }
}
