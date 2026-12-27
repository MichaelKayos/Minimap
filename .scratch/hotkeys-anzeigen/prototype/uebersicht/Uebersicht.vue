<script setup lang="ts">
// Der Pilot der Clickdummy-Werkbank (user-interface/17): das echte Fenster der App (`App.vue`) mit der echten Übersicht
// der Tastenkürzel (`KeyOverviewDialog.vue`). Neu ist hier nur, was der Browser nicht hat: das native Menü. Seine Taste
// (Cmd+/ unter macOS, F1 sonst, aus dem Befehls-Register) und „Hilfe → Tastenkürzel“ (Zustand „Übersicht offen“ im
// Panel) schalten die Übersicht wie das Menüereignis in `App.vue`. Zustand und Dialog folgen einander.
import { nextTick, onBeforeUnmount, watch } from 'vue'
import App from '@src/renderer/src/App.vue'
import { api } from '@src/renderer/src/app/api'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { appMenuCommands } from '@src/shared/app-menu-commands'
import { matchesKeys } from '@src/shared/command-keys'
import { useClickdummy } from '@clickdummy/kit'
import { closedState, queryOf } from './zustaende'

const { state } = useClickdummy()
const dialogs = useDialogsStore()
const isOpen = (): boolean => dialogs.open?.kind === 'key-overview'

/** Das Menü fängt seine Taste vor dem Fenster ab, auch im Terminal. */
function menuKey(event: KeyboardEvent): void {
  if (!matchesKeys(event, appMenuCommands['key-overview'].keys, api.host.id)) return
  event.preventDefault()
  event.stopPropagation()
  dialogs.toggleKeyOverview()
}
window.addEventListener('keydown', menuKey, { capture: true })
onBeforeUnmount(() => window.removeEventListener('keydown', menuKey, { capture: true }))

/** Tippt den Filter des Zustands ins Feld, wie ein Nutzer; der Dialog lädt nach und zeigt das Feld erst dann. */
async function typeQuery(query: string): Promise<void> {
  for (let tries = 0; tries < 100; tries++) {
    const field = document.querySelector<HTMLInputElement>('.key-overview input')
    if (field) {
      field.value = query
      field.dispatchEvent(new Event('input'))
      return
    }
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
}

watch(
  state,
  async (name) => {
    if (name === closedState) {
      if (isOpen()) dialogs.close('key-overview')
      return
    }
    if (!isOpen()) dialogs.openKeyOverview()
    await nextTick()
    await typeQuery(queryOf(name))
  },
  { immediate: true }
)

// Geht die Übersicht mit `?`, der Menütaste, Esc oder einem Klick daneben auf oder zu, folgt der Zustand.
watch(isOpen, (open) => {
  if (!open) state.value = closedState
  else if (state.value === closedState) state.value = 'offen'
})
</script>

<template>
  <App />
</template>
