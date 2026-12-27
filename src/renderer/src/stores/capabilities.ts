/**
 * Die Fähigkeiten im Fenster (erweiterungen/26): Der Kern fragt `get(name)` und kennt keinen Anbieter. Wer gilt,
 * rechnet `chooseProviders` aus den Daten des Registers (Kern vor Nutzer) und den laufenden, wie der Hauptprozess;
 * die Umsetzung kommt aus den Teilen im Store `plugin-slots` (Kern aus `rendererPlugins`, Nutzer aus der Naht
 * `userSlotOf`). Bei „ein Anbieter“ stehen die übrigen zurück (`standingBy`, Wort in der Liste der Erweiterungen).
 * Geht ein Anbieter aus, gilt ohne Neustart der nächste oder keiner (Q11).
 *
 * Reaktiv: Wer `get` in einer Rechnung oder Vorlage liest, rechnet neu, wenn sich Schalter oder Teile ändern.
 */
import { defineStore } from 'pinia'
import { computed } from 'vue'
import type { ImplOf, RendererCapabilityName } from '../../../shared/capabilities'
import { chooseProviders } from '../../../shared/capabilities/choose'
import { usePluginRegisterStore } from './plugin-register'
import { usePluginSlotsStore } from './plugin-slots'

export const useCapabilitiesStore = defineStore('capabilities', () => {
  const register = usePluginRegisterStore()
  const slots = usePluginSlotsStore()
  const chosen = computed(() => chooseProviders(register.plugins, register.running))
  /** Die Umsetzung von `id`; ein Kern-Teil geht einem Nutzer-Teil derselben `id` vor. */
  const implOf = (id: string, name: string): object | undefined =>
    slots.known.find((part) => part.id === id)?.capabilities[name]
  const providers = (name: string): readonly object[] =>
    (chosen.value.providers.get(name) ?? []).flatMap((id) => implOf(id, name) ?? [])
  return {
    /** Regel „ein Anbieter“: der, der gilt; ohne Anbieter `undefined`. */
    get: <N extends RendererCapabilityName>(name: N): ImplOf<N, 'renderer'> | undefined =>
      providers(name)[0] as ImplOf<N, 'renderer'> | undefined,
    /** Regel „viele“: alle, in der Folge des Registers. */
    all: <N extends RendererCapabilityName>(name: N): readonly ImplOf<N, 'renderer'>[] =>
      providers(name) as readonly ImplOf<N, 'renderer'>[],
    /** Je Erweiterung die Fähigkeiten, bei denen sie zurücksteht. */
    standingBy: computed(() => chosen.value.standingBy)
  }
})
