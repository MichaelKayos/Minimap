<script setup lang="ts">
import { ArrowUp, ArrowDown } from '@lucide/vue'
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { emptyComposer } from '../../sessions/native-draft'
import { moveQueued, recoverQueued, type Draft } from '../../sessions/native-queue'
const props = defineProps<{ draft: Draft; index: number; locked: boolean; recover: boolean }>()
const queue = props.draft.queue
const messages = useMessages()
const t = computed(() => messages.value.nativeChat.queue)
const canRecover = computed(() => emptyComposer(props.draft) && !props.locked)
</script>
<template>
  <template v-if="queue.items.length > 1">
    <button
      type="button"
      class="button quiet up small"
      :title="t.earlier"
      :aria-label="t.earlier"
      :disabled="locked || index === 0"
      @click="moveQueued(draft, index, -1)"
    >
      <ArrowUp :size="14" aria-hidden="true" />
    </button>
    <button
      type="button"
      class="button quiet down small"
      :title="t.later"
      :aria-label="t.later"
      :disabled="locked || index === queue.items.length - 1"
      @click="moveQueued(draft, index, 1)"
    >
      <ArrowDown :size="14" aria-hidden="true" />
    </button>
  </template>
  <button
    v-if="recover"
    class="button quiet recover"
    type="button"
    :disabled="!canRecover"
    :title="canRecover ? t.recover : t.clear"
    @click="recoverQueued(draft, index)"
  >
    {{ t.recover }}
  </button>
</template>
<style scoped>
/* Nur ein Pfeil: schmaler als `.button.small`, fast quadratisch. */
.button {
  padding: 2px 5px;
}
</style>
