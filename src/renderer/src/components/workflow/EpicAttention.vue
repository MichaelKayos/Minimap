<script setup lang="ts">
/** Wer im Epic dich braucht oder läuft: eine Zeile, höchstens zwei Namen je Gruppe (`attentionLine`). */
import { computed } from 'vue'
import type { attentionLine } from '../../../../shared/workflow/backlog'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ line: ReturnType<typeof attentionLine> }>()

const t = useMessages()
const words = computed(() => t.value.workflow.features.epics)
</script>

<template>
  <span class="epic-attention">
    <span v-if="line.needsYou" class="grp">
      <span class="chip status-needs-you">
        <span class="dot status-dot" aria-hidden="true"></span>
        <span class="status-word">{{ words.needsYou }}</span>
      </span>
      <span class="names">{{ line.needsYou.names.join(', ') }}</span>
      <span v-if="line.needsYou.more" class="more">{{ words.more(line.needsYou.more) }}</span>
    </span>
    <span v-if="line.running" class="grp">
      <span class="chip status-running">
        <span class="dot status-dot" aria-hidden="true"></span>
        <span class="status-word">{{ words.running }}</span>
      </span>
      <span class="names">{{ line.running.names.join(', ') }}</span>
      <span v-if="line.running.more" class="more">{{ words.more(line.running.more) }}</span>
    </span>
  </span>
</template>

<style scoped>
.epic-attention {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 16px;
  margin-top: 4px;
  font-size: var(--text-s);
}

.grp {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.chip {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.names {
  color: var(--text);
  overflow-wrap: anywhere;
}

.more {
  color: var(--muted);
}
</style>
