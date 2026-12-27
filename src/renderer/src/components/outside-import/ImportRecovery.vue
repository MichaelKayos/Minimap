<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useImportStore } from '../../stores/outside-import'
const store = useImportStore()
const messages = useMessages()
const t = computed(() => messages.value.outsideImport)
import type { ImportRun } from '../../../../shared/outside-import'
const props = defineProps<{ run: ImportRun; pending: number }>()
const recoverable = computed(
  () =>
    props.run.status !== 'running' &&
    props.run.items.some((item) => item.status === 'copied' || (item.status === 'copying' && item.written))
)
const confirm = ref(false)
const unavailable = computed(
  () => props.run.items.filter((i) => i.status === 'copied' && i.targetStamp && !i.backup && !i.directory).length
)
</script>
<template>
  <button
    v-if="run.status !== 'running'"
    type="button"
    class="button"
    data-import="repeat"
    :disabled="store.busy"
    @click="store.repeat(run)"
  >
    {{ t.repeat }}
  </button>
  <button
    v-if="run.status === 'interrupted' || (run.status === 'partial' && pending)"
    type="button"
    class="button"
    data-import="resume"
    :disabled="store.busy"
    @click="store.control(run.id, 'resume')"
  >
    {{ t.resume }}
  </button>
  <template v-if="recoverable">
    <button type="button" class="button" data-import="undo" :disabled="store.busy" @click="confirm = true">
      {{ t.undo }}
    </button>
    <p v-if="unavailable">{{ t.unavailable(unavailable) }}</p>
    <div v-if="confirm" class="counts">
      {{ t.undoNote }}
      <button type="button" class="button" :disabled="store.busy" @click="confirm = false">{{ t.cancel }}</button>
      <button
        type="button"
        class="button"
        data-import="confirm-undo"
        :disabled="store.busy"
        @click="
          confirm = false;
          store.control(run.id, 'undo')
        "
      >
        {{ t.undo }}
      </button>
    </div>
  </template>
</template>
<style scoped>
button + button {
  margin: 4px;
}
.counts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
</style>
