<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import type { useMarkdownDraft } from '../../composables/use-markdown-draft'

const props = defineProps<{ backup: ReturnType<typeof useMarkdownDraft> }>()
const { offer, failure, readOnly, canRestore, busy } = props.backup
const t = useMessages()
</script>

<template>
  <div v-if="offer" class="notice-banner">
    {{ t.files.draft.available }}
    <button class="button recover-draft" type="button" :disabled="!canRestore" @click="backup.restore">
      {{ t.files.draft.restore }}
    </button>
    <button class="button discard-draft" type="button" :disabled="busy" @click="backup.discardOffer">
      {{ t.files.draft.discard }}
    </button>
    <span v-if="readOnly">{{ t.files.draft.readOnly }}</span>
    <span v-else-if="!canRestore && !busy">{{ t.files.draft.busy }}</span>
  </div>
  <p v-if="failure" class="notice-banner draft-failure" role="alert">
    {{ t.files.draft[failure] }}
    <button type="button" class="button" :disabled="busy" @click="backup.retry">{{ t.files.draft.retry }}</button>
  </p>
</template>
<style scoped>
.notice-banner .button {
  white-space: normal;
}
</style>
