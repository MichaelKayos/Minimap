import { safeParse } from 'valibot'
import { extraChoices, type ExtraChoice, type ExtraScope } from '../../../shared/workflow/extra-changes'
import { APP_FILES, type AppData } from '../../ports/app-data'

const unavailable = { reason: 'unavailable' } as const

export function extraDecisions(data: AppData) {
  const file = APP_FILES.extraChoices
  const key = (root: string, scope: ExtraScope) =>
    JSON.stringify([root, scope.ticket, scope.worktree, scope.assignment, scope.head])
  /** Nicht lesbar heißt nicht leer: Sonst ginge eine gespeicherte Zustimmung beim nächsten Schreiben verloren. */
  function load(root: string, scope: ExtraScope): ExtraChoice[] | typeof unavailable {
    const stored = data.readChecked(file)
    if (!stored.ok) return unavailable
    const value = stored.value?.[key(root, scope)]
    if (value === undefined) return []
    const parsed = safeParse(extraChoices, value)
    return parsed.success ? parsed.output : unavailable
  }
  function read(root: string, scope: ExtraScope) {
    try {
      return load(root, scope)
    } catch {
      return unavailable
    }
  }
  return {
    read,
    /** Nur die lesbaren Entscheidungen; ein Lesefehler gilt hier als keine Zustimmung. */
    list(root: string, scope: ExtraScope) {
      const result = read(root, scope)
      return 'reason' in result ? [] : result
    },
    choose(root: string, scope: ExtraScope, choice: ExtraChoice) {
      try {
        if (!data.readChecked(file).ok) return false
        // Ein kaputter Eintrag dieses Stands enthält keine verwertbare Entscheidung und wird ersetzt.
        const current = load(root, scope)
        const rest = ('reason' in current ? [] : current).filter(
          (item) => item.path !== choice.path || item.source !== choice.source
        )
        if (choice.decision !== 'clear') rest.push(choice)
        return data.setKey(file, key(root, scope), rest) !== false
      } catch {
        return false
      }
    }
  }
}
