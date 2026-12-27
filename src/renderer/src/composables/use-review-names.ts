/**
 * Der Name eines Teilnehmers im Prüfchat (erweiterungen/27): vom Anbieter der Gespräche (`review-threads`), in der
 * Sprache des Fensters. Ohne Anbieter, oder wenn er keinen nennt, der Teil hinter `agent:` bzw. `human:`.
 */
import { useCapabilitiesStore } from '../stores/capabilities'

export function useParticipantName(): (participant: string) => string {
  const capabilities = useCapabilitiesStore()
  return (participant) => {
    const read = capabilities.get('review-threads')?.name({ participant })
    return read && 'value' in read ? read.value : (participant.split(':')[1] ?? participant)
  }
}
