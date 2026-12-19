<script setup lang="ts">
/** Die Knöpfe einer Ableitung, solange sie nicht redigiert wird (M15, Ticket 64). */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextDerivationsStore } from '../../stores/work-context-derivations'
import { canRecreate, canRelease } from '../../work-contexts/derivations'
import type { DerivationView } from '../../../../shared/work-contexts/derivations'

defineProps<{ id: string; item: DerivationView }>()
defineEmits<{ redact: [] }>()

const t = useMessages()
const words = computed(() => t.value.workContextDerivations)
const store = useWorkContextDerivationsStore()
</script>

<template>
  <button
    v-if="canRecreate(item)"
    type="button"
    class="button small"
    :disabled="store.busy"
    @click="store.overview(id, item.id)"
  >
    {{ words.recreate }}
  </button>
  <button type="button" class="button small" @click="$emit('redact')">
    {{ words.redact }}
  </button>
  <button
    v-if="canRelease(item)"
    type="button"
    class="button small"
    :disabled="store.busy"
    @click="store.release(id, item)"
  >
    {{ item.status.state === 'unconfirmed' ? words.confirmOrigin : words.release }}
  </button>
  <button type="button" class="button small quiet" :disabled="store.busy" @click="store.discard(id, item.id)">
    {{ words.discard }}
  </button>
</template>
