<script setup lang="ts">
/**
 * Die Fußzeile einer Umgebung (EnvironmentView.vue): Pfad des Ordners und, in einem Repo,
 * der Git-Branch; mit nutzbarem Git daneben der Zustand des Checkouts (app-rahmen/48).
 * Branch und Zustand sind zusammen ein Knopf, der die Git-Leiste öffnet und schließt (git/06).
 * Dahinter die Wörter der Erweiterungen (erweiterungen/05) und im abgesicherten Start das leise Wort
 * „ohne Erweiterungen“ (erweiterungen/12, Abnahme 06); hier hört das Fenster auch, wenn der Kern eine abschaltet.
 * Dazwischen die Kontingente der Anbieter (`ProviderQuota.vue`).
 */
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { checkoutParts } from '../../frame/checkout-parts'
import { useGitBarStore } from '../../stores/git-bar'
import { useGitBranchStore } from '../../stores/git-branch'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useGitCheckoutStore } from '../../stores/git-checkout'
import { useUserExtensionsStore } from '../../stores/user-extensions'
import AppIcon from '../ui/AppIcon.vue'
import ProviderQuota from './ProviderQuota.vue'

defineProps<{ path: string }>()

const t = useMessages()
const slots = usePluginSlotsStore()
/** Der Git-Branch der Umgebung; den Beobachter teilt sie mit dem Umschalter der Titelzeile. */
const store = useGitBranchStore()
const { branch: gitBranch } = storeToRefs(store)
const checkoutStore = useGitCheckoutStore()
const gitBar = useGitBarStore()
const users = useUserExtensionsStore()
const { checkout } = storeToRefs(checkoutStore)
const parts = computed(() =>
  gitBranch.value && checkout.value ? checkoutParts(checkout.value, t.value.environment.view.checkout) : []
)
let release: (() => void) | undefined
let releaseCheckout: (() => void) | undefined
let releaseDisabled: (() => void) | undefined

onMounted(() => {
  release = store.watch()
  releaseCheckout = checkoutStore.watch()
  releaseDisabled = users.listen()
  void users.loadMode()
})
onBeforeUnmount(() => {
  release?.()
  releaseCheckout?.()
  releaseDisabled?.()
})
</script>

<template>
  <footer class="statusbar">
    <AppIcon name="folder" /> <span :title="path">{{ path }}</span>
    <button
      v-if="gitBranch"
      type="button"
      class="git-toggle"
      :aria-expanded="gitBar.open"
      aria-controls="environment-right-sidebar"
      :title="shortcut.titled(t.gitBar.toggle, 'git-bar-toggle')"
      @click="gitBar.toggle()"
    >
      <span class="branch" :title="t.environment.view.branch(gitBranch)">
        <AppIcon name="branch" /> <span>{{ gitBranch }}</span>
      </span>
      <span v-if="parts.length" class="checkout">
        <span
          v-for="part in parts"
          :key="part.kind"
          :data-kind="part.kind"
          :title="part.title"
          :aria-label="part.title"
          >{{ part.text }}</span
        >
      </span>
    </button>
    <component :is="item" v-for="(item, index) in slots.statusItems" :key="index" />
    <ProviderQuota />
    <span v-if="users.safeMode" class="safe-mode" data-safe-mode>{{ t.extensions.safeMode.word }}</span>
  </footer>
</template>

<style scoped>
.statusbar {
  grid-area: status;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 0 15px;
  background: var(--sidebar);
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: var(--text-s);
}

.statusbar span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.statusbar > .git-toggle {
  margin-inline-start: auto;
}

/* Abgesicherter Start (erweiterungen/12): ein leises Wort, nie gekürzt, ohne eigene Farbe. */
.statusbar > .safe-mode {
  flex: none;
  margin-inline-start: 10px;
}

/* Branch und Zustand als ein Knopf (git/06): ruhig wie Text, beim Überfahren und offen hinterlegt. */
.git-toggle {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 10px;
  min-width: 0;
  max-width: 60%;
  height: 24px;
  margin-left: 10px;
  padding: 0 8px;
  color: inherit;
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font-size: var(--text-s);
  cursor: pointer;
}

.git-toggle:hover {
  color: var(--text);
  background: var(--hover);
}

.git-toggle[aria-expanded='true'] {
  color: var(--text);
  background: var(--selected);
}

.git-toggle:focus-visible {
  outline-offset: -2px;
}

.statusbar .branch {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.statusbar .branch span {
  min-width: 0;
}

.checkout {
  display: flex;
  flex: none;
  align-items: center;
  gap: 10px;
}

.checkout [data-kind='clean'] {
  color: var(--green);
}

.checkout [data-kind='conflicts'] {
  color: var(--red);
}

/* Änderungen und Abstand zum Upstream in Stufen-Tönen: Gelb, Blau, Grün und Grau meinen Status (DESIGN.md). */
.checkout [data-kind='changes'] {
  color: var(--stage-violet);
}

.checkout [data-kind='ahead'] {
  color: var(--stage-teal);
}

.checkout [data-kind='behind'] {
  color: var(--stage-orchid);
}

.checkout [data-kind='operation'] {
  color: var(--amber);
}

.statusbar .ui-icon {
  flex: none;
  width: 13px;
  height: 13px;
}
</style>
