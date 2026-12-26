/** Die Auswahl für eine neue Session: was der Nutzer änderte, sonst die Vorgaben dieses Geräts zum Angebot des Rechners. */
import { computed, ref, type Ref } from 'vue'
import type { RemoteOffer } from '../../../../shared/remote'
import { chosen, type StartChoice } from '../start/start-choice'
import { useStartDefaults } from './use-start-defaults'

/** `begin`: womit das Formular beginnt, vor den Vorgaben. `exact`: Fehlt dieser Anbieter, ist keiner gewählt. */
export function useStartChoice(
  offer: Readonly<Ref<RemoteOffer | undefined>>,
  begin: Partial<StartChoice> = {},
  exact = false
) {
  const { defaults } = useStartDefaults()
  const picked = ref<Partial<StartChoice>>()
  const wanted = computed(() => picked.value ?? { ...defaults.value, ...begin })
  const choice = computed(() => offer.value && chosen(offer.value, wanted.value, exact))
  function pick(part: Partial<StartChoice>): void {
    picked.value = { ...wanted.value, ...choice.value, ...part }
  }
  return { choice, pick }
}
