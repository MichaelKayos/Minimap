import { switcherKey, type WorkspacePickerEntry } from './workspace-switcher'

/** Eine Zeile der Bibliothek mit der Nummer ihrer Gruppe. */
type SwitcherRow = WorkspacePickerEntry & { group: number }

interface SwitcherKeyInputs {
  /** Die Knöpfe der Zeilen, in derselben Folge wie `rows`. */
  buttons: () => HTMLButtonElement[]
  rows: () => readonly SwitcherRow[]
}

interface SwitcherKeyServices {
  close: () => void
  /** Öffnet das Menü einer Zeile, die sich verwalten lässt, an ihrem Knopf. */
  showMenu: (row: SwitcherRow, button: HTMLButtonElement) => void
  focusSearch: () => void
  choose: (row: SwitcherRow) => void
}

/** Kontextmenü-Taste oder Umschalt+F10 öffnen das Menü einer Zeile. */
const menuKey = (event: Pick<KeyboardEvent, 'key' | 'shiftKey'>): boolean =>
  event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)

/**
 * Die Tasten in der Bibliothek der Arbeitsflächen (aus WorkspaceSwitcher.vue gezogen,
 * infrastructure/27): Esc schließt sie; in der Suche und auf den Zeilen gehen die Pfeile, Pos1 und Ende
 * durch die Zeilen (`switcherKey`), Enter in der Suche wählt den ersten Treffer, und die
 * Kontextmenü-Taste öffnet das Menü einer Zeile.
 */
export function switcherKeydown(inputs: SwitcherKeyInputs, services: SwitcherKeyServices) {
  return (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      services.close()
      return
    }
    const buttons = inputs.buttons()
    const index = buttons.indexOf(event.target as HTMLButtonElement)
    if (index < 0 && !(event.target instanceof HTMLInputElement)) return
    const rows = inputs.rows()
    const row = rows[index]
    const button = buttons[index]
    if (index >= 0 && menuKey(event) && button && row?.manage) {
      event.preventDefault()
      services.showMenu(row, button)
      return
    }
    const action = switcherKey(
      event,
      index,
      rows.map(({ group }) => group)
    )
    if (action === undefined) return
    event.preventDefault()
    if (action === 'search') services.focusSearch()
    else if (action === 'choose') services.choose(rows[0]!)
    else buttons[action]?.focus()
  }
}
