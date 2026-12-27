<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useBrowserTabsStore } from '../../stores/browser-tabs'
import { useStudioNotesStore } from '../../stores/studio-notes'

const store = useBrowserTabsStore()
const notes = useStudioNotesStore()
const t = useMessages()
const showDraftActions = computed(() => !!notes.draftNote && !store.active?.chat && (!store.atDraft || store.unsaved))
async function resumeDraft(): Promise<void> {
  await store.resumeDraft()
  notes.show()
}
</script>

<template>
  <div v-if="showDraftActions" class="draft-actions">
    <span v-if="store.unsaved" role="alert">{{ t.browser.draftFailure.title }}</span>
    <button v-if="!store.atDraft" type="button" class="button" data-resume-draft @click="resumeDraft">
      {{ t.browser.resumeDraft }} · {{ notes.draftNote?.route }}
    </button>
  </div>
</template>

<style scoped>
.draft-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
}

.draft-actions button {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
