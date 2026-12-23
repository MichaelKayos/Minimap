<script setup lang="ts">
/**
 * Die Versionshistorie einer Frage (agent-driven-interactions/17, Q34): die Fassungen, die neueste zuerst. Eine frühere
 * lässt sich mit der gezeigten vergleichen und, solange die Frage offen ist, als neuer Stand öffnen.
 */
import { computed, onMounted } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import { useVersionHistory } from '../../composables/use-version-history'
import AppIcon from '../ui/AppIcon.vue'
import DiffBody from '../ui/DiffBody.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import InteractionVersionRow from './InteractionVersionRow.vue'

const props = defineProps<{ item: FrameItem }>()
const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.versions)
const history = useVersionHistory(() => props.item)
const { entries, loading, compared, problem, restored } = history
/** Wiederherstellen nur bei einer offenen Frage; eine beantwortete gehört zu ihrer Fassung. */
const restorable = computed(() => props.item.state === 'pending' || props.item.state === 'published')
const diffWords = computed(() => ({ binary: '', empty: words.value.unchanged, truncated: '' }))

onMounted(() => void history.load())
</script>

<template>
  <ModalDialog class="modal-dialog versions-dialog" :aria-label="words.history" return-focus @close="emit('close')">
    <header class="versions-head">
      <h2>{{ words.history }}</h2>
      <button type="button" class="button quiet square" :aria-label="words.close" @click="emit('close')">
        <AppIcon name="close" />
      </button>
    </header>
    <p v-if="restored" class="status" role="status" data-test="version-restored">{{ words.restored(restored) }}</p>
    <p v-if="problem" class="problem" role="alert" data-test="version-problem">{{ words.failed[problem] }}</p>
    <LoadingNotice v-if="loading && !entries" :label="words.loading" />
    <ol v-else class="versions" data-test="version-list">
      <InteractionVersionRow
        v-for="entry in entries"
        :key="entry.version"
        :entry="entry"
        :restorable="restorable"
        @compare="history.compare(entry.version)"
        @restore="history.restore(entry.version)"
      />
    </ol>
    <DiffBody
      v-if="compared"
      :label="words.diff(compared.version, item.version)"
      :view="compared.diff"
      :truncated="false"
      :failure="undefined"
      :words="diffWords"
      wrap
    />
  </ModalDialog>
</template>

<style scoped>
.versions-dialog {
  display: grid;
  gap: 12px;
  width: min(720px, calc(100vw - 48px));
}

.versions-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.versions-head h2 {
  margin: 0;
  font-size: var(--text-l);
}

.versions {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.problem,
.status {
  margin: 0;
}
</style>
