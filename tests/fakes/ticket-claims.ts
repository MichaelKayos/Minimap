import type { ClaimTicket } from '@src/main/ports/ticket-claims'

/** Kein Ticket ist gehalten: für Läufe und Routen, in deren Tests es nicht um den Anspruch geht (workflows/28). */
export const freeTickets = async (): ReturnType<ClaimTicket> => ({ dispose: () => {} })
