<script setup lang="ts">
import { computed } from 'vue'
import { useNativeChatStore } from '../../stores/native-chat'
import { useMarkdownHandoffStore } from '../../stores/markdown-handoff'
import { useMessages } from '../../composables/use-i18n'
import type { SessionId } from '../../../../shared/brands'
import NativeDraftReferences from './NativeDraftReferences.vue'
const props = defineProps<{ sessionId: SessionId; discardBlocked: boolean }>()
const emit = defineEmits<{ remove: [index: number]; focus: [] }>()
const draft = useNativeChatStore().draftFor(props.sessionId)
const messages = useMessages()
const handoff = useMarkdownHandoffStore()
const recheck = computed(() => draft.review && ['restored', 'outdated'].includes(draft.review.state))
function discardHandoff() {
  if (!draft.review || props.discardBlocked) return
  delete draft.review
  draft.text = ''
  emit('focus')
}
</script>
<template>
  <div v-if="draft.quote" class="quote">
    <span class="truncate">{{ draft.quote }}</span>
    <button
      type="button"
      class="button quiet"
      @click="
        draft.quote = '';
        $emit('focus')
      "
    >
      {{ messages.nativeChat.remove }}
    </button>
  </div>
  <NativeDraftReferences
    :session-id="sessionId"
    @remove="
      $emit('remove', $event);
      $emit('focus')
    "
  />
  <div v-if="draft.review" class="quote review-draft">
    <span role="status"
      >{{ messages.reviewHandoff.draft[draft.review.state] }} · <bdi>{{ draft.review.path }}</bdi></span
    >
    <button
      v-if="recheck"
      type="button"
      class="button quiet check-handoff"
      :disabled="discardBlocked"
      @click="handoff.recheck(sessionId)"
    >
      {{ messages.reviewHandoff.recheck }}
    </button>
    <button type="button" class="button quiet discard-handoff" :disabled="discardBlocked" @click="discardHandoff">
      {{ messages.reviewHandoff.discard }}
    </button>
  </div>
</template>
<style scoped>
.quote {
  display: flex;
  align-items: center;
  gap: 3px;
  min-width: 0;
  color: var(--composer-label);
  opacity: 1;
}
.quote span {
  flex: 1;
}
.quote .button {
  max-width: 100%;
  min-height: 28px;
  padding: 3px 6px;
  font-size: var(--text-m);
}
.review-draft {
  flex-wrap: wrap;
  overflow-wrap: anywhere;
}
@container (max-width:500px) {
  .quote {
    flex-wrap: wrap;
  }
}
</style>
