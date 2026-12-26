/** Projekte und Angebot des Rechners für ein Eingabefeld für eine neue Session; lädt, sobald das Gerät das Recht dazu hat. */
import { computed, ref, shallowRef, watch } from 'vue'
import type { RemoteOffer, RemoteProject } from '../../../../shared/remote'
import { listProjects, readOffer } from '../api/starts'
import { useConnection } from './use-connection'
import { useOpenProjects } from './use-projects'
import { useRemoteText } from './use-remote-text'

interface Wanted {
  /** Nur dieses Projekt; ohne wählt der Nutzer. */
  fixed?: string | undefined
  /** Der Name des Projekts, das zur Wahl schon dasteht. */
  named?: string | undefined
}

/** Das feste Projekt, sonst das gewählte, sonst das der Liste davor, sonst das erste; leer, wenn keines davon offen ist. */
function projectIn(listed: RemoteProject[], chosen: string, { fixed, named }: Wanted): string {
  const found =
    listed.find(({ id }) => id === (fixed ?? chosen)) ?? (fixed ? undefined : listed.find(({ name }) => name === named))
  return (found ?? (fixed ? undefined : listed[0]))?.id ?? ''
}

export function useOffer({ fixed, named }: Wanted) {
  const { send, device, cut } = useConnection()
  /** `undefined`, bis der Rechner geantwortet hat. */
  const projects = shallowRef<RemoteProject[]>()
  const project = ref('')
  const offer = shallowRef<RemoteOffer>()
  const failed = ref(false)
  /** Das feste Projekt ist nicht mehr geöffnet. */
  const closed = computed(() => !!fixed && !!projects.value && !project.value)
  const allowed = computed(() => device.value.start)
  const t = useRemoteText()
  /** Warum gerade nichts zur Wahl steht. */
  const hint = computed(() => {
    if (failed.value) return t.value.unread
    if (closed.value) return t.value.closedProject
    if (projects.value?.length === 0) return t.value.noProject
    if (!offer.value) return t.value.loading
    return offer.value.providers.length ? undefined : t.value.noProvider
  })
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
    project.value = projectIn(listed, project.value, { fixed, named })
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
  watch(cut, (now) => {
    if (!now && failed.value) void load()
  })
  // Am Rechner ging ein Projekt auf, solange hier keines zur Wahl stand.
  const opened = useOpenProjects()
  watch(
    () => opened?.value,
    (now) => {
      if (now && allowed.value && projects.value && !project.value) void load()
    }
  )
  /** Ein anderes Projekt: Anbieter und Ordner gelten je Projekt. */
  function choose(id: string): void {
    project.value = id
    void load()
  }
  return { allowed, projects, project, closed, offer, failed, hint, load, choose }
}
