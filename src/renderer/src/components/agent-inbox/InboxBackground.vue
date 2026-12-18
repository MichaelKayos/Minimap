<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useInboxStore } from '../../stores/inbox'
import { useMessages } from '../../composables/use-i18n'

const store = useInboxStore()
const messages = useMessages()
const text = computed(() => messages.value.inboxBackground)
const enabled = ref(false)
const busy = ref(false)
const failed = ref(false)
async function update(next?: boolean) {
  if (busy.value) return
  busy.value = true
  const status = await store.background(next)
  failed.value = status === 'unavailable'
  enabled.value = status === 'on'
  busy.value = false
}
onMounted(() => update())
</script>
<template>
  <section>
    <h3 class="inbox-settings-heading">{{ text.title }}</h3>
    <label
      >{{ text.enable }}
      <input
        type="checkbox"
        :checked="enabled"
        :disabled="busy"
        aria-describedby="inbox-background-scope"
        @change="update(!enabled)"
      />
    </label>
    <p id="inbox-background-scope">{{ text.scope }}</p>
    <p v-if="failed" role="alert">{{ text.unavailable }}</p>
  </section>
</template>
<style scoped>
label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
p {
  color: var(--muted);
  margin: 6px 0 0;
  font-size: var(--text-s);
  line-height: 1.5;
}
p[role='alert'] {
  color: var(--text);
}
</style>
