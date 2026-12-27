<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import { queueActions } from '../../composables/use-native-draft'
import { useMessages } from '../../composables/use-i18n'
import { canPrepare, enqueue, canSteer, type Draft } from '../../sessions/native-queue'
import { isUnattended } from '../../../../shared/sessions/native-values'
const props = defineProps<{
  draft: Draft
  active: Extract<NativeSnapshot, { phase: 'active' }>
  capabilities?: NativeCapabilities | undefined
  ready: boolean
}>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChat.queue)
const actions = inject(queueActions, null)
const draft = props.draft
const canAdd = computed(() => props.ready && canPrepare(draft, props.capabilities))
const canQueue = computed(() => !draft.options || !isUnattended(draft.options.profile))
const full = computed(() => draft.queue.items.length >= 50)

const failed = ref(false)
const canRedirect = computed(
  () =>
    props.capabilities?.features.steer === 'confirmed' &&
    canSteer(draft) &&
    !props.active.pending.length &&
    !props.active.control
)
watch(
  () => draft.text,
  () => {
    failed.value = false
  }
)
async function steer() {
  if (canRedirect.value && props.ready) failed.value = !(await actions?.steer())
}

function add() {
  if (canAdd.value) enqueue(draft, props.active)
}
</script>
<template>
  <div class="queue controls">
    <button
      v-if="canRedirect"
      type="button"
      class="button quiet steer small"
      :disabled="!ready"
      :title="t.steerStatus"
      @click="steer"
    >
      {{ t.steer }}
    </button>
    <span v-if="full">{{ t.full }}</span>
    <button
      v-else-if="canQueue"
      type="button"
      class="button quiet enqueue small"
      :disabled="!canAdd"
      :title="t.hint"
      @click="add"
    >
      {{ t.add }}
    </button>
    <span v-else>{{ t.restricted }}</span>
    <span v-if="failed" role="alert">{{ t.rejected }}</span>
  </div>
</template>
<style scoped>
.steer.button {
  color: var(--accent);
}
</style>
