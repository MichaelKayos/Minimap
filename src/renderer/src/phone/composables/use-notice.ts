/**
 * Der Tipp auf eine Meldung: Die Seite geht zu der Session dem Pull Request oder der Unterhaltung, die sie auslöste. Ist sie offen, sagt es
 * ihr der Service Worker, sonst steht es in der Adresse, mit der er sie öffnet.
 */
import { onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import type { RemoteRow } from '../../../../shared/remote'
import type { RemoteInboxRow } from '../../../../shared/remote/inbox'
import type { RemotePull } from '../../../../shared/remote/pulls'
import { noticeIn, type NoticeTarget } from '../notice'

interface Notice {
  rows: Readonly<Ref<readonly RemoteRow[] | undefined>>
  pulls: Readonly<Ref<readonly RemotePull[] | undefined>>
  letters: Readonly<Ref<readonly RemoteInboxRow[] | undefined>>
  /** Lädt die Liste der Pull Requests, die es nur in ihrem Reiter gibt. */
  showPulls: () => void
  openSession: (row: RemoteRow) => void
  openPull: (pull: RemotePull) => void
  openInbox: (row: RemoteInboxRow) => void
}

/** Öffnet die Zeile `id`; ohne Liste ist noch offen, ob es sie gibt. */
function opening<Row extends { id: string }>(
  list: readonly Row[] | undefined,
  id: string,
  open: (row: Row) => void
): (() => void) | undefined {
  if (!list) return undefined
  const row = list.find((one) => one.id === id)
  return () => row && open(row)
}

export function useNotice({ rows, pulls, letters, showPulls, openSession, openPull, openInbox }: Notice): void {
  const wanted = shallowRef<NoticeTarget>()
  function take(text: unknown): void {
    const target = noticeIn(text)
    if (!target) return
    wanted.value = target
    if (target.kind === 'pull') showPulls()
  }
  /** Was es nicht mehr gibt, öffnet nichts. */
  watch([wanted, rows, pulls, letters], ([target]) => {
    if (!target) return
    const open = {
      session: opening(rows.value, target.id, openSession),
      pull: opening(pulls.value, target.id, openPull),
      inbox: opening(letters.value, target.id, openInbox)
    }[target.kind]
    if (!open) return
    wanted.value = undefined
    open()
  })
  const heard = ({ data }: MessageEvent<unknown>): void => {
    if (data && typeof data === 'object' && 'open' in data) take(data.open)
  }
  // Ohne vertrauenswürdiges Zertifikat gibt es keinen Service Worker und keine Meldungen.
  const worker = 'serviceWorker' in navigator ? navigator.serviceWorker : undefined
  worker?.addEventListener('message', heard)
  onScopeDispose(() => worker?.removeEventListener('message', heard))
  if (noticeIn(location.hash)) {
    take(location.hash)
    history.replaceState(history.state, '', '/')
  }
}
