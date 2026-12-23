import * as v from 'valibot'
import { asObject } from '../../../shared/util/as-object'
import { recentItemSchema, withOpened, type RecentItem } from '../../../shared/recent-items'
import { APP_FILES, type AppData, type AppFile } from '../../ports/app-data'
import type { Recents, StoredEntry } from '../../ports/recents'

/** Gespeichert, wie das Öffnen ihn aufgelöst hat (`realpath` in `open-environment.ts`): ein voller Pfad. */
const storedEntrySchema = v.object({ path: v.pipe(v.string(), v.brand('AbsolutePath')), openedAt: v.number() })

function entriesOf(stored: unknown): StoredEntry[] {
  const entries = asObject(stored)['entries']
  if (!Array.isArray(entries)) return []
  return entries.flatMap((entry) => {
    const parsed = v.safeParse(storedEntrySchema, entry)
    return parsed.success ? [parsed.output] : []
  })
}

/** So viele Ordner behält die Datei; die am längsten unbenutzten fallen heraus. */
export const RECENT_FOLDERS = 50

function itemsOf(stored: unknown): RecentItem[] {
  if (!Array.isArray(stored)) return []
  return stored
    .flatMap((item) => {
      const parsed = v.safeParse(recentItemSchema, item)
      return parsed.success ? [parsed.output] : []
    })
    .sort((a, b) => b.openedAt - a.openedAt)
}

const newestOf = (items: readonly RecentItem[]): number => items[0]?.openedAt ?? 0

function update(data: AppData, file: AppFile, change: (raw: unknown) => unknown) {
  try {
    let accepted = false
    data.update(file, (raw) => {
      accepted = true
      return change(raw)
    })
    return accepted ? ({ value: true } as const) : ({ reason: 'unsupported-version' } as const)
  } catch {
    return { reason: 'io' } as const
  }
}

export function jsonRecents(data: AppData): Recents {
  const environments = APP_FILES.environments
  return {
    environments: {
      list() {
        try {
          return { value: entriesOf(data.read(environments)) }
        } catch {
          return { reason: 'io' }
        }
      },
      remember(path, openedAt) {
        return update(data, environments, (current) => ({
          entries: [{ path, openedAt }, ...entriesOf(current).filter((entry) => entry.path !== path)]
        }))
      },
      forget(path) {
        // Einen unbekannten Pfad auch bei beschädigter Datei unangetastet lassen.
        const listed = this.list()
        if ('reason' in listed) return listed
        if (!listed.value.some((entry) => entry.path === path)) return { value: undefined }
        let removed: StoredEntry | undefined
        const result = update(data, environments, (current) => {
          const entries = entriesOf(current)
          removed = entries.find((entry) => entry.path === path)
          return removed && { entries: entries.filter((entry) => entry.path !== path) }
        })
        return result.reason ? { reason: result.reason } : { value: removed }
      },
      restore(entry) {
        return update(data, environments, (current) => {
          const entries = entriesOf(current)
          if (entries.some((item) => item.path === entry.path)) return undefined
          return { entries: [...entries, { path: entry.path, openedAt: entry.openedAt }] }
        })
      }
    },
    items: {
      list(environment) {
        try {
          return itemsOf(asObject(data.read(APP_FILES.recentItems))[environment])
        } catch {
          return []
        }
      },
      remember(environment, opened, now) {
        return update(data, APP_FILES.recentItems, (current) => {
          const all = asObject(current)
          const items = withOpened(itemsOf(all[environment]), { kind: opened.kind, id: opened.id, openedAt: now })
          const folders = Object.entries(all)
            .filter(([path]) => path !== environment)
            .map(([path, stored]) => [path, itemsOf(stored)] as const)
            .filter(([, list]) => list.length)
            .sort(([, a], [, b]) => newestOf(b) - newestOf(a))
            .slice(0, RECENT_FOLDERS - 1)
          return Object.fromEntries([[environment, items], ...folders])
        })
      }
    }
  }
}
