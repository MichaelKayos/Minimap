/** Der Grund eines gescheiterten Schreibens in der Form der Ports, die nur `io` und `unsupported-version` kennen. */
import { writeFailure, type StoredWrite } from '../../ports/stored-content'

/** Ohne `onCorrupt: 'preserve'` legt der Adapter eine kaputte Datei beiseite; `corrupt` kommt dann nicht vor. */
export function saveFailure(write: StoredWrite): { reason: 'io' | 'unsupported-version' } | undefined {
  const reason = writeFailure(write)
  return reason && { reason: reason === 'unsupported-version' ? reason : 'io' }
}
