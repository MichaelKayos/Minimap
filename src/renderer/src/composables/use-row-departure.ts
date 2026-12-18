import { nextTick, onScopeDispose, watch } from 'vue'

interface DepartureInputs {
  /** Die Zeilen der Liste in ihrer Reihenfolge. */
  rows: () => readonly { id: string }[]
  /** Ein Dialog liegt oben (`useOverlaysStore().has('dialog')`). */
  dialogOpen: () => boolean
  /** Die Zeile mit dieser ID, falls sie in der Liste steht. */
  row: (id: string) => HTMLElement | null | undefined
  /** Die Überschrift, die die Liste benennt. */
  heading: () => HTMLElement | null | undefined
}

/**
 * Wohin der Fokus geht, wenn eine Zeile aus der Liste verschwindet (infrastructure/27), etwa aus dem
 * Epic entfernt oder in ein anderes gelegt: die nächste Zeile, sonst die vorherige, sonst die
 * Überschrift der Liste. Sonst fiele er auf `body`. `plan` merkt sich die Zeile vor der Aktion.
 */
export function useRowDeparture(inputs: DepartureInputs) {
  let departing: { id: string; neighbours: string[] } | undefined
  /** Die Zeile ging, während ein Dialog offen war: Der Fokus folgt, sobald er zu ist. */
  let afterDialog = false

  function plan(id: string): void {
    const rows = inputs.rows()
    const at = rows.findIndex((row) => row.id === id)
    departing = { id, neighbours: [rows[at + 1]?.id, rows[at - 1]?.id].flatMap((one) => one ?? []) }
  }

  function focusAfterDeparture(): void {
    const planned = departing
    if (!planned) return
    // Ein Dialog hat den Fokus noch: wenn er zu ist, noch einmal (der Stapel der Overlays, nicht das DOM).
    if (inputs.dialogOpen()) return void (afterDialog = true)
    const active = document.activeElement
    departing = undefined
    // Der Fokus ist schon an einer sinnvollen Stelle: nicht wegnehmen.
    if (active && active !== document.body && active.isConnected) return
    const row = planned.neighbours.map((id) => inputs.row(id)).find((one) => !!one)
    const heading = inputs.heading()
    if (!row && heading && !heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1')
    ;(row ?? heading)?.focus()
  }

  watch(inputs.dialogOpen, (open) => {
    if (open || !afterDialog) return
    afterDialog = false
    void nextTick(focusAfterDeparture)
  })
  watch(inputs.rows, (now) => {
    if (departing && !now.some(({ id }) => id === departing?.id)) void nextTick(focusAfterDeparture)
  })
  // Die letzte Zeile ging: Die Liste verschwindet mit ihrem Aufrufer.
  onScopeDispose(() => {
    if (departing) void nextTick(focusAfterDeparture)
  })

  return { plan }
}
