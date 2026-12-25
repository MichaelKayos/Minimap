<script setup lang="ts">
import { computed, ref } from 'vue'
import { agentAccents, type InboxLabel } from '../../../../shared/agent-inbox/view-memory'
import { useInboxViewStore } from '../../stores/inbox-view'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'
import AppIcon from '../ui/AppIcon.vue'
const props = defineProps<{ thread: string }>()
const memory = useInboxViewStore()
const t = useInboxProfileMessages()
const name = ref('')
const accent = ref<NonNullable<InboxLabel['accent']>>('neutral')
const labels = computed(() => memory.state.labels?.[props.thread] ?? [])
function update(next: InboxLabel[]) {
  memory.update({ kind: 'labels', id: props.thread, labels: next })
}
function save() {
  const value = name.value.trim()
  if (!value) return
  const others = labels.value.filter((item) => item.name !== value)
  if (others.length >= 20) return
  update([...others, { name: value, accent: accent.value }])
  name.value = ''
}
function filter(label: string) {
  memory.configure({
    filter: 'all',
    search: '',
    label,
    selected: null,
    action: null,
    details: false,
    conversation: false,
    listTop: 0
  })
}
</script>
<template>
  <section class="labels">
    <h3 class="inbox-detail-heading">{{ t.inbox.view.labels }}</h3>
    <div class="assigned">
      <div v-for="item in labels" :key="item.name" class="label">
        <button class="button quiet inbox-accent small" :data-accent="item.accent" @click="filter(item.name)">
          {{ item.name }}
        </button>
        <button
          class="icon-button"
          :aria-label="t.inbox.searchTools.remove(item.name)"
          @click="update(labels.filter((row) => row.name !== item.name))"
        >
          <AppIcon name="close" />
        </button>
      </div>
    </div>
    <form @submit.prevent="save">
      <input
        v-model="name"
        name="label"
        maxlength="48"
        :placeholder="t.inbox.view.labelName"
        :aria-label="t.inbox.view.labelName"
      />
      <select v-model="accent" :aria-label="t.inboxProfile.color">
        <option v-for="key in agentAccents" :key="key" :value="key">{{ t.inboxProfile.accent[key] }}</option>
      </select>
      <button class="button" type="submit" :disabled="!name.trim()">{{ t.inboxProfile.save }}</button>
    </form>
  </section>
</template>
<style scoped>
.assigned {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.label {
  min-width: 0;
  align-items: center;
  gap: 4px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  max-width: 100%;
}
.label .button {
  min-width: 0;
  overflow-wrap: anywhere;
  white-space: normal;
}
form {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 6px;
  margin-block: 8px;
}
input {
  grid-column: 1/-1;
}
input,
select {
  min-width: 0;
  color: var(--text);
  background-color: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  font: inherit;
}
</style>
