<script setup lang="ts">
import { computed } from 'vue'
import { noticeKinds, type NoticeKind } from '../../../../shared/agent-inbox/view-memory'
import { useMessages } from '../../composables/use-i18n'
import { useInboxViewStore } from '../../stores/inbox-view'

const messages = useMessages()
const labels = computed(() => messages.value.inboxAlerts)
const memory = useInboxViewStore()
const options = computed(() => memory.state.notices ?? { enabled: false, kinds: [...noticeKinds] })

function toggle(kind?: NoticeKind) {
  const { enabled, kinds } = options.value
  if (!kind) {
    memory.update({ kind: 'notices', value: { enabled: !enabled, kinds: [...kinds] } })
    return
  }
  const next = kinds.includes(kind) ? kinds.filter((item) => item !== kind) : [...kinds, kind]
  memory.update({ kind: 'notices', value: { enabled, kinds: next } })
}
</script>
<template>
  <section>
    <h3 class="inbox-settings-heading">{{ labels.delivery }}</h3>
    <label class="control-row">
      {{ labels.enabled }}<input type="checkbox" :checked="options.enabled" @change="toggle()" />
    </label>
    <h3 class="inbox-settings-heading">{{ labels.events }}</h3>
    <label class="control-row" v-for="kind in noticeKinds" :key="kind">
      {{ labels.kinds[kind] }}
      <input
        type="checkbox"
        :checked="options.kinds.includes(kind)"
        :disabled="!options.enabled"
        @change="toggle(kind)"
      />
    </label>
    <p role="alert" v-if="memory.failed">{{ labels.failed }}</p>
  </section>
</template>
<style scoped>
label {
  justify-content: space-between;
  padding: 12px 0;
}
label + label {
  border-top: 1px solid var(--line);
}
label:has(input:disabled) {
  color: var(--muted);
}
</style>
