<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import type { GuidePoint } from '../../workflow/guide-points'
import { useMessages } from '../../composables/use-i18n'
import { usePointEvidence } from '../../composables/use-point-evidence'
import PointAssetLink from './PointAssetLink.vue'
const props = defineProps<{ ticket: Ticket; point: GuidePoint }>()
const t = useMessages()
const words = computed(() => t.value.workflow.pointEvidence)
const picker = useTemplateRef('picker')
const opened = ref(false)
const { target, current, count, dirty, error, busy, text, select, add, remove, save } = usePointEvidence(
  () => props.ticket.path,
  () => props.point
)
function receive(files: FileList | undefined, event: Event) {
  if (!files?.length) return
  event.preventDefault()
  opened.value = true
  void add([...files])
}
function picked(event: Event) {
  const input = picker.value
  if (!input?.files) return
  receive(input.files, event)
  input.value = ''
}
</script>
<template>
  <details
    class="point-evidence"
    :open="opened"
    @toggle="opened = ($event.target as HTMLDetailsElement).open"
    @dragover.prevent
    @drop.prevent.stop="receive($event.dataTransfer?.files, $event)"
    @paste="receive($event.clipboardData?.files, $event)"
  >
    <summary>{{ count ? words.count(count) : words.add }}</summary>
    <div class="targets" role="group" :aria-label="words.target">
      <button
        v-for="kind in ['point', 'objection'] as const"
        :key="kind"
        class="button quiet"
        :aria-pressed="kind === target"
        type="button"
        :disabled="busy"
        @click="select(kind)"
      >
        {{ words[kind] }}
      </button>
    </div>
    <label>{{ words.text }}<textarea rows="2" maxlength="50000" v-model="text" :disabled="busy" /></label>
    <button type="button" class="button quiet save-evidence" :disabled="busy || !dirty" @click="save()">
      {{ words.save }}
    </button>
    <div class="drop" tabindex="0">
      <input ref="picker" hidden type="file" multiple @change="picked" />
      <button type="button" class="button quiet" :disabled="busy" @click="picker?.click()">{{ words.pick }}</button>
      <span>{{ words.drop }}</span>
    </div>
    <ul v-if="current?.files.length">
      <li v-for="file in current.files" :key="file.id">
        <PointAssetLink :path="ticket.path" :file="file" />
        <button
          class="button quiet"
          type="button"
          :aria-label="words.remove(file.name)"
          :disabled="busy"
          @click="remove(file.id)"
        >
          ×
        </button>
      </li>
    </ul>
    <p v-if="error" role="alert">{{ words.reason[error] }}</p>
  </details>
</template>
<style scoped>
.point-evidence {
  min-width: 0;
  margin-block: 8px 14px;
  font-size: var(--text-m);
}
summary {
  cursor: pointer;
  color: var(--accent);
  width: fit-content;
}
.targets,
.drop,
li {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-block: 8px;
  flex-wrap: wrap;
}
.targets [aria-pressed='true'] {
  color: var(--text);
  background: var(--accent-bg);
}
.drop {
  padding: 10px;
  border: 1px dashed var(--line-strong);
  color: var(--muted);
  border-radius: var(--radius-m);
}
textarea {
  box-sizing: border-box;
  display: block;
  width: 100%;
  margin-top: 5px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  background: var(--base);
  color: var(--text);
  font: inherit;
  padding: 8px;
  resize: vertical;
}
ul {
  list-style: none;
  padding: 0;
}
li {
  justify-content: space-between;
  overflow-wrap: anywhere;
}
[role='alert'] {
  color: var(--red);
}
</style>
