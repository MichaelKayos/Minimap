<script setup lang="ts">
import { inject, nextTick } from 'vue'
import { Eye, EyeOff } from '@lucide/vue'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import { attachPage, pageAwareKey, usePageContext } from '../../composables/use-page-context'
import type { SessionId } from '../../../../shared/brands'
import { useNativeChatStore } from '../../stores/native-chat'

const props = defineProps<{
  sessionId: SessionId
  capabilities: NativeCapabilities | undefined
  cwd: string | undefined
  disabled: boolean
}>()
const emit = defineEmits<{ send: [] }>()
/** Nur in der rechten Seitenleiste; sonst zeigt und sendet der Composer keine Seite. */
const aware = inject(pageAwareKey, false)
const { label, actions, included, words } = usePageContext()
const draft = useNativeChatStore().draftFor(props.sessionId)

/** Eine Schnellaktion setzt ihren Auftrag vor den Entwurf und sendet, sobald der Composer ihn kennt. */
async function run(prompt: string) {
  if (props.disabled) return
  draft.text = [prompt, draft.text.trim()].filter(Boolean).join('\n\n')
  await nextTick()
  emit('send')
}
defineExpose({ attach: () => aware && attachPage(draft, props.capabilities, props.cwd) })
</script>

<template>
  <div v-if="aware" class="page-context">
    <button
      type="button"
      class="button quiet small page-chip"
      :class="{ excluded: !included }"
      :aria-pressed="included"
      :aria-label="(included ? words.exclude : words.include) + ' · ' + label"
      :title="label"
      @mousedown.prevent
      @click="included = !included"
    >
      <Eye v-if="included" aria-hidden="true" /><EyeOff v-else aria-hidden="true" />
      <span class="truncate">{{ words.chip }} · <bdi>{{ label }}</bdi></span>
    </button>
    <div v-if="actions.length" class="quick-actions" role="group" :aria-label="words.quickActions">
      <button
        v-for="action in actions"
        :key="action.key"
        type="button"
        class="button quiet small quick-action"
        :disabled="disabled"
        @mousedown.prevent
        @click="run(action.prompt)"
      >
        {{ action.title }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.page-context {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
  padding: 0 0 6px;
}

.page-chip {
  max-width: 100%;
  min-width: 0;
  color: var(--text);
}

.page-chip.excluded {
  color: var(--muted);
  text-decoration: line-through;
}

.page-chip :deep(svg) {
  flex: none;
  width: 14px;
  height: 14px;
}

.quick-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.quick-action {
  color: var(--muted);
}

.quick-action:hover:not(:disabled) {
  color: var(--text);
}
</style>
