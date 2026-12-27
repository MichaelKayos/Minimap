import { nextTick, type Ref } from 'vue'
import { focusNextEntry } from '../menus/roving-focus'
import { indexAfterForget } from '../start/start-page'

interface StartFocusTargets {
  list: Readonly<Ref<HTMLElement | null>>
  createButton: Readonly<Ref<HTMLElement | null>>
  /** Steht im Hinweis zum eben entfernten Eintrag. */
  undoButton: () => HTMLElement | null | undefined
}

/** Wo auf der Startseite die Tastatur steht, wenn ein Eintrag, eine Rückfrage oder ein Hinweis verschwindet. */
export function useStartFocus({ list, createButton, undoButton }: StartFocusTargets) {
  /** Die Einträge, die die Pfeiltasten der Reihe nach erreichen: Karten und das Entfernen fehlender Ordner. */
  function entries(): HTMLElement[] {
    return Array.from(list.value?.querySelectorAll<HTMLElement>('[data-entry]') ?? [])
  }

  /** Nach dem Entfernen bleibt die Tastatur in der Liste, beim letzten Eintrag geht sie zu „Rückgängig“. */
  async function focusAfterForget(index: number | undefined): Promise<void> {
    if (index === undefined) return
    await nextTick()
    const items = entries()
    const target = items[indexAfterForget(index, items.length)] ?? undoButton()
    target?.focus()
  }

  /** Nach „Behalten …“ und „Löschen“ einer Sandbox, außer der Nutzer ist inzwischen woanders. */
  function focusEntry(index: number): void {
    const active = document.activeElement
    if (active && active !== document.body && !list.value?.contains(active)) return
    const items = entries()
    const target = items[indexAfterForget(index, items.length)] ?? createButton.value
    target?.focus()
  }

  /** Der Eintrag, in dem die Tastatur zuletzt stand, auch auf einem seiner Knöpfe. */
  let lastEntry = 0
  function rememberEntry({ target }: FocusEvent): void {
    lastEntry = Array.from(list.value?.children ?? []).findIndex((item) => item.contains(target as Node))
  }

  /** Verschwand das Element mit dem Fokus, etwa der Knopf eines Hinweises, geht er zum letzten Eintrag zurück. */
  async function refocus(): Promise<void> {
    await nextTick()
    if (document.activeElement === document.body) focusEntry(lastEntry)
  }

  /** Pfeil hoch und runter, Pos1 und Ende gehen durch die Liste; Tab bleibt beim Wechsel zwischen Karte und ✕. */
  function moveFocus(event: KeyboardEvent): void {
    focusNextEntry(event, entries(), document.activeElement as HTMLElement)
  }

  return { focusAfterForget, focusEntry, rememberEntry, refocus, moveFocus }
}
