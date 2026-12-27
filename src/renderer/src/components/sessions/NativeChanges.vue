<script setup lang="ts">
import { inject, computed, defineAsyncComponent, nextTick, ref, watch } from 'vue'
import { deskKey } from '../../composables/use-native-desk'
import { Files } from '@lucide/vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { changeCount } from '../../sessions/native-changes'

const NativeChangesDialog = defineAsyncComponent(() => import('./NativeChangesDialog.vue'))
const props = defineProps<{ snapshot: NativeSnapshot; disabled: boolean }>()
const emit = defineEmits<{ focus: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChanges)
const visible = ref(false)
const desk = inject(deskKey, null)
function display(event: MouseEvent) {
  if (desk && !props.disabled)
    desk.show('changes', event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined)
  else visible.value = true
}
const totals = ref<ReturnType<typeof changeCount>>()
let attempt = 0
async function refresh() {
  const mine = ++attempt
  if (props.snapshot.phase === 'active') return
  try {
    const reply = await api.native.changes({ sessionId: props.snapshot.sessionId, scope: 'session' })
    if (mine === attempt) totals.value = 'value' in reply ? changeCount(reply.value.files) : undefined
  } catch {
    if (mine === attempt) totals.value = undefined
  }
}
watch(
  [() => props.snapshot.sessionId, () => props.snapshot.phase],
  (_value, previous) => {
    if (previous?.[0] !== props.snapshot.sessionId) totals.value = undefined
    void refresh()
  },
  { immediate: true }
)
function close(focus: boolean) {
  visible.value = false
  if (focus) void nextTick(() => emit('focus'))
  void refresh()
}
</script>
<template>
  <button
    type="button"
    class="button quiet changes"
    :title="t.open"
    :aria-label="t.open"
    aria-haspopup="dialog"
    @click="display"
  >
    <Files :size="15" aria-hidden="true" />
    <span class="title">{{ t.title }}</span>
    <template v-if="totals?.count">
      <span>{{ totals.count }}</span>
      <span class="added">+{{ totals.added }}</span><span class="removed">−{{ totals.removed }}</span>
    </template>
  </button>
  <NativeChangesDialog
    v-if="visible"
    :key="snapshot.sessionId"
    :snapshot="snapshot"
    :disabled="disabled"
    @close="close"
  />
</template>
<style scoped>
.changes {
  gap: 5px;
  min-height: 30px;
  padding: 0 6px;
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}
.added {
  color: var(--green);
}
.removed {
  color: var(--red);
}
@container (max-width:680px) {
  .added,
  .removed {
    display: none;
  }
}
@container (max-width:500px) {
  .title {
    display: none;
  }
}
</style>
