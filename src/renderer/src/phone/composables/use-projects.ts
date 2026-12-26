/**
 * Das gewählte Projekt und die Projekte des Rechners (remote-control/83). Die Wahl gilt für Chats, Inbox, Backlog, Agenten
 * und neue Chats und bleibt auf diesem Gerät. Ein geschlossenes Projekt öffnet der Rechner, sobald man es wählt.
 */
import { computed, inject, provide, ref, shallowRef, watch, type ComputedRef, type InjectionKey } from 'vue'
import type { RemoteKnownProject } from '../../../../shared/remote/projects'
import { listKnownProjects, openProject, type ProjectProblem } from '../api/projects'
import { storedProject, storeProject } from '../defaults-store'
import { useConnection } from './use-connection'
import { useRepeat } from './use-repeat'

const EVERY_MS = 30_000
const key: InjectionKey<ComputedRef<string>> = Symbol('open-projects')

/** `opened`: Am Rechner ist ein Projekt aufgegangen; die Listen sind neu zu lesen. */
export function provideProjects(opened: () => void) {
  const { send, paired, device } = useConnection()
  /** `undefined`, bis die erste Antwort da ist. */
  const known = shallowRef<RemoteKnownProject[]>()
  const kept = ref(storedProject())
  /** Der Name; leer sind es alle. Die Listen filtern danach, darum gilt die Wahl auch für ein anderes mit diesem Namen. */
  const name = computed({
    get: () => kept.value,
    set(value) {
      kept.value = value
      storeProject(value)
    }
  })
  /** Die Kennung dessen, das der Rechner gerade öffnet. */
  const opening = ref<string>()
  const problem = ref<ProjectProblem>()
  const open = computed(() => (known.value ?? []).filter(({ closed }) => !closed))
  const closed = computed(() => (known.value ?? []).filter((project) => project.closed))
  /** Sind zwei gleich benannt, gilt das offene: Es steht vorn. */
  const chosen = computed(() => (known.value ?? []).find((project) => project.name === name.value))

  const refresh = useRepeat(
    () => paired.value,
    () => EVERY_MS,
    async () => {
      const read = await listKnownProjects(send)
      if (paired.value && !('reason' in read)) known.value = read
    }
  )
  // Die geschlossenen erfährt nur, wer Sessions starten darf.
  watch(
    () => device.value.start,
    () => void refresh()
  )

  /** Leer: alle. Lässt sich ein Projekt nicht öffnen, bleibt die Wahl, wie sie war. */
  async function choose(id: string): Promise<void> {
    if (opening.value) return
    problem.value = undefined
    const project = known.value?.find((one) => one.id === id)
    if (!project?.closed) {
      name.value = project?.name ?? ''
      return
    }
    opening.value = id
    const reason = await openProject(send, id)
    opening.value = undefined
    if (!paired.value) return
    problem.value = reason
    await refresh()
    if (reason) return
    name.value = project.name
    opened()
  }
  function reset(): void {
    known.value = undefined
    problem.value = undefined
    name.value = ''
  }
  provide(
    key,
    computed(() => open.value.map(({ id }) => id).join())
  )
  return { known, open, closed, chosen, name, opening, problem, choose, reset }
}

/** Ändert sich, sobald ein Projekt auf- oder zugeht. Ohne `PhoneApp.vue` darüber nichts. */
export const useOpenProjects = (): ComputedRef<string> | undefined => inject(key, undefined)
