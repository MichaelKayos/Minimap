<script setup lang="ts">
/**
 * Der Clickdummy mehrere-konten/05: das echte Fenster der App (`App.vue`) mit der echten Seite Einstellungen und dem
 * echten Startdialog. Neu sind der Abschnitt „Anbieter › Konten“ (`SettingsAccounts.vue`) und die Kontowahl
 * (`AccountChoice.vue`). Die App kennt beide noch nicht; der Rahmen hängt sie per Teleport ein, ohne Code der App zu
 * ändern:
 * - In der Gliederung steht „Konten“ als dritter Unterpunkt von Anbieter. Ein Klick darauf öffnet den Abschnitt
 *   „Verbindungen und Diagnose“ und legt den Entwurf mit eigenem Kopf darüber; jeder andere Eintrag schließt ihn.
 * - Im Startdialog steht die Kontowahl in der Zeile von Anbieter und Art, nur bei Claude Code mit mehr als einem Konto.
 *   Ist das gewählte Konto nicht bereit, sperrt der Rahmen „Starten“, wie es `startBlocked` beim Bau tun wird.
 */
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import App from '@src/renderer/src/App.vue'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useClickdummy } from '@clickdummy/kit'
import AccountChoice from './AccountChoice.vue'
import { byProvider } from './daten'
import SettingsAccounts from './SettingsAccounts.vue'
import { accountTexts } from './texte'
import { applyScene, sceneOf } from './zustaende'

const { state } = useClickdummy()
const actions = useSidebarActions()
const page = useSettingsPageStore()
const dialogs = useDialogsStore()
const newSession = useNewSessionStore()
const t = useMessages()
const words = accountTexts()

/** Ob „Anbieter › Konten“ gezeigt wird. */
const open = ref(false)
const outlineTarget = shallowRef<HTMLElement | null>(null)
const pageTarget = shallowRef<HTMLElement | null>(null)
const choiceTarget = shallowRef<HTMLElement | null>(null)
const provider = ref('')
const ready = ref(true)
const showChoice = computed(() => provider.value === 'claude' && byProvider('claude').length > 1)

/** Liest die Plätze aus dem DOM der App; sie hängen aus, sobald Seite, Gliederung oder Dialog gehen. */
function locate(): void {
  outlineTarget.value = document.querySelector<HTMLElement>(
    '#sidebar-panel-settings li:has(> button[data-group="providers"]) > ul'
  )
  pageTarget.value = document.querySelector<HTMLElement>('section.settings-page .settings-page-inner')
  if (!pageTarget.value) open.value = false
  const row = document.querySelector<HTMLElement>('.new-session-dialog .target-row')
  choiceTarget.value = row
  const select = row?.querySelector<HTMLSelectElement>('select.session-provider')
  provider.value = select ? select.value : row?.querySelector('strong') ? 'claude' : ''
  blockStart()
}
const observer = new MutationObserver(locate)
observer.observe(document.body, { childList: true, subtree: true })
onBeforeUnmount(() => observer.disconnect())

/** Sperrt „Starten“, solange das gewählte Konto nicht bereit ist. */
function blockStart(): void {
  const start = document.querySelector<HTMLButtonElement>('.new-session-dialog button.start')
  if (!start) return
  const blocked = showChoice.value && !ready.value
  if (blocked) start.setAttribute('disabled', '')
  else if (start.dataset['accountBlocked'] !== undefined) start.removeAttribute('disabled')
  if (blocked) start.dataset['accountBlocked'] = ''
  else delete start.dataset['accountBlocked']
}
watch([ready, showChoice], blockStart)

function guard(event: Event): void {
  if (!(event.target instanceof Element)) return
  // Ein Eintrag der Gliederung oder das Auswahlfeld darüber schließt den Entwurf.
  if (event.type === 'click' && event.target.closest('#sidebar-panel-settings button:not([data-section="accounts"])'))
    open.value = false
  if (event.type === 'change') {
    if (event.target.matches('.settings-page-pick')) open.value = false
    locate()
  }
  const blocked = showChoice.value && !ready.value && !!event.target.closest('.new-session-dialog')
  const starts =
    (event.type === 'click' && event.target.closest('.new-session-dialog button.start')) ||
    (event instanceof KeyboardEvent && event.key === 'Enter' && (event.metaKey || event.ctrlKey))
  if (blocked && starts) {
    event.preventDefault()
    event.stopPropagation()
  }
}
for (const type of ['click', 'change', 'keydown'] as const) window.addEventListener(type, guard, { capture: true })
onBeforeUnmount(() => {
  for (const type of ['click', 'change', 'keydown'] as const) window.removeEventListener(type, guard, { capture: true })
})

async function until(test: () => unknown): Promise<void> {
  for (let tries = 0; tries < 200 && !test(); tries++) await new Promise((resolve) => setTimeout(resolve, 25))
}

async function showAccounts(): Promise<void> {
  await actions.settings('connections')
  await until(() => pageTarget.value)
  open.value = true
  await nextTick()
  document.querySelector<HTMLElement>('.accounts-page h1')?.focus({ preventScroll: true })
}

function openFromOutline(): void {
  page.open('connections')
  void showAccounts()
}

watch(
  state,
  async (name) => {
    const scene = sceneOf(name)
    await until(() => document.querySelector('.environment'))
    dialogs.close('new-session')
    applyScene(scene)
    if (scene.view === 'start') {
      await actions.leaveSettings()
      newSession.openDialog()
      return
    }
    await showAccounts()
  },
  { immediate: true }
)
</script>

<template>
  <App />
  <Teleport v-if="outlineTarget" :to="outlineTarget">
    <li class="accounts-outline">
      <button type="button" data-section="accounts" :aria-current="open ? 'page' : undefined" @click="openFromOutline">
        {{ words.section }}
      </button>
    </li>
  </Teleport>
  <Teleport v-if="open && pageTarget" :to="pageTarget">
    <div class="accounts-page">
      <header class="settings-page-head">
        <h1 tabindex="-1"><span class="parent">{{ t.settingsPage.groups.providers }} /</span> {{ words.section }}</h1>
      </header>
      <SettingsAccounts />
    </div>
  </Teleport>
  <Teleport v-if="choiceTarget && showChoice" :to="choiceTarget">
    <AccountChoice class="accounts-slot" @ready="ready = $event" />
  </Teleport>
</template>

<style>
/* Der Entwurf liegt über dem Abschnitt „Verbindungen und Diagnose“, der darunter stehen bleibt. */
.settings-page-inner:has(> .accounts-page) > :not(.accounts-page) {
  display: none;
}
/* „Konten“ steht zwischen „Vorgaben“ und „Verbindungen und Diagnose“; solange er offen ist, ist nur er markiert. */
#sidebar-panel-settings li:has(> button[data-group='providers']) > ul > li:has(> button[data-section='connections']) {
  order: 2;
}
#sidebar-panel-settings .accounts-outline {
  order: 1;
}
#sidebar-panel-settings ul:has(> .accounts-outline > button[aria-current]) button[data-section='connections'] {
  background: none;
  color: var(--muted);
  font-weight: inherit;
}
.new-session-dialog .target-row > .accounts-slot {
  grid-column: 1 / 3;
}
</style>
