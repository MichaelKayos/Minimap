<script setup lang="ts">
import LinkQuestionDialog from '../dialogs/LinkQuestionDialog.vue'

/** Das echte Ziel eines Links an der Maus und die Rückfrage zu einem Link (A2), beide an body. */
defineProps<{
  tip: { uri: string; x: number; y: number } | undefined
  question: { uri: string; text: string } | undefined
}>()
const emit = defineEmits<{ answer: [open: boolean] }>()
</script>

<template>
  <Teleport to="body">
    <p v-if="tip" class="link-tip" role="tooltip" :style="{ left: `${tip.x + 12}px`, top: `${tip.y + 16}px` }">
      {{ tip.uri }}
    </p>
  </Teleport>
  <!-- An body: Der Platz dieser Komponente kann unsichtbar sein, das Terminal wandert per Teleport. -->
  <Teleport to="body">
    <LinkQuestionDialog v-if="question" :uri="question.uri" :text="question.text" @answer="emit('answer', $event)" />
  </Teleport>
</template>

<style scoped>
/* Das echte Ziel eines Links im Terminal, an der Maus (A2). */
.link-tip {
  position: fixed;
  -webkit-app-region: no-drag;
  z-index: 20;
  max-width: min(560px, calc(100vw - 24px));
  margin: 0;
  padding: 4px 8px;
  color: var(--text);
  font: var(--text-s) var(--mono);
  overflow-wrap: anywhere;
  pointer-events: none;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-s);
}
</style>
