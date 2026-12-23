<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ImportRun } from '../../../../shared/outside-import'
import { useMessages } from '../../composables/use-i18n'
import { useImportStore } from '../../stores/outside-import'
import { report } from '../../../../shared/import-report'
import { bytesLabel } from '../../outside-import/plan'
import ImportRecovery from './ImportRecovery.vue'
const limit = ref(100)
const props = defineProps<{ run: ImportRun }>()
const store = useImportStore()
const messages = useMessages()
const t = computed(() => messages.value.outsideImport)
const counts = computed(() => (store.progress?.id === props.run.id ? store.progress.counts : report(props.run.items)))
</script>
<template>
  <article :data-run-status="run.status">
    <header>
      <strong>{{ t.status[run.status] }}</strong><time>{{ new Date(run.started).toLocaleString() }}</time>
    </header>
    <p>{{ run.sources.join(', ') }} → {{ run.options.target || t.root }}</p>
    <p v-if="run.reason" role="alert">{{ t.reason[run.reason] }}</p>
    <div>{{ t.report(counts.files, bytesLabel(counts.bytes)) }}</div>
    <div class="counts">
      <span v-for="(label, key) in t.step" :key="key" v-show="counts[key]">{{ label }} {{ counts[key] }}</span>
    </div>
    <div v-if="run.status === 'running'" class="counts">
      <progress :value="counts.files - counts.pending - counts.copying" :max="counts.files || 1"></progress>
      <button type="button" class="button" data-import="cancel" @click="store.control(run.id, 'cancel')">
        {{ t.cancel }}
      </button>
    </div>
    <details v-if="store.history">
      <summary>{{ t.details }}</summary>
      <div v-for="(item, index) in run.items.slice(0, limit)" :key="index" class="detail">
        {{ t.step[item.status] }} · {{ item.source }} → {{ item.target }}
        <span v-if="item.reason">{{ t.reason[item.reason] }}</span>
      </div>
      <button type="button" v-if="limit < run.items.length" class="button" @click="limit += 100">{{ t.more }}</button>
    </details>
    <ImportRecovery :run="run" :pending="counts.pending" />
  </article>
</template>
<style scoped>
details {
  margin: 12px 0;
}
.detail {
  padding: 6px 0;
  font-size: var(--text-s);
}
article {
  padding: 14px 0;
  border-top: 1px solid var(--line);
  overflow-wrap: anywhere;
}
header,
.counts {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
time,
.counts {
  font-size: var(--text-s);
  color: var(--muted);
}
.counts {
  margin: 8px 0;
}
progress {
  flex: 1;
}
</style>
