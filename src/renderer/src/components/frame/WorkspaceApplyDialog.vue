<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { Layout } from '../../frame/layout'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import WorkspaceMiniature from './WorkspaceMiniature.vue'

const props = defineProps<{ name: string; layout: Layout; used: number; capacity: number; fits: boolean }>()
const emit = defineEmits<{ close: []; apply: [mode: 'keep' | 'empty']; other: [] }>()
const t = useMessages()
const w = computed(() => t.value.workspace)
const mode = ref<'keep' | 'empty'>(props.fits ? 'keep' : 'empty')
</script>

<template>
  <ModalDialog class="modal-dialog workspace-apply" aria-labelledby="workspace-apply-title" @close="emit('close')">
    <header class="dialog-heading">
      <h1 id="workspace-apply-title">{{ w.apply(name) }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.cancel" @click="emit('close')">
        <AppIcon name="close" />
      </button>
    </header>
    <div class="workspace-apply-body">
      <div class="workspace-apply-preview">
        <WorkspaceMiniature :layout="layout" />
        <strong>{{ w.count(capacity) }}</strong>
      </div>
      <fieldset v-if="fits" class="workspace-apply-options">
        <legend class="visually-hidden">{{ w.apply(name) }}</legend>
        <label>
          <input v-model="mode" type="radio" value="empty" />
          <span>{{ w.empty }}</span>
        </label>
        <label>
          <input v-model="mode" type="radio" value="keep" />
          <span>{{ w.keep }}<small>{{ w.occupied(used, capacity) }}</small></span>
        </label>
      </fieldset>
      <p v-else class="workspace-capacity-message">{{ w.tooSmall(used, capacity) }}</p>
    </div>
    <div class="actions">
      <button type="button" class="button" @click="emit('close')">{{ t.sessionDialogs.cancel }}</button>
      <template v-if="fits">
        <button type="button" class="button primary" autofocus @click="emit('apply', mode)">
          {{ mode === 'keep' ? w.take : w.empty }}
        </button>
      </template>
      <template v-else>
        <button type="button" class="button" @click="emit('apply', 'empty')">{{ w.empty }}</button>
        <button type="button" class="button primary" autofocus @click="emit('other')">{{ w.pickOther }}</button>
      </template>
    </div>
  </ModalDialog>
</template>

<style scoped>
.workspace-apply {
  width: min(495px, calc(100vw - 24px));
  overflow: auto;
}

.workspace-apply-body {
  display: grid;
  gap: 12px;
  padding: 14px 16px;
}

.workspace-apply-preview {
  display: flex;
  align-items: center;
  gap: 10px;
}

.workspace-apply-preview .workspace-miniature {
  width: 60px;
  height: 42px;
}

.workspace-apply-options {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  border: 0;
}

.workspace-apply-options label {
  display: flex;
  gap: 8px;
  align-items: start;
  padding: 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.workspace-apply-options small,
.workspace-capacity-message {
  display: block;
  margin: 0;
  color: var(--muted);
}
</style>
