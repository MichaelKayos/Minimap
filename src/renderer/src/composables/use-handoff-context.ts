/**
 * Der Arbeitsstand im Dialog „Arbeit übergeben“ (M15, Ticket 59; D07, D19, D22). Zur Wahl stehen die
 * aktiven Stände des Projekts, vorgewählt das Schreibziel der Quelle. Die Vorschau zeigt Name, Fassung
 * und Grundkontext, wie der Nutzer sie heute lesen darf; ob der neue Chat ihn als Anhang erhalten
 * kann, sagt die Fähigkeit des Ziels. Sonst bleibt der kontrollierte Textentwurf. Gesendet wird hier
 * nichts, und Freigaben, Konto und Gesprächsdetails der Quelle gehen nicht mit.
 */
import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import type { ProviderTarget } from '../../../shared/sessions/provider-target'
import type { HandoffDraft } from '../../../shared/sessions/native-handoff'
import { api } from '../app/api'
import { contextMode, initialContext, sameVersion } from '../sessions/handoff-context'
import { useWorkContextSessionsStore, type Preview } from '../stores/work-context-sessions'
import { useWorkContextsStore } from '../stores/work-contexts'

type Confirmed = NonNullable<HandoffDraft['workContext']>

export function useHandoffContext(sessionId: string, target: Ref<ProviderTarget | undefined>, preset?: string) {
  const sessions = useWorkContextSessionsStore()
  const list = useWorkContextsStore()
  const chosen = ref('')
  const shown = shallowRef<Preview | null>()
  const attachments = ref<string>()
  const probing = ref(false)
  /** Mit gewähltem Stand wartet die Prüfung auf die Fähigkeit eines nativen Ziels: Anhang oder Text. */
  const waiting = computed(() => !!chosen.value && probing.value)
  const options = computed(() => list.contexts.filter((item) => (item.state ?? 'active') === 'active'))
  const mode = computed(() => (target.value ? contextMode(target.value.kind, attachments.value) : 'text'))
  /** Was die Übergabe als Anhang mitnimmt: nur eine Fassung mit Inhalt an ein Ziel, das Anhänge kann. */
  const attachable = computed<Confirmed | undefined>(() => {
    const preview = shown.value
    if (!chosen.value || !preview || preview.id !== chosen.value || mode.value !== 'attach') return undefined
    return { id: preview.id, revision: preview.revision, digest: preview.digest }
  })

  /** Liest die heutige Fassung des gewählten Stands; eine spätere Wahl gewinnt. */
  async function read(id: string) {
    const preview = await sessions.preview(id).catch(() => null)
    if (chosen.value === id) shown.value = preview
    return preview
  }
  watch(chosen, async (id) => {
    shown.value = undefined
    if (id) await read(id)
  })
  watch(
    () => target.value && target.value.kind + ':' + target.value.instanceId,
    async () => {
      attachments.value = undefined
      const wanted = target.value
      probing.value = wanted?.kind === 'native'
      if (wanted?.kind !== 'native') return
      const reply = await api.native.capabilities(wanted.instanceId).catch(() => undefined)
      if (target.value !== wanted) return
      probing.value = false
      if (reply && 'value' in reply) attachments.value = reply.value.features.attachments
    }
  )

  async function load() {
    if (!list.loaded) await list.load().catch(() => undefined)
    const source = sessions.composer(sessionId)
    const own = source.kind === 'link' ? source.link.contextId : undefined
    chosen.value = initialContext(preset ?? own, list.contexts)
  }
  /** Vor der Prüfung: die heutige Fassung, damit die Vorschau zeigt, was übergeben würde. */
  async function refresh() {
    if (chosen.value) await read(chosen.value)
  }
  /** Gilt die geprüfte Fassung noch, unmittelbar vor der Übergabe gelesen; sonst steht die neue bereit. */
  async function fresh(confirmed: Confirmed) {
    const now = await read(confirmed.id)
    return now?.id === confirmed.id && sameVersion(confirmed, now)
  }
  return { chosen, shown, options, mode, attachable, waiting, load, refresh, fresh }
}
