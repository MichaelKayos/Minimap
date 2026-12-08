/**
 * Alt+Klick auf „Anlegen + …“ in „Neues Ticket“ und „Neues Feature“
 * (session-templates/11): Der Klick kommt vor dem Abschicken und merkt sich die
 * Taste; das Anlegen fragt sie einmal ab und öffnet dann nach dem Anlegen den
 * Dialog „Neue Session“ mit der Standard-Vorlage, statt gleich zu starten.
 */
interface AltSubmit {
  /** Der Klick auf den Knopf: Alt gedrückt oder nicht. */
  mark(event: { altKey: boolean }): void
  /** Ob Alt beim letzten Klick gedrückt war; gilt nur einmal. */
  take(): boolean
}

export function createAltSubmit(): AltSubmit {
  let alt = false
  return {
    mark: (event) => void (alt = event.altKey),
    take: () => {
      const was = alt
      alt = false
      return was
    }
  }
}
