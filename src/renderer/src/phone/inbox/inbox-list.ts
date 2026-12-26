/** Die Unterhaltungen der Inbox geordnet: was dich braucht zuerst, sonst das Jüngste oben. */
import type { RemoteInboxRow } from '../../../../shared/remote/inbox'

/** Was im Archiv liegt, wartet auf niemanden mehr. */
export const needsYou = ({ asks, archived }: RemoteInboxRow): boolean => !!asks && !archived

type Group = { kind: 'needsYou' | 'chats' | 'archived'; rows: RemoteInboxRow[] }

/** `archive`: das Archiv statt der laufenden. Leere Gruppen fehlen. */
export function inboxGroups(rows: readonly RemoteInboxRow[], archive: boolean): Group[] {
  const sorted = rows.filter(({ archived }) => !!archived === archive).toSorted((a, b) => a.quietMs - b.quietMs)
  const groups: Group[] = archive
    ? [{ kind: 'archived', rows: sorted }]
    : [
        { kind: 'needsYou', rows: sorted.filter(needsYou) },
        { kind: 'chats', rows: sorted.filter((row) => !needsYou(row)) }
      ]
  return groups.filter((group) => group.rows.length)
}
