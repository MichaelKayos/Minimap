import { computed, nextTick, ref, watch, type Ref } from 'vue'
import { comboboxKey, isListOpen, resolution, steppedHighlight, type ComboboxAria } from '../search/folder-search-logic'

/**
 * Ein Suchfeld mit Trefferliste: Ordnersuche (`FolderSearch`) und „Verknüpfen
 * mit“ im Dialog „Neue Session“ (`LinkSearch`, sessions/60). Gesucht wird,
 * solange `query` gesetzt ist; Pfeiltasten markieren, Enter wählt, Esc schließt
 * nur die Liste. Wer etwas tippt, meint beim Verlassen den markierten Treffer.
 */
export function useCombobox<Hit>(
  /** Die Treffer zu einer Eingabe. */
  search: (query: string) => readonly Hit[],
  /** Übernimmt einen Treffer als Wahl. */
  choose: (hit: Hit) => void,
  field: Readonly<Ref<HTMLInputElement | null>>,
  options: Readonly<Ref<readonly HTMLElement[] | null>>
) {
  /** Die Eingabe, solange man sucht. `undefined` heißt: Es wird nicht gesucht. */
  const query = ref<string>()
  const highlighted = ref(0)
  const invalid = ref(false)
  /** Mit den Pfeiltasten gewählt. Dann zählt der Treffer auch ohne Eingabe. */
  let moved = false
  const focused = ref(false)
  const listOpen = computed(() => isListOpen(focused.value, query.value))
  const hits = computed(() => (query.value === undefined ? [] : search(query.value)))

  watch(query, () => {
    highlighted.value = 0
    moved = false
    invalid.value = false
  })

  function open(): void {
    query.value ??= ''
  }

  function close(): void {
    query.value = undefined
  }

  function escape(event: KeyboardEvent): void {
    if (!listOpen.value || event.isComposing) return
    event.preventDefault()
    event.stopPropagation()
    close()
  }

  function pick(hit: Hit): void {
    choose(hit)
    close()
  }

  async function move(step: number): Promise<void> {
    if (query.value === undefined) return open()
    const next = steppedHighlight(highlighted.value, step, hits.value.length)
    if (next === undefined) return
    highlighted.value = next
    moved = true
    await nextTick()
    options.value?.[highlighted.value]?.scrollIntoView({ block: 'nearest' })
  }

  function enter(): void {
    if (query.value === undefined) return open()
    const hit = hits.value[highlighted.value]
    if (hit !== undefined) pick(hit)
  }

  /** Beendet eine Suche; `false`, wenn sie nichts findet. Dann bleibt die Eingabe stehen, und die alte Wahl gilt nicht. */
  function resolve(): boolean {
    const outcome = resolution(query.value, moved, hits.value[highlighted.value])
    if (outcome.kind === 'keep') close()
    else if (outcome.kind === 'pick') pick(outcome.hit)
    return outcome.kind !== 'invalid'
  }

  function focus(event: FocusEvent): void {
    focused.value = true
    ;(event.target as HTMLInputElement).select()
  }

  // Schon beim Verlassen: Ein Klick auf „Starten“ nimmt dem Feld zuerst den
  // Fokus. So steht vor dem Start sichtbar da, welche Wahl gilt.
  function blur(): void {
    focused.value = false
    resolve()
  }

  /** Vor dem Start. Bleibt die Suche offen, zeigt das Feld warum. */
  function settle(): boolean {
    const settled = resolve()
    invalid.value = !settled
    if (!settled) field.value?.focus()
    return settled
  }

  function keydown(event: KeyboardEvent): void {
    const key = comboboxKey(event)
    if (key === 'escape') return escape(event)
    if (key === undefined) return
    event.preventDefault()
    if (key !== 'enter') void move(key === 'down' ? 1 : -1)
    else if (!event.isComposing) enter()
  }

  /**
   * Was das Feld bindet (`v-bind`): Rolle, Zustand für Screenreader und die
   * Ereignisse. `aria` sagt, worauf es bei offener Liste zeigt.
   */
  const fieldBinding = (aria: () => ComboboxAria) =>
    computed(() => ({
      type: 'text',
      role: 'combobox',
      'aria-expanded': listOpen.value,
      'aria-controls': aria().controls,
      'aria-activedescendant': aria().activeDescendant,
      'aria-describedby': aria().describedBy,
      'aria-invalid': invalid.value,
      'aria-autocomplete': 'list' as const,
      autocomplete: 'off',
      spellcheck: 'false' as const,
      onInput: (event: Event) => (query.value = (event.target as HTMLInputElement).value),
      onFocus: focus,
      onClick: open,
      onBlur: blur,
      onKeydown: keydown
    }))

  return {
    query,
    highlighted,
    invalid,
    listOpen,
    hits,
    open,
    close,
    escape,
    pick,
    move,
    enter,
    focus,
    blur,
    settle,
    fieldBinding
  }
}
