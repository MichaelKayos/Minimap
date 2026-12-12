<script setup lang="ts">
import { useNativeStart } from '../../composables/use-native-start'
const props = defineProps<{ initialFolder?: string | undefined }>()
const { words, connection, models, model, folders, folder, status, pending, error, check, start, canStart } =
  useNativeStart(props.initialFolder)
defineExpose({ start, canStart, pending })
</script>
<template>
  <div class="agent-options">
    <div class="access">
      <div class="field">
        <span class="caption">{{ words.provider }}</span>
        <strong>{{ words.codex }}</strong>
        <span role="status">{{ status }}</span>
      </div>
      <button v-if="connection === 'sign-in-required'" class="button sign-in" type="button" @click="check('signIn')">
        {{ words.signIn }}
      </button>
      <button v-else-if="connection === 'signing-in'" class="button" type="button" @click="check('cancelSignIn')">
        {{ words.cancel }}
      </button>
      <button v-else-if="connection && connection !== 'ready'" class="button" type="button" @click="check()">
        {{ words.retry }}
      </button>
    </div>
    <template v-if="connection === 'ready'">
      <label class="field">
        <span class="caption">{{ words.model }} · {{ words.readOnly }}</span>
        <select v-model="model" :disabled="pending">
          <option v-for="id in models" :key="id" :value="id">{{ id }}</option>
        </select>
      </label>
      <label class="field">
        <span class="caption">{{ words.folder }}</span>
        <select v-model="folder" :disabled="pending">
          <option v-for="item in folders" :key="item.key" :value="item.key">
            {{ item.path }}{{ item.busy ? ' · ' + words.busy : '' }}
          </option>
        </select>
      </label>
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
.access .field {
  flex: 1 1 230px;
}
[role='status'] {
  color: var(--muted);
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
  .agent-options > :last-child,
  .access:only-child {
    grid-column: 1/-1;
  }
}
</style>
