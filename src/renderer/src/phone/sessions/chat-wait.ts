/** Worauf ein Chat wartet, der gerade aufgeht (remote-control/339). */

/** `history`: Es ist noch nichts da. `messages`: Der frühere Verlauf steht da. */
export type ChatWait = 'project' | 'history' | 'messages' | 'offline' | 'failed'

interface Now {
  /** Der Stand vom Rechner ist da. */
  fresh: boolean
  /** Von früher steht schon etwas da. */
  known: boolean
  online: boolean
  failed: boolean
  /** Sein Projekt geht am Rechner gerade auf. */
  opening: boolean
}

export function chatWait({ fresh, known, online, failed, opening }: Now): ChatWait | undefined {
  // Sein Projekt kann noch aufgehen, wenn der Verlauf schon da ist.
  if (fresh) return online && opening ? 'project' : undefined
  if (!online) return 'offline'
  if (failed) return 'failed'
  if (opening) return 'project'
  return known ? 'messages' : 'history'
}

/** Es kommt noch etwas, ohne dass jemand etwas tut. */
export const comes = (wait: ChatWait | undefined): boolean => !!wait && wait !== 'offline' && wait !== 'failed'
