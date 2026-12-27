<script setup lang="ts">
import { computed } from 'vue'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { handoffSections, renderMessageMarkdown } from '../../preview/markdown-message'
import MarkdownView from '../preview/MarkdownView.vue'
const props = defineProps<{ message: InboxMessage }>()
const emit = defineEmits<{ follow: [event: MouseEvent] }>()
const t = useMessages()
const words = computed(() => t.value.inbox.chatWrites)
const sections = computed(() =>
  handoffSections(props.message.body).map((section) => ({
    title: section.title,
    html: renderMessageMarkdown(section.body, currentLanguage())
  }))
)
const html = computed(() => renderMessageMarkdown(props.message.body, currentLanguage()))
</script>
<template>
  <details v-if="message.kind === 'handoff'" class="handoff">
    <summary>{{ t.inbox.kinds.handoff }} · {{ message.body.replace(/^#+/, '').slice(0, 90) }}</summary>
    <template v-for="(section, index) in sections" :key="index">
      <details v-if="section.title" :open="index === 0 || index === sections.length - 1">
        <summary>{{ section.title }}</summary>
        <MarkdownView
          :context="{ profile: 'inbox' }"
          class="message-body"
          :html="section.html"
          @click.capture="emit('follow', $event)"
        />
      </details>
      <MarkdownView
        :context="{ profile: 'inbox' }"
        v-else
        class="message-body"
        :html="section.html"
        @click.capture="emit('follow', $event)"
      />
    </template>
    <details>
      <summary>{{ words.showSource }}</summary>
      <pre>{{ message.body }}</pre>
    </details>
  </details>
  <div v-else class="written">
    <MarkdownView
      :context="{ profile: 'inbox' }"
      class="message-body"
      :html="html"
      @click.capture="emit('follow', $event)"
    />
  </div>
</template>
<style scoped>
/* `MarkdownView` hat mehrere Wurzeln, die eigene Scope-ID fehlt dort: Die Regeln gehen von der Hülle aus, mit `:deep`. */
:is(.written, .handoff) :deep(.message-body) {
  margin-top: 4px;
  overflow-wrap: anywhere;
}

:is(.written, .handoff) :deep(.message-body p) {
  margin: 0 0 6px;
}

:is(.written, .handoff) :deep(.message-body p:last-child) {
  margin-bottom: 0;
}

.handoff summary {
  cursor: pointer;
  padding: 6px 0;
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
}
</style>
