/**
 * Das Menü am Chat (aus `use-inbox-chat-actions.ts` gezogen, infrastructure/27): welche Einträge es
 * zeigt, mit welchem Wort und wann einer gesperrt ist. Ein offener Chat bietet Ungelesen, Stumm,
 * Umbenennen, Pausieren, Ordner und Archivieren; ein archivierter nur Wiederöffnen, Ordner und Löschen.
 */
import { m } from '../composables/use-i18n'

/** Was ein Eintrag auslöst; das Composable ordnet jedem Schlüssel seinen Ablauf zu. */
export type ChatMenuAction =
  | 'reopen'
  | 'reveal'
  | 'remove'
  | 'unread'
  | 'toggleMute'
  | 'rename'
  | 'togglePaused'
  | 'archive'

interface ChatMenuEntry {
  action: ChatMenuAction
  label: string
  disabled?: boolean
}

interface ChatMenuState {
  /** Der Chat ist offen, nicht archiviert. */
  open: boolean
  /** Es gibt eine eingehende Nachricht, die „Als ungelesen markieren“ treffen kann. */
  incoming: boolean
  muted: boolean
  paused: boolean
  /** Eine Änderung oder Pause läuft gerade. */
  busy: boolean
}

/** Die Einträge des Menüs in ihrer Reihenfolge. */
export function chatMenu(state: ChatMenuState): ChatMenuEntry[] {
  const labels = m().inbox
  const words = labels.chatWrites
  if (!state.open)
    return [
      { action: 'reopen', label: words.reopen },
      { action: 'reveal', label: words.showFolder },
      { action: 'remove', label: words.delete }
    ]
  return [
    { action: 'unread', label: labels.view.markUnread, disabled: !state.incoming },
    { action: 'toggleMute', label: state.muted ? labels.questions.unmute : labels.questions.mute },
    { action: 'rename', label: words.rename },
    {
      action: 'togglePaused',
      label: state.paused ? labels.delivery.chain.resume : labels.delivery.chain.pause,
      disabled: state.busy
    },
    { action: 'reveal', label: words.showFolder },
    { action: 'archive', label: words.archive }
  ]
}
