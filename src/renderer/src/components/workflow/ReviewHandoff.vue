<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { TicketHandoff } from '../../composables/use-ticket-handoff'
import PointAssetLink from './PointAssetLink.vue'
defineProps<{ model: TicketHandoff; path: string; disabled: boolean }>()
const t = useMessages()
const words = computed(() => t.value.workflow.handoff)
</script>
<template>
  <p v-if="model.failed" role="alert">{{ words.failed }}</p>
  <div v-if="model.rows.length" class="handoff">
    <details>
      <summary>{{ words.scope }} <span>{{ words.count(model.preview.length, model.rows.length) }}</span></summary>
      <fieldset class="choice-list" :disabled="disabled || model.loading">
        <label v-for="row in model.rows" :key="row.key">
          <input
            type="checkbox"
            :name="row.kind"
            :checked="row.checked"
            @change="model.choose(row.key, ($event.target as HTMLInputElement).checked)"
          />
          <span><strong>{{ row.title }}</strong><span class="note-text">{{ row.text }}</span></span>
        </label>
      </fieldset>
    </details>
    <div class="handoff-preview" aria-live="polite" :aria-label="words.preview">
      <small v-if="!model.preview.length">{{ words.none }}</small>
      <div v-for="row in model.preview" :key="row.key">
        <PointAssetLink v-if="row.kind === 'asset'" :path="path" :file="row.asset" />
        <template v-else
          ><small>{{ row.title }}</small>
          <p>{{ row.text }}</p></template
        >
      </div>
    </div>
  </div>
  <div v-if="model.available" class="chat-context">
    <label
      ><input
        class="link-chat"
        type="checkbox"
        :disabled="disabled"
        :checked="model.linked"
        @change="model.setLinked(($event.target as HTMLInputElement).checked)"
      />{{ words.link }}</label
    >
    <small>{{ words.warning }}</small>
  </div>
</template>
<style scoped>
.handoff {
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
summary,
label {
  cursor: pointer;
}
summary,
.handoff-preview {
  padding: 10px 12px;
}
summary span,
small {
  font-size: var(--text-s);
  color: var(--muted);
}
summary span {
  margin-inline-start: 6px;
}
fieldset {
  padding: 0 12px;
  border: 0;
  margin: 0;
  min-width: 0;
}
label {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding-block: 5px;
}
.note-text,
p {
  display: block;
  white-space: pre-wrap;
  line-height: 1.5;
  margin: 2px 0;
}
.handoff-preview {
  display: grid;
  gap: 8px;
  border-top: 1px solid var(--line);
  background: var(--sidebar);
  max-height: 14rem;
  overflow: auto;
}
</style>
