<script setup lang="ts">
/**
 * Der Clickdummy app-rahmen/83: das echte Fenster der App (`App.vue`) mit der neuen Seite Einstellungen. Die App hängt
 * ihre Seite (`SettingsPage.vue`) und Gliederung (`SettingsOutline.vue`) fest ein; der Rahmen blendet beide aus und
 * hängt den Entwurf per Teleport an ihre Stelle, ohne Code der App zu ändern. Neu ist sonst nur Strg/Cmd+,, das der
 * Browser nicht als Menü kennt: Es öffnet die Seite und setzt den Fokus ins Filterfeld (Entscheidung 7). Der Reiter
 * „Einstellungen“ der Inbox führt zur Gruppe Inbox der Seite, „Workflow konfigurieren“ zu Workflow › Board; beim Bau
 * tun das Inbox und Feature Backlog selbst.
 */
import { nextTick, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import App from '@src/renderer/src/App.vue'
import { api } from '@src/renderer/src/app/api'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useClickdummy } from '@clickdummy/kit'
import { useSettingsDraft } from './abschnitte'
import Gliederung from './Gliederung.vue'
import Seite from './Seite.vue'
import { stateOf } from './zustaende'
import './einstellungen.css'

const { state } = useClickdummy()
const actions = useSidebarActions()
const settings = useSettingsStore()
const draft = useSettingsDraft()
const outline = useTemplateRef<InstanceType<typeof Gliederung>>('outline')

/** Die Plätze der echten Seite und Gliederung; beide hängen aus, sobald man die Seite verlässt. */
const pageTarget = shallowRef<HTMLElement | null>(null)
const outlineTarget = shallowRef<HTMLElement | null>(null)
const observer = new MutationObserver(() => {
  pageTarget.value = document.querySelector<HTMLElement>('section.settings-page')
  outlineTarget.value = document.getElementById('sidebar-panel-settings')
})
observer.observe(document.body, { childList: true, subtree: true })
onBeforeUnmount(() => observer.disconnect())

async function until(test: () => unknown): Promise<void> {
  for (let tries = 0; tries < 200 && !test(); tries++) await new Promise((resolve) => setTimeout(resolve, 25))
}

/** Strg+, (macOS Cmd+,) öffnet die Seite und setzt den Fokus ins Filterfeld. */
async function openWithKey(event: KeyboardEvent): Promise<void> {
  const mod = api.host.id === 'darwin' ? event.metaKey : event.ctrlKey
  if (!mod || event.key !== ',' || event.shiftKey || event.altKey) return
  event.preventDefault()
  event.stopPropagation()
  settings.set('sidebarCollapsed', false)
  await actions.settings()
  await until(() => outline.value)
  await outline.value?.focusFilter()
}
const onKey = (event: KeyboardEvent): void => void openWithKey(event)

/** Der Reiter „Einstellungen“ der Inbox führt zur Gruppe Inbox der Seite (Entscheidung 1). */
async function inboxTab(event: MouseEvent): Promise<void> {
  if (!(event.target instanceof Element) || !event.target.closest('[data-inbox-tab="settings"]')) return
  event.preventDefault()
  event.stopPropagation()
  await actions.settings()
  draft.open('inbox-messages')
}
const onClick = (event: MouseEvent): void => void inboxTab(event)

window.addEventListener('click', onClick, { capture: true })
onBeforeUnmount(() => window.removeEventListener('click', onClick, { capture: true }))
window.addEventListener('keydown', onKey, { capture: true })
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, { capture: true }))

watch(
  state,
  async (name) => {
    const target = stateOf(name)
    await until(() => document.querySelector('.environment'))
    if (target.grid) {
      await actions.leaveSettings()
      return
    }
    settings.set('sidebarCollapsed', !!target.collapsed)
    await actions.settings()
    draft.query.value = target.query ?? ''
    draft.open(target.section, target.setting)
    await nextTick()
    if (target.disable) {
      await until(() => document.querySelector('[data-setting^="instance-"] input'))
      document.querySelector<HTMLInputElement>('[data-setting^="instance-"] input')?.click()
    }
  },
  { immediate: true }
)
</script>

<template>
  <App />
  <Teleport v-if="pageTarget" :to="pageTarget">
    <Seite />
  </Teleport>
  <Teleport v-if="outlineTarget" :to="outlineTarget">
    <Gliederung ref="outline" />
  </Teleport>
</template>

<style>
/* Die echte Seite und Gliederung weichen dem Entwurf. */
section.settings-page > :not(.settings-draft) {
  display: none;
}
section.settings-page {
  padding: 0;
}
#sidebar-panel-settings > :not(.sidebar-heading, .settings-outline) {
  display: none;
}
</style>
