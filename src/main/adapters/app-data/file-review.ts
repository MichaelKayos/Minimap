import { safeParse, type InferOutput } from 'valibot'
import { fileReview, type FileReview, type reviewScope } from '../../../shared/git/file-review'
import { APP_FILES, type AppData } from '../../ports/app-data'

type Scope = InferOutput<typeof reviewScope>
const key = (root: string, scope: Scope) => JSON.stringify([root, scope.ticket, scope.worktree])
const unavailable = { reason: 'unavailable' } as const

/** Nur lokale Lesestände und Kennzeichen, niemals Quelltext oder eine Ticketentscheidung. */
export function fileReviews(data: AppData) {
  const file = APP_FILES.fileReviews
  /** `null` nur, wenn nichts gespeichert ist. Nicht lesbar heißt nicht leer: Sonst überschriebe der nächste Stand die Abnahmen. */
  function read(root: string, scope: Scope): FileReview | null | typeof unavailable {
    const stored = data.readChecked(file)
    if (!stored.ok) return unavailable
    const value = stored.value?.[key(root, scope)]
    if (value === undefined) return null
    const result = safeParse(fileReview, value)
    return result.success ? result.output : unavailable
  }
  return {
    read(root: string, scope: Scope) {
      try {
        return read(root, scope)
      } catch {
        return unavailable
      }
    },
    save(root: string, change: Scope & { state: FileReview }) {
      try {
        if (!data.readChecked(file).ok) return false
        return data.setKey(file, key(root, change), change.state) !== false
      } catch {
        return false
      }
    }
  }
}
