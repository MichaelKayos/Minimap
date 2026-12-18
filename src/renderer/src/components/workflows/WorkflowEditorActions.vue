<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowsStore } from '../../stores/workflows'
import type { LibraryAction } from '../../workflows/library'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ frozen: boolean; busy: boolean }>()
defineEmits<{ show: [action: LibraryAction]; save: [] }>()
const store = useWorkflowsStore()
const t = useMessages()
const l = computed(() => t.value.workflows.library)
const locked = computed(() => props.busy || !!store.conflict)
</script>
<template>
  <div class="actions">
    <button
      v-if="!frozen"
      class="button"
      type="button"
      data-action="save"
      :disabled="!store.dirty || locked"
      @click="$emit('save')"
    >
      <AppIcon name="save" />{{ l.save }}
    </button>
    <button
      v-if="!frozen"
      class="button primary"
      type="button"
      data-action="publish"
      :disabled="store.dirty || locked"
      @click="$emit('show', 'publish')"
    >
      {{ l.publish }}
    </button>
    <button
      v-else-if="store.draft?.version"
      class="button"
      type="button"
      :disabled="busy"
      @click="$emit('show', 'restore')"
    >
      {{ l.restore }}
    </button>
    <button
      class="button"
      type="button"
      :aria-label="l.more"
      :title="l.more"
      :disabled="busy || store.dirty"
      @click="$emit('show', 'menu')"
    >
      <AppIcon name="more" />
    </button>
  </div>
</template>
