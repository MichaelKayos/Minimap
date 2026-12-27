<script setup lang="ts">
import { computed } from 'vue'
import type { Recheck } from '../../composables/use-recheck'
import { useMessages } from '../../composables/use-i18n'
import { anchorName } from '../../workflow/ticket-notes'
import ReviewNoteStatus from './ReviewNoteStatus.vue'
const t = useMessages()
const words = computed(() => t.value.workflow.review.recheck)
defineProps<{ row: Recheck['ready'][number]; busy: boolean }>()
defineEmits<{ inspect: []; confirm: [] }>()
</script>
<template>
  <article>
    <div>
      <strong>{{ row.original.text }}</strong>
      <p>{{ row.detail ?? words.unknown }}</p>
      <small
        ><ReviewNoteStatus :note="row.note" :stale="false" /> · {{ anchorName(row.original.anchor) }} ·
        {{ row.original.revision }}</small
      >
      <details v-if="row.original.anchor.kind === 'lines'">
        <summary>{{ words.original }}</summary>
        <pre>{{ row.original.anchor.text }}</pre>
      </details>
    </div>
    <div class="tools">
      <button type="button" class="button quiet inspect" @click="$emit('inspect')">
        {{ words.inspect }}
      </button>
      <button
        type="button"
        class="button confirm-fix"
        v-if="row.note.status === 'ready'"
        :disabled="busy"
        @click="$emit('confirm')"
      >
        {{ words.confirm }}
      </button>
    </div>
  </article>
</template>
<style scoped src="./recheck.css"></style>
