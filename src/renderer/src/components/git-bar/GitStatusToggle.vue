<script setup lang="ts">
/**
 * Der Eintrag der Erweiterung Git in der Fußzeile der Umgebung (architecture/130, `statusItems`): in einem Repo der
 * Git-Branch, mit nutzbarem Git daneben der Zustand des Checkouts (app-rahmen/48). Branch und Zustand sind zusammen
 * ein Knopf, der die Git-Leiste öffnet und schließt (git/06). Den Beobachter des Branches teilt er mit dem Umschalter
 * der Titelzeile.
 */
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { checkoutParts } from '../../git-bar/checkout-parts'
import { useGitBarStore } from '../../stores/git-bar'
import { useGitBranchStore } from '../../stores/git-branch'
import { useGitCheckoutStore } from '../../stores/git-checkout'
import AppIcon from '../ui/AppIcon.vue'

const t = useMessages()
const store = useGitBranchStore()
const { branch: gitBranch } = storeToRefs(store)
const checkoutStore = useGitCheckoutStore()
const gitBar = useGitBarStore()
const { checkout } = storeToRefs(checkoutStore)
const parts = computed(() =>
  gitBranch.value && checkout.value ? checkoutParts(checkout.value, t.value.environment.view.checkout) : []
)
let release: (() => void) | undefined
let releaseCheckout: (() => void) | undefined

onMounted(() => {
  release = store.watch()
  releaseCheckout = checkoutStore.watch()
})
onBeforeUnmount(() => {
  release?.()
  releaseCheckout?.()
})
</script>

<template>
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
</template>

<style scoped>
/* Branch und Zustand als ein Knopf (git/06): ruhig wie Text, beim Überfahren und offen hinterlegt. Er schiebt sich
   und die Wörter dahinter an das Ende der Fußzeile. */
.git-toggle {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 10px;
  min-width: 0;
  max-width: 60%;
  height: 24px;
  margin-inline-start: auto;
  padding: 0 8px;
  color: inherit;
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font-size: var(--text-s);
  cursor: pointer;
}

.git-toggle span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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

.branch {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.branch span {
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

.git-toggle .ui-icon {
  flex: none;
  width: 13px;
  height: 13px;
}
</style>
