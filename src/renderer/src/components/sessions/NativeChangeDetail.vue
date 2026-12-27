<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ChangeFile, ChangeAction } from '../../../../shared/sessions/native-changes'
import { useMessages } from '../../composables/use-i18n'
import { diffSections, type LinePick } from '../../sessions/native-changes'
import NativeChangeActions from './NativeChangeActions.vue'
import NativeChangeHunk from './NativeChangeHunk.vue'
const props = defineProps<{
  file: ChangeFile
  marked: boolean
  showEditor: boolean
  disabled: boolean
  readOnly: boolean
  canComment: boolean
  pick: LinePick | undefined
}>()
defineEmits<{ request: [action: ChangeAction, hunk?: number]; open: []; toggle: []; select: [point: LinePick] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChanges)
const review = computed(() => messages.value.nativeChat.review)
const split = defineModel<boolean>({ required: true })
const limit = ref(25)
const sections = computed(() => diffSections(props.file, split.value))
const visible = computed(() => sections.value.slice(0, limit.value))
const actions = computed(() => (props.file.state === 'unavailable' ? [] : props.file.actions))
</script>
<template>
  <section class="detail" :aria-label="file.entry">
    <div class="top">
      <div class="row">
        <strong><bdi>{{ file.entry }}</bdi></strong>
        <div class="segmented">
          <button type="button" :aria-pressed="!split" @click="split = false">{{ t.unified }}</button>
          <button type="button" :aria-pressed="split" @click="split = true">{{ t.split }}</button>
        </div>
      </div>
      <div class="row controls">
        <span>{{ t.origin[file.origin] }}</span>
        <button v-if="showEditor" type="button" class="button quiet small" :disabled="disabled" @click="$emit('open')">
          {{ t.openFile }}
        </button>
        <button
          v-if="sections.length"
          type="button"
          class="button mark small"
          :aria-pressed="marked"
          :disabled="disabled"
          @click="$emit('toggle')"
        >
          {{ marked ? review.checked : review.mark }}
        </button>
      </div>
    </div>
    <div class="row file-actions" v-if="actions.length">
      <span>{{ t.file }}</span>
      <NativeChangeActions :actions="actions" :disabled="readOnly" @request="(action) => $emit('request', action)" />
    </div>
    <p v-if="!sections.length">{{ t.noDiff }}</p>
    <p v-else-if="canComment">{{ t.scopeHint }}</p>
    <NativeChangeHunk
      v-for="section in visible"
      :key="section.index"
      :section="section"
      :split="split"
      :pick="pick"
      :actions="actions"
      :read-only="readOnly"
      :can-comment="canComment"
      @select="$emit('select', $event)"
      @request="(action, index) => $emit('request', action, index)"
    />
    <button v-if="sections.length > limit" type="button" class="button small" @click="limit += 25">{{ t.more }}</button>
  </section>
</template>
<style scoped>
.detail {
  min-width: 0;
  overflow: auto;
  padding: 0 12px;
}
.top {
  position: sticky;
  top: 0;
  background: var(--surface);
  padding-block: 12px;
  border-bottom: 1px solid var(--line);
}
.row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  color: var(--muted);
  font-size: var(--text-s);
}
strong {
  color: var(--text);
  margin-right: auto;
  font-size: var(--text-m);
  overflow-wrap: anywhere;
  user-select: text;
}
.controls {
  margin-top: 7px;
}
.row span {
  margin-right: auto;
}
.mark[aria-pressed='true'] {
  border-color: var(--line-accent);
  color: var(--accent);
  background: var(--selected);
}
.file-actions {
  margin-top: 8px;
}
p {
  color: var(--muted);
  margin: 8px 0;
  font-size: var(--text-s);
}
@media (max-height: 520px), (max-width: 560px) {
  .top {
    position: static;
  }
}
</style>
