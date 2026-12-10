/** Welches Ticket eine neue Session bekommt und in welche Spalte es dabei wechselt. */
export interface TicketLink {
  path: string
  stage?: string | undefined
}

/** Das Feature, an das eine neue Session selbst kommt (sessions/54): seine ID. */
interface FeatureLink {
  feature: string
}

/** Womit eine neue Session nach dem Start verknüpft wird: ein Ticket oder ein Feature. */
export type SessionLink = TicketLink | FeatureLink

export const isFeatureLink = (link: SessionLink): link is FeatureLink => 'feature' in link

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
  /**
   * Ohne Ticket-Block verknüpfen: mit einem Ticket, wie der Start aus „Neues
   * Feature“ (session-templates/11), oder mit einem Feature, wie „Neue Session“
   * im Board (sessions/54).
   */
  link?: SessionLink | undefined
  /** Das Feature (Ordnername), an dem die Session startet: Besitzer eines neuen Worktrees (worktree-management/05). */
  feature?: string | undefined
  /** Der vorhandene Worktree, in dem die Session startet: aus seiner Ansicht (worktree-management/09, Q28). */
  worktree?: string | undefined
}

/** Woran die Session im Dialog hängt, für den Schalter „Worktree“ (worktree-management/05). */
export function presetSubject(preset: DialogPreset | undefined): { ticket?: string; feature?: string } {
  const ticket = preset?.ticket?.path
  const linked = preset?.link && isFeatureLink(preset.link) ? preset.link.feature : undefined
  const feature = preset?.feature ?? linked
  return {
    ...(ticket !== undefined && { ticket }),
    ...(feature !== undefined && { feature })
  }
}
