<script setup lang="ts">
/**
 * Der Clickdummy agenten-zugriff/04: das echte Fenster der App (`App.vue`) mit den Beispieldaten von `npm run dev:web`,
 * darin die Entwürfe des Zugriffs. Die Anfrage und der Vorschlag stehen unten rechts über der Statusleiste, das Wort
 * in der Statusleiste (`EnvironmentStatusBar.vue`), der Abschnitt *Zugriff* in der echten Gruppe „MCP-Server“ der
 * Einstellungen nach *Server*. Wo die App noch keinen Platz dafür hat, hängt der Rahmen die Entwürfe mit `Teleport`
 * an die Stelle, an der sie beim Bau (Ticket 17) als Komponente stehen; Code der App ändert er nicht.
 */
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import App from '@src/renderer/src/App.vue'
import { m } from '@src/renderer/src/composables/use-i18n'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useClickdummy } from '@clickdummy/kit'
import ZugriffAnfrage from './ZugriffAnfrage.vue'
import ZugriffEinstellungen from './ZugriffEinstellungen.vue'
import ZugriffStatus from './ZugriffStatus.vue'
import ZugriffVorschlag from './ZugriffVorschlag.vue'
import { moreRequests, scenes } from './zustaende'
import {
  access,
  applyScene,
  decline,
  defaultPregrants,
  end,
  endAll,
  grant,
  loadGrants,
  logTo,
  setPregrant
} from './zugriff'

const workbench = useClickdummy()
const { state, isOn, language } = workbench
const actions = useSidebarActions()
const environments = useEnvironmentStore()
logTo((channel, payload) => workbench.record({ channel, payload }))

const now = ref(Date.now())
const clock = setInterval(() => (now.value = Date.now()), 30_000)

/** Die Stellen in der App, an die die Entwürfe gehören; sie entstehen und gehen mit Seite und Umgebung. */
const statusHost = shallowRef<HTMLElement>()
const settingsHost = shallowRef<HTMLElement>()

function place(): void {
  const bar = document.querySelector<HTMLElement>('.statusbar')
  if (bar && !bar.contains(statusHost.value ?? null)) {
    const host = document.createElement('span')
    host.className = 'access-host'
    host.style.display = 'contents'
    bar.append(host)
    statusHost.value = host
  }
  const servers = document.querySelector('.settings-page[data-section="mcp-server"] [data-section="servers"]')
  if (!servers) settingsHost.value = undefined
  else if (!servers.parentElement?.contains(settingsHost.value ?? null)) {
    const host = document.createElement('div')
    host.style.display = 'contents'
    servers.after(host)
    settingsHost.value = host
  }
}
/** Der Stapel steht unten rechts im Hauptbereich, links neben einer offenen rechten Seitenleiste (Composer). */
const stackRight = ref(12)
function inset(): void {
  const side = document.getElementById('environment-right-sidebar')
  stackRight.value = (side?.offsetWidth ?? 0) + 12
}
const observer = new MutationObserver(() => {
  place()
  inset()
})
window.addEventListener('resize', inset)
observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden'] })
onBeforeUnmount(() => {
  observer.disconnect()
  window.removeEventListener('resize', inset)
  clearInterval(clock)
})

async function until(selector: string): Promise<HTMLElement | null> {
  for (let tries = 0; tries < 200 && !document.querySelector(selector); tries++) {
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  return document.querySelector<HTMLElement>(selector)
}

const folder = computed(() => environments.environment?.name ?? 'nordlicht')
const controlling = computed(() => isOn('rahmen') && access.grants.some((one) => one.level === 'control'))
/** Eine Anfrage zur Zeit (eine helle Schaltfläche je Ansicht); weitere zählt ihr Kopf, die nächste folgt. */
const visibleRequests = computed(() => access.requests.slice(0, 1))

/** Der Nutzer tippt gerade: Fokus im Composer der rechten Seitenleiste, die der Rahmen dafür öffnet. */
async function focusTyping(): Promise<void> {
  const composer = 'textarea[maxlength="100000"]'
  if (!document.querySelector(composer))
    document.querySelector<HTMLElement>(`.title-bar button[aria-label="${m().sidebar.rightLabel}"]`)?.click()
  ;(await until(composer))?.focus()
}

async function showSettings(): Promise<void> {
  await actions.settings('mcp-server')
  await nextTick()
  ;(await until('[data-section="access"]'))?.scrollIntoView({ block: 'start' })
}

async function showRequest(): Promise<void> {
  ;(await until('[data-access-request]'))?.focus()
}

function openSuggestion(): void {
  access.suggestion = undefined
  workbench.record({ channel: 'view.open', payload: { page: 'features' } })
  actions.features()
}

watch(
  state,
  async (name) => {
    await until('.environment')
    const long = isOn('lange-namen')
    const scene = scenes[name] ?? scenes['anfrage']!
    applyScene(
      {
        ...scene,
        // Die Seite heißt, wie die App sie nennt.
        suggestion: scene.suggestion && { ...scene.suggestion, target: m().environment.view.features },
        requests: isOn('mehrere-anfragen') ? [...scene.requests, ...moreRequests] : scene.requests,
        grants: workbench.load && scene.grants.length ? loadGrants : scene.grants
      },
      folder.value,
      long
    )
    access.pregrants = defaultPregrants(long)
    now.value = Date.now()
    if (name === 'einstellungen') return showSettings()
    await actions.leaveSettings()
    await nextTick()
    if (name === 'liste') (await until('[data-access-status] [popover]'))?.showPopover()
    if (name === 'vorschlag') await focusTyping()
  },
  { immediate: true }
)
</script>

<template>
  <App />
  <Teleport v-if="statusHost" :to="statusHost">
    <ZugriffStatus
      :grants="access.grants"
      :requests="access.requests"
      :now="now"
      @end="end"
      @end-all="endAll"
      @settings="showSettings"
      @show-request="showRequest"
    />
  </Teleport>
  <Teleport v-if="settingsHost" :to="settingsHost">
    <ZugriffEinstellungen
      :grants="access.grants"
      :pregrants="access.pregrants"
      :now="now"
      @end="end"
      @pregrant="setPregrant"
    />
  </Teleport>
  <aside v-if="visibleRequests.length || access.suggestion" class="access-stack" :style="{ right: `${stackRight}px` }">
    <ZugriffVorschlag
      v-if="access.suggestion"
      :suggestion="access.suggestion"
      @open="openSuggestion"
      @dismiss="access.suggestion = undefined"
    />
    <ZugriffAnfrage
      v-for="request in visibleRequests"
      :key="request.id"
      :request="request"
      :count="access.requests.length"
      :language="language"
      @grant="(term) => grant(request, term)"
      @decline="decline(request)"
    />
  </aside>
  <div v-if="controlling" class="access-frame" aria-hidden="true" />
</template>

<style scoped>
/* Unten rechts über der Statusleiste, wie der Stapel der Hinweise (`OperationStack.vue`); lässt Klicks daneben durch. */
.access-stack {
  position: fixed;
  bottom: 42px;
  z-index: 25;
  display: grid;
  gap: 6px;
  width: min(340px, calc(100vw - 24px));
  max-height: calc(100vh - 120px);
  overflow: auto;
  pointer-events: none;
}

/* Option der Spec für 04: ein ruhiger Rahmen, solange jemand steuert; kein Leuchten, kein Atmen. */
.access-frame {
  position: fixed;
  inset: 0;
  z-index: 30;
  border: 1px solid var(--line-accent);
  pointer-events: none;
}
</style>
