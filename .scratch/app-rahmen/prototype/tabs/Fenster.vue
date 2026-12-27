<script setup lang="ts">
/**
 * Der Clickdummy app-rahmen/tabs: das echte Fenster der App (`App.vue`) mit der Leiste der Tabs über dem Hauptbereich.
 * Die Leiste hängt per Teleport in einen Platz, den der Rahmen oben in `main.workspace` einsetzt, ohne Code der App zu
 * ändern. Ein Tab nach vorn stellt seine `View` im echten View-Store her; was die App selbst öffnet, verteilt
 * `use-tabs.ts`. Kürzel: im Browser mit Alt statt Strg, weil Strg+Tab, Strg+W und Strg+Ziffer dem Browser gehören.
 */
import { onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import App from '@src/renderer/src/App.vue'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useClickdummy } from '@clickdummy/kit'
import { byDigit, neighbour } from './tabs'
import TabLeiste from './TabLeiste.vue'
import { useTabs } from './use-tabs'
import { scenarioOf } from './zustaende'

const { state } = useClickdummy()
const tabs = useTabs()
const allTabs = ref(false)

/** Der Platz der Leiste: erstes Kind von `main.workspace`, vor `.content`. */
const slot = shallowRef<HTMLElement | null>(null)
const observer = new MutationObserver(() => {
  const main = document.querySelector<HTMLElement>('main.workspace')
  if (!main || main.querySelector(':scope > .tab-slot')) return
  const element = document.createElement('div')
  element.className = 'tab-slot'
  main.prepend(element)
  slot.value = element
})
observer.observe(document.body, { childList: true, subtree: true })
onBeforeUnmount(() => observer.disconnect())

async function until(test: () => unknown): Promise<void> {
  for (let tries = 0; tries < 200 && !test(); tries++) await new Promise((resolve) => setTimeout(resolve, 25))
}

let stopRouting: (() => void) | undefined
watch(
  state,
  async (name) => {
    await until(() => document.querySelector('.environment') && slot.value)
    const view = useViewStore()
    stopRouting ??= view.onNavigated((change) => tabs.route(change))
    const scenario = scenarioOf(name)
    allTabs.value = false
    await tabs.load(scenario.tabs())
    allTabs.value = !!scenario.allTabs
  },
  { immediate: true }
)
onBeforeUnmount(() => stopRouting?.())

/**
 * Kürzel der Tabs (Entscheidung 10). In der App Strg (macOS Cmd); im Browser fängt der Browser Strg+Tab, Strg+W und
 * Strg+Ziffer selbst, darum nimmt der Clickdummy zusätzlich Alt.
 */
function onKey(event: KeyboardEvent): void {
  const list = tabs.tabs.value
  if (!list.list.length) return
  const mod = event.altKey || event.ctrlKey || event.metaKey
  if (!mod) return
  const run = (action: () => unknown): void => {
    event.preventDefault()
    event.stopPropagation()
    void action()
  }
  if (event.ctrlKey && event.key === 'Tab') run(() => tabs.show(neighbour(list, event.shiftKey ? -1 : 1)))
  else if (event.shiftKey) return
  else if (event.key === 'PageDown') run(() => tabs.show(neighbour(list, 1)))
  else if (event.key === 'PageUp') run(() => tabs.show(neighbour(list, -1)))
  else if (/^[1-9]$/.test(event.key)) {
    const id = byDigit(list, Number(event.key))
    if (id !== undefined) run(() => tabs.show(id))
  } else if (event.altKey && (event.key === 'w' || event.key === 'W')) run(() => tabs.close(list.active))
  else if (event.altKey && (event.key === 't' || event.key === 'T')) run(() => tabs.newWorkspace())
}
window.addEventListener('keydown', onKey, { capture: true })
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, { capture: true }))
</script>

<template>
  <App />
  <Teleport v-if="slot" :to="slot">
    <TabLeiste :all-tabs="allTabs" />
  </Teleport>
</template>
