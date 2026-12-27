/** Projekte und Angebot des Rechners für das Formular „Neue Session“; lädt, sobald das Gerät das Recht dazu hat. */
import { computed, ref, shallowRef, watch } from 'vue'
import type { RemoteOffer, RemoteProject } from '../../../../shared/remote'
import { listProjects, readOffer } from '../api/starts'
import { useConnection } from './use-connection'

/** Das feste Projekt, sonst das gewählte, sonst das erste; leer, wenn keines davon offen ist. */
function projectIn(listed: RemoteProject[], chosen: string, fixed: string | undefined): string {
  const found = listed.find(({ id }) => id === (fixed ?? chosen))
  return (found ?? (fixed ? undefined : listed[0]))?.id ?? ''
}

/** `fixed`: nur dieses Projekt, sonst wählt der Nutzer. */
export function useOffer(fixed?: string) {
  const { send, device, online } = useConnection()
  /** `undefined`, bis der Rechner geantwortet hat. */
  const projects = shallowRef<RemoteProject[]>()
  const project = ref('')
  const offer = shallowRef<RemoteOffer>()
  const failed = ref(false)
  /** Das feste Projekt ist nicht mehr geöffnet. */
  const closed = computed(() => !!fixed && !!projects.value && !project.value)
  const allowed = computed(() => device.value.start)
  let round = 0

  async function load(): Promise<void> {
    const own = ++round
    failed.value = false
    offer.value = undefined
    const listed = await listProjects(send)
    if (own !== round) return
    if ('reason' in listed) {
      failed.value = true
      return
    }
    projects.value = listed
    project.value = projectIn(listed, project.value, fixed)
    if (!project.value) return
    const read = await readOffer(send, project.value)
    if (own !== round) return
    if ('reason' in read) failed.value = true
    else offer.value = read
  }
  watch(
    allowed,
    (on) => {
      if (on) void load()
    },
    { immediate: true }
  )
  // Der Rechner antwortet wieder: Was beim Abriss fehlte, kommt von selbst nach.
  watch(online, (back) => {
    if (back && failed.value) void load()
  })
  /** Ein anderes Projekt: Anbieter und Ordner gelten je Projekt. */
  function choose(id: string): void {
    project.value = id
    void load()
  }
  return { allowed, projects, project, closed, offer, failed, load, choose }
}
