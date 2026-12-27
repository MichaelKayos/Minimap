<script setup lang="ts">
import InterviewAvatar from './InterviewAvatar.vue'
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { Interview } from '../../../../shared/contract/interviews'
const props = defineProps<{ talk: Interview }>()
const emit = defineEmits<{ choice: [item: string] }>()
const messages = useMessages()
const w = computed(() => messages.value.studioAssistants.interview)
const actor = computed(() => props.talk.actor)
</script>
<template>
  <article v-for="(turn, index) in talk.turns" :key="index" :class="turn.role">
    <b v-if="turn.role === 'actor'"><InterviewAvatar :actor="actor" />{{ w.actorName[actor] }}</b>
    <p>{{ turn.text }}</p>
  </article>
  <article v-if="talk.question && !talk.deep" class="actor">
    <b v-if="talk.turns.at(-1)?.role !== 'actor'"><InterviewAvatar :actor="actor" />{{ w.actorName[actor] }}</b>
    <p>{{ talk.question }}</p>
    <label v-for="item in talk.choices" :key="item"
      ><input
        type="checkbox"
        data-interview-choice
        :checked="talk.unsent.split('\n').includes(item)"
        @change="emit('choice', item)"
      />{{ item }}</label
    >
  </article>
</template>
<style scoped>
.actor {
  padding-left: 36px;
}
.actor b {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-left: -36px;
  margin-bottom: 4px;
}
article {
  margin-bottom: 20px;
}
.actor + .actor {
  margin-top: -14px;
}
p {
  white-space: pre-wrap;
  margin: 0;
}
.user {
  background: var(--surface);
  border-radius: 14px 14px 3px 14px;
  padding: 10px 14px;
  max-width: 90%;
  width: fit-content;
  margin-left: auto;
}
.actor label {
  display: flex;
  gap: 10px;
  padding: 8px;
  align-items: center;
  cursor: pointer;
}
.actor label:hover {
  background: var(--hover);
}
</style>
