<script setup lang="ts">
/**
 * Fetch, Pull und Push als Zeichen rechts im Kopf der Git-Leiste
 * (git-integration/08, I7, I17). Läuft nur auf Klick, nie im Hintergrund.
 * Liest beim Einhängen und bei geändertem Checkout-Stand den Zeitpunkt des
 * letzten Fetch (`FETCH_HEAD`) und die Remotes.
 */
import { computed, onMounted, watch } from 'vue'
import type { WorkingState } from '../../../../shared/git/working-changes'
import { useMessages } from '../../composables/use-i18n'
import { pushCaption, canFetch, canPull, canPush } from '../../git-bar/sync-rules'
import { useGitActionsStore } from '../../stores/git-actions'
import { useGitCheckoutStore } from '../../stores/git-checkout'
import { useGitSyncStore } from '../../stores/git-sync'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ state: WorkingState }>()

const t = useMessages()
const actions = useGitActionsStore()
const checkout = useGitCheckoutStore()
const sync = useGitSyncStore()

const busy = computed(() => actions.running !== undefined)
const runningKind = computed(() => actions.running?.action.kind)
const ahead = computed(() => checkout.checkout?.ahead ?? 0)
const behind = computed(() => checkout.checkout?.behind ?? 0)

const fetchAllowed = computed(() => canFetch(props.state, busy.value))
const pullAllowed = computed(() => canPull(props.state, busy.value))
const pushAllowed = computed(() => canPush(props.state, checkout.checkout, busy.value))

const pullLabel = computed(() => t.value.gitSync.pullCount(behind.value))
const pushLabel = computed(() => pushCaption(props.state, ahead.value))
const pushBusy = computed(
  () => runningKind.value === 'push' || runningKind.value === 'push-upstream' || runningKind.value === 'force-push'
)

onMounted(() => void sync.loadSyncInfo())
watch(
  () => checkout.checkout,
  () => void sync.loadSyncInfo()
)
</script>

<template>
  <span class="sync-actions">
    <button
      type="button"
      class="icon-button"
      :class="{ busy: runningKind === 'fetch' }"
      data-action="fetch"
      :aria-label="t.gitSync.fetch"
      :title="t.gitSync.fetch"
      :disabled="!fetchAllowed"
      @click="sync.fetch()"
    >
      <AppIcon name="fetch" />
    </button>
    <button
      type="button"
      class="icon-button"
      :class="{ busy: runningKind === 'pull' }"
      data-action="pull"
      :aria-label="pullLabel"
      :title="pullLabel"
      :disabled="!pullAllowed"
      @click="sync.pull()"
    >
      <AppIcon name="pull" />
    </button>
    <button
      type="button"
      class="icon-button"
      :class="{ busy: pushBusy }"
      data-action="push"
      :aria-label="pushLabel"
      :title="pushLabel"
      :disabled="!pushAllowed"
      @click="sync.push()"
    >
      <AppIcon name="push" />
    </button>
  </span>
</template>

<style scoped>
.sync-actions {
  display: flex;
  flex: none;
  gap: 0;
}

.sync-actions .icon-button {
  width: 26px;
  height: 26px;
}

.sync-actions .icon-button :deep(.ui-icon) {
  width: 15px;
  height: 15px;
}

.sync-actions .icon-button.busy {
  color: var(--text);
  background: var(--hover);
}
</style>
