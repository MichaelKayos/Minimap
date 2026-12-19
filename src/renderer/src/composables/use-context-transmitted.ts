import { computed, onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import type { SourcesView } from '../../../shared/work-contexts/sources'
import { api } from '../app/api'
import { baseOf, transmitted } from '../sessions/context-transmitted'
import { useWorkContextSessionsStore } from '../stores/work-context-sessions'
import { useWorkContextsStore } from '../stores/work-contexts'

const empty: SourcesView = { sources: [], uses: [], candidates: [] }

/**
 * Was die Session übermittelt hat (M15, Ticket 65), aus den bestehenden Verwendungsnachweisen: der
 * Grundkontext aus dem Store der Sessions (58), die Wissensquellen dieser Session frisch gelesen (63),
 * solange das Popover offen ist. Kein eigener Bestand; der Store der Quellen-Auswahl bleibt unberührt.
 */
export function useContextTransmitted(session: Ref<string>) {
  const sessions = useWorkContextSessionsStore()
  const contexts = useWorkContextsStore()
  const sources = shallowRef<SourcesView>(empty)

  async function load(): Promise<void> {
    const current = session.value
    const reply = await api.workContextSources.list({ session: current }).catch(() => undefined)
    if (session.value === current) sources.value = reply && 'value' in reply ? reply.value : empty
  }
  // Nach einem Versand lädt der Store der Sessions neu; die Quellen folgen ihm.
  watch([session, () => sessions.uses], () => void load(), { immediate: true })
  const stops = [
    api.workContextSources.onChanged(({ session: changed }) => void (changed === session.value && load())),
    api.workContexts.onChanged(() => void load()),
    api.workContexts.onAccessChanged(() => void load())
  ]
  onScopeDispose(() => stops.forEach((stop) => stop()))
  // Die Titel stehen in der Liste der Stände; sie lädt sonst erst mit ihrem Bereich.
  if (!contexts.loaded) void contexts.load()
  const known = computed(() => [
    ...contexts.contexts,
    ...[...sessions.previews.values()].flatMap((shown) => (shown ? [shown] : []))
  ])

  return computed(() =>
    transmitted({
      session: session.value,
      uses: sessions.uses,
      ...baseOf(sessions.composer(session.value)),
      sources: sources.value,
      contexts: known.value
    })
  )
}
