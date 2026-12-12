<script setup lang="ts">
import { computed } from 'vue'
import { useNativeStart } from '../../composables/use-native-start'
const props = defineProps<{ initialFolder?: string | undefined }>()
const {
  words,
  ownsLogin,
  connection,
  models,
  model,
  folders,
  folder,
  status,
  locked,
  accepted,
  error,
  check,
  start,
  canStart
} = useNativeStart(props.initialFolder)
const locationChoices = computed(() =>
  folders.value.map(({ key, path, busy }) => ({ key, label: busy ? path + ' · ' + words.value.busy : path }))
)
const folderHint = computed(() => (folder.value ? undefined : 'missing-location'))
const retryable = computed(() => connection.value && connection.value !== 'ready')
defineExpose({ start, canStart, locked, accepted })
</script>
<template>
  <div class="agent-options">
    <div class="access">
      <div class="provider-summary">
        <span class="caption">{{ words.provider }}</span>
        <strong>{{ words.codex }}</strong>
        <span role="status" aria-atomic="true" :class="{ ready: connection === 'ready' }">{{ status }}</span>
      </div>
      <button v-if="connection === 'sign-in-required'" class="button sign-in" type="button" @click="check('signIn')">
        {{ words.signIn }}
      </button>
      <button v-else-if="ownsLogin" class="button" type="button" @click="check('cancelSignIn')">
        {{ words.cancel }}
      </button>
      <button v-else-if="retryable" class="button" type="button" @click="check()">
        {{ words.retry }}
      </button>
    </div>
    <template v-if="connection === 'ready'">
      <label class="field">
        <span class="caption">{{ words.model }} · {{ words.readOnly }}</span>
        <select v-model="model" :disabled="locked">
          <option v-for="id in models" :key="id" :value="id">{{ id }}</option>
        </select>
      </label>
      <label class="field">
        <span class="caption">{{ words.folder }}</span>
        <select v-model="folder" :disabled="locked" :aria-invalid="!folder" :aria-describedby="folderHint">
          <option v-if="!folder" disabled value="">{{ words.chooseFolder }}</option>
          <option v-for="item in locationChoices" :key="item.key" :value="item.key">{{ item.label }}</option>
        </select>
      </label>
      <p v-if="!folder" id="missing-location" role="alert">{{ words.missingFolder }}</p>
    </template>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
</template>
<style scoped>
.agent-options {
  display: grid;
  gap: 12px;
  min-width: 0;
}
.access {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.provider-summary {
  flex: 1 1 230px;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
}
.provider-summary .caption {
  color: var(--muted);
  font-size: var(--text-s);
}
[role='status'] {
  color: var(--muted);
  font-size: var(--text-m);
}
.ready {
  margin-left: auto;
}
[role='alert'] {
  color: var(--red);
  margin: 0;
}
select {
  max-width: 100%;
  width: 100%;
}
@media (min-width: 600px) {
  .agent-options {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: end;
  }
  .agent-options > [role='alert'],
  .access {
    grid-column: 1/-1;
  }
}
</style>
