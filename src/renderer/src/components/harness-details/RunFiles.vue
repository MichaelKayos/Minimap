<script setup lang="ts">
import { computed, ref } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import type { Turn } from '../../../../shared/harness/turns'
import RunLinks from './RunLinks.vue'
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const props = defineProps<{ turn: Turn; highlight?: number | undefined; runId?: string | undefined }>()
const visible = ref(false)
const files = computed(() => props.turn.changes ?? [])
const visibility = computed(() => (visible.value ? c.value.hide : c.value.sensitive))
const patches = computed(() => (visible.value ? files.value : []))
const fileTitle = (file: NonNullable<Turn['changes']>[number]) =>
  file.verified ? c.value.verified + ' · +' + file.added + ' −' + file.removed : c.value.observed
</script>
<template>
  <section>
    <h3>{{ c.diff }} · {{ files.length }}</h3>
    <p v-if="turn.omitted">{{ c.hiddenDiff }}</p>
    <p v-else-if="!files.length">{{ c.noFiles }}</p>
    <p v-if="turn.archivedDiffs" class="caption">{{ c.archivedDiffs }} · {{ turn.archivedDiffs }}</p>
    <p class="caption">{{ c.memory }} {{ c.privacy }}</p>
    <p v-if="turn.incomplete" class="caption">{{ c.fileHint }}</p>
    <button v-if="files.length" class="button small" @click="visible = !visible">
      {{ visibility }}
    </button>

    <details v-for="file in patches" :open="file.sequence === highlight" :key="file.sequence ?? file.path">
      <summary>{{ file.path }} · {{ fileTitle(file) }}</summary>
      <pre
        v-if="file.patch"
      ><span v-for="(line,i) in file.patch.split('\n')" :key="i" :class="{add:line.startsWith('+'),remove:line.startsWith('-')}">{{line}}</span></pre>
      <p v-if="file.clipped">{{ c.partial }}</p>
    </details>
    <RunLinks :turn="turn" :run-id="runId" />
  </section>
</template>
<style scoped>
details {
  border-bottom: 1px solid var(--line);
  padding: 10px 0;
}
summary {
  cursor: pointer;
}
pre {
  overflow: auto;
  max-height: 360px;
  user-select: text;
  background: var(--inset);
  padding: 8px;
}
pre span {
  display: block;
  min-height: 1.5em;
}
.add {
  color: var(--stage-teal);
}
.remove {
  color: var(--danger);
}
</style>
