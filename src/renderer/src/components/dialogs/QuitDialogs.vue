<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import type { QuitChoice, QuitQuestion } from '../../../../shared/contract/app'
import type { QuitSandboxAnswer } from '../../../../shared/sandbox/quitting'

/** Was beim Beenden über jeder Ansicht steht: die Rückfrage, danach der Umzug behaltener Sandbox-Projekte. */
defineProps<{ question: QuitQuestion | undefined; moving: readonly string[] }>()
defineEmits<{
  shown: [requestId: number]
  answer: [requestId: number, choice: QuitChoice, sandboxes?: QuitSandboxAnswer[]]
}>()

const QuitQuestionDialog = defineAsyncComponent(() => import('./QuitQuestionDialog.vue'))
const SandboxMovingDialog = defineAsyncComponent(() => import('./SandboxMovingDialog.vue'))
</script>

<template>
  <QuitQuestionDialog
    v-if="question"
    :key="question.requestId"
    :question="question"
    @shown="(requestId) => $emit('shown', requestId)"
    @answer="(...given) => $emit('answer', ...given)"
  />
  <SandboxMovingDialog v-if="moving.length" :names="moving" />
</template>
