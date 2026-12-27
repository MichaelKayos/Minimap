import { defineStore } from 'pinia'
import { reactive, ref } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { DEV_SHOWN } from '../../../shared/contract/studio-dev'
import type { DevAdoptReason } from '../../../shared/studio/dev-feedback'
import type { PrototypeSource } from '../../../shared/studio/source'
import type { DevTargetProblem } from '../../../shared/studio/dev-browser'
import type { ResultWay } from '../../../shared/studio/handoff'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { reportError } from '../errors/report-error'
import { m } from '../composables/use-i18n'
import { useBrowserTabsStore } from './browser-tabs'
import { NOTICE_TTL, useNoticesStore } from './notices'
import { useStudioStore } from './studio'

type Shown = (typeof DEV_SHOWN)[number]

/**
 * Der Dev-Browser aus der Session in diesem Fenster (agent-driven-interactions/61): Bittet der Hauptprozess für
 * einen Agenten, den Prototyp seiner Bindung zu zeigen, öffnet das Studio ihn oder holt den Tab zurück, der ihn
 * schon zeigt. Ein offener Entwurf im Studio verdrängt nichts: keine Rückfrage, kein Wechsel, Antwort `draft-open`.
 * Gespräch, Composer mit Anhängen und Leseposition der Session gehören anderen Stores und bleiben, wie sie sind.
 * Der Einstieg des Nutzers (`openFor`) fragt das Ziel im Hauptprozess, aus demselben Register.
 *
 * Neue Fassungen (agent-driven-interactions/63): Solange eine Bindung besteht, lädt keine Ansicht des Prototyps von
 * selbst neu. Nach `dev_refresh` zeigt die Nutzeransicht „Neue Version verfügbar“ mit der Fassung; „Übernehmen“ fragt
 * erst nach und lädt dann nur, wenn der Hauptprozess die Fassung noch als geprüft bestätigt. Sonst bleibt die Ansicht
 * mit ihren Eingaben, und der Grund steht als Wort da.
 */
export const useStudioDevStore = defineStore('studio-dev', () => {
  /** Je Session, ob ihr Agent das Werkzeug hat, wie der letzte Einstieg es erfuhr. */
  const via = reactive(new Map<SessionId, ResultWay>())
  /** Je Prototyp mit Bindung die neue geprüfte Fassung, die die Nutzeransicht noch nicht hat. */
  const candidates = reactive(new Map<string, number>())
  /** Der Prototyp, dessen Übernahme gerade nachgefragt wird. */
  const confirming = ref<string>()
  const adoptProblem = ref<DevAdoptReason>()
  const adopting = ref(false)

  function held(prototypeId: string): void {
    useBrowserTabsStore().hold(prototypeId, true)
  }

  function offered(prototypeId: string, version: number): void {
    candidates.set(prototypeId, version)
    adoptProblem.value = undefined
    useBrowserTabsStore().offerVersion(prototypeId)
  }

  /** Je Prototyp, wie oft eine Bindung endete: Ein Zeigen, während dessen sie endete, hält danach nichts fest. */
  const releases = new Map<string, number>()

  function released(prototypeId: string): void {
    releases.set(prototypeId, (releases.get(prototypeId) ?? 0) + 1)
    candidates.delete(prototypeId)
    if (confirming.value === prototypeId) confirming.value = undefined
    useBrowserTabsStore().hold(prototypeId, false)
  }

  /** „Übernehmen“: erst die Rückfrage. */
  function askAdopt(prototypeId: string): void {
    adoptProblem.value = undefined
    confirming.value = prototypeId
  }

  function cancelAdopt(): void {
    confirming.value = undefined
  }

  /** Bestätigt: Der Hauptprozess prüft die Fassung, erst dann lädt die Nutzeransicht neu. */
  async function adopt(): Promise<void> {
    const prototypeId = confirming.value
    const version = prototypeId && candidates.get(prototypeId)
    if (!prototypeId || !version || adopting.value) return
    adopting.value = true
    try {
      const result = await api.studioDev.adopt({ prototypeId, version })
      confirming.value = undefined
      if ('reason' in result) {
        adoptProblem.value = result.reason
        return
      }
      candidates.delete(prototypeId)
      await useBrowserTabsStore().reloadViews(prototypeId)
    } catch (error) {
      reportError('Fassung übernehmen', error)
    } finally {
      adopting.value = false
    }
  }

  async function show(prototypeId: string, source: PrototypeSource): Promise<Shown> {
    const tabs = useBrowserTabsStore()
    // Erst die gesicherten Tabs samt Entwurf: Ein Entwurf, der erst beim Laden kommt, löst sonst eine Rückfrage aus.
    await tabs.restore()
    if (tabs.draft) return 'draft-open'
    const opened = await tabs.openTab(source, { prototypeId })
    if (opened && 'reason' in opened) return opened.reason === 'busy' ? 'draft-open' : 'failed'
    // Der Reiter „Studio“ mit dem Prototyp gewählt; die Quelle ist schon offen.
    useStudioStore().reveal(prototypeId, null)
    return 'shown'
  }

  /** „Dev-Browser öffnen“ im Kopf einer Terminal-Session oder im Interaktionsrahmen; ein Grund, wenn nicht. */
  async function openFor(session: SessionId): Promise<DevTargetProblem | undefined> {
    const target = await api.studioDev.target({ session })
    if ('reason' in target) {
      const words = m().studioDev
      useNoticesStore().show({
        kind: 'window',
        tone: 'error',
        text: words.failed,
        detail: words.reasons[target.reason],
        ttl: NOTICE_TTL.window
      })
      return target.reason
    }
    via.set(session, target.via)
    useStudioStore().reveal(target.prototypeId, target.source)
    return undefined
  }

  const follow = followOnce(() => [
    api.studioDev.onShow(({ view, prototypeId, source }) => {
      const before = releases.get(prototypeId) ?? 0
      void show(prototypeId, source)
        .catch((error: unknown): Shown => {
          reportError('Dev-Browser zeigen', error)
          return 'failed'
        })
        .then((outcome) => {
          // Erst eine gezeigte Ansicht hält ihre Fassung; ohne Ansicht käme kein „released“.
          // Endete die Bindung schon während des Zeigens, kommt kein „released“ mehr.
          if (outcome === 'shown' && (releases.get(prototypeId) ?? 0) === before) held(prototypeId)
          return api.studioDev.shown({ view, outcome })
        })
        .catch((error: unknown) => reportError('Dev-Browser melden', error))
    }),
    api.studioDev.onVersion(({ prototypeId, version }) => offered(prototypeId, version)),
    api.studioDev.onReleased(({ prototypeId }) => released(prototypeId))
  ])

  return {
    via,
    candidates,
    confirming,
    adoptProblem,
    adopting,
    show,
    openFor,
    askAdopt,
    cancelAdopt,
    adopt,
    follow
  }
})
