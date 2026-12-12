<script setup lang="ts">
/**
 * Die Fußzeile einer Umgebung (EnvironmentView.vue): Pfad des Ordners und, in einem Repo,
 * der Git-Branch; mit nutzbarem Git daneben der Zustand des Checkouts (app-rahmen/48).
 */
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { checkoutParts } from '../../frame/checkout-parts'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import { useGitBranchStore } from '../../stores/git-branch'
import { useGitCheckoutStore } from '../../stores/git-checkout'
import { useViewStore } from '../../stores/view'
import { useWorkspaceLibraryStore } from '../../stores/workspace-library'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{ path: string }>()

const t = useMessages()
const library = useWorkspaceLibraryStore()
const view = useViewStore()
const activeName = computed(() => {
  if (!view.arrangement) return undefined
  const name = library.activeName ?? t.value.workspace.current
  return view.arrangement.fixed ? t.value.workspace.fixedName(name) : name
})
const delivery = useInboxDelivery()
/** Der Git-Branch der Umgebung; den Beobachter teilt sie mit dem Umschalter der Titelzeile. */
const store = useGitBranchStore()
const { branch: gitBranch } = storeToRefs(store)
const checkoutStore = useGitCheckoutStore()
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
  <footer class="statusbar">
    <AppIcon name="folder" /> <span :title="path">{{ path }}</span>
    <span class="workspace-context" :title="activeName">{{ activeName }}</span>
    <span v-if="gitBranch" class="branch" :title="t.environment.view.branch(gitBranch)">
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
    <span v-if="delivery.snapshot.settings.paused" class="inbox-paused">{{ t.inbox.delivery.settings.paused }}</span>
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

.workspace-context {
  min-width: 0;
  max-width: 35%;
  margin-inline-start: auto;
}

.statusbar .branch {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 40%;
  margin-left: 10px;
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

.inbox-paused {
  color: var(--red);
  font-weight: 600;
}

.statusbar .ui-icon {
  flex: none;
  width: 13px;
  height: 13px;
}
</style>
