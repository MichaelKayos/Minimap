<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { usePersonasStore } from '../../stores/studio-assistants/personas'
import { useResearchPoolStore } from '../../stores/studio-assistants/research-pool'
const emit = defineEmits<{ cancel: [] }>()
const pool = useResearchPoolStore()
const personas = usePersonasStore()
const t = useMessages()
const words = computed(() => t.value.studioAssistants.pool)
const kind = useTemplateRef('kind')
onMounted(() => kind.value?.focus())
const name = computed(() => personas.items.find((item) => item.profile.id === pool.draft?.personaId)?.profile.name)
</script>
<template>
  <form v-if="pool.draft" @submit.prevent="pool.save()" @keydown.esc.stop.prevent="!pool.pending && emit('cancel')">
    <label
      >{{ words.kind }}
      <select ref="kind" v-model="pool.draft.kind" data-research-kind :disabled="pool.pending">
        <option v-for="(label, value) in words.kinds" :key="value" :value="value">{{ label }}</option>
      </select>
    </label>
    <label
      >{{ words.source }}
      <input v-model="pool.draft.source" type="text" data-research-source required :disabled="pool.pending" />
    </label>
    <label
      >{{ words.text }}
      <textarea v-model="pool.draft.text" data-research-text rows="6" required :disabled="pool.pending" />
    </label>
    <span v-if="pool.draft.personaId">{{ words.filter }} · {{ name }}</span>
    <p class="quiet">{{ words.local }}</p>
    <p v-if="pool.error" role="alert" data-research-error>
      <strong>{{ words.writeError }}</strong> {{ words.error[pool.error] }}
    </p>
    <div class="actions">
      <button type="submit" class="button primary" :disabled="!pool.canSave" data-research-save>
        {{ pool.pending ? words.saving : words.save }}
      </button>
      <button type="button" class="button" :disabled="pool.pending" data-research-cancel @click="emit('cancel')">
        {{ words.cancel }}
      </button>
    </div>
  </form>
</template>
<style scoped>
form,
label {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 4px;
}
form {
  gap: 12px;
}
input,
textarea,
select {
  min-width: 0;
  max-width: 100%;
}
.quiet {
  font-size: var(--text-s);
  color: var(--muted);
}
p {
  margin: 0;
}
.actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: space-between;
}
</style>
