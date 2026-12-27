<script setup lang="ts">
import { computed } from 'vue'
import type { GitPublishOutcome, GitPublishRequest, GitPublishStatus } from '../../../../shared/sessions/native-git'
import { useMessages } from '../../composables/use-i18n'
import NativeGitFeedback from './NativeGitFeedback.vue'
const props = defineProps<{
  state: GitPublishStatus
  selected: GitPublishRequest['action']
  locked: boolean
  feedback: Extract<GitPublishOutcome, { action: 'feedback' }> | undefined
  disabled: boolean
}>()
defineEmits<{ append: [notes: number[]] }>()
const title = defineModel<string>('title', { required: true })
const body = defineModel<string>('body', { required: true })
const message = defineModel<string>('message', { required: true })
const messages = useMessages()
const t = computed(() => messages.value.nativeGit)
const creating = computed(() => props.selected === 'create')
const destination = computed(() =>
  creating.value && props.state.base ? props.state.branch + ' → ' + props.state.base : props.state.branch
)
const hint = computed(() => {
  if (props.selected === 'push') return t.value.pushHint
  if (props.selected === 'feedback') return props.feedback ? '' : t.value.reviewHint
  return props.state.base ? t.value.createHint : t.value.noBase
})
</script>
<template>
  <div class="content">
    <template v-if="selected === 'commit'">
      <strong>{{ t.staged }} ({{ state.staged.length }})</strong>
      <p v-if="!state.staged.length">{{ t.empty }}</p>
      <template v-else>
        <ul>
          <li v-for="entry in state.staged" :key="entry"><bdi>{{ entry }}</bdi></li>
        </ul>
        <label>{{ t.message }}<textarea v-model="message" rows="3" maxlength="4096" :readonly="locked" /></label>
      </template>
    </template>
    <p v-else-if="!state.repository">{{ t.noRemote }}</p>
    <template v-else>
      <strong>{{ t.remote }}</strong>
      <p class="target"><bdi>{{ state.repository }}</bdi> · <bdi>{{ destination }}</bdi></p>
      <p>{{ hint }}</p>
      <template v-if="creating">
        <label>{{ t.prTitle }}<input type="text" v-model="title" maxlength="200" :readonly="locked" /></label>
        <label>{{ t.prBody }}<textarea v-model="body" rows="4" maxlength="4096" :readonly="locked" /></label>
      </template>
      <NativeGitFeedback
        v-else-if="feedback"
        :value="feedback"
        :disabled="disabled"
        @append="$emit('append', $event)"
      />
    </template>
  </div>
</template>
<style scoped>
.target,
li {
  user-select: text;
}
.content {
  padding: 10px 16px;
  min-height: 8rem;
}
.content p {
  color: var(--muted);
  line-height: 1.55;
}
p.target {
  color: var(--text);
  font-family: var(--mono);
}
label {
  display: grid;
  gap: 6px;
  margin-block: 10px;
}
textarea,
input {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
}
textarea {
  resize: vertical;
}
ul {
  list-style: none;
  padding: 6px 10px;
  background: var(--inset);
  max-height: 22vh;
  overflow: auto;
  border-radius: var(--radius-m);
}
li {
  font-family: var(--mono);
  padding: 3px 0;
}
</style>
