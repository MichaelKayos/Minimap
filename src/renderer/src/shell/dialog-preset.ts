/** Welches Ticket eine neue Session bekommt und in welche Spalte es dabei wechselt. */
export interface TicketLink {
  path: string
  stage?: string | undefined
}

/**
 * Womit der Dialog „Neue Session“ beginnt: für ein Ticket, oder nur mit einem
 * Prompt aus einer Vorlage ohne Feature (session-templates/07 und 08).
 */
export interface DialogPreset {
  name: string
  prompt: string
  ticket?: {
    path: string
    /** „#03“ */
    label: string
    /** Die Zielspalte aus der Konfiguration, falls das Ticket dorthin kann. */
    moveTo?: { id: string; title: string } | undefined
    defaultMove: boolean
    alreadyLinked: boolean
    /** Was die Session tut (`sessionPhase`): Name des Starts („Triagieren“) und ein Satz dazu. */
    phase?: { action: string; explain: string } | undefined
  }
  /** Ohne Ticket-Block mit einem Ticket verknüpfen, wie der Start aus „Neues Feature“ (session-templates/11). */
  link?: TicketLink | undefined
  /** Das Feature (Ordnername), an dem die Session startet: Besitzer eines neuen Worktrees (worktree-management/05). */
  feature?: string | undefined
  /** Der vorhandene Worktree, in dem die Session startet: aus seiner Ansicht (worktree-management/09, Q28). */
  worktree?: string | undefined
}

/** Woran die Session im Dialog hängt, für den Schalter „Worktree“ (worktree-management/05). */
export function presetSubject(preset: DialogPreset | undefined): { ticket?: string; feature?: string } {
  const ticket = preset?.ticket?.path
  return {
    ...(ticket !== undefined && { ticket }),
    ...(preset?.feature !== undefined && { feature: preset.feature })
  }
}
