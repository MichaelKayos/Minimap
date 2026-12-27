<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { usePersonasStore } from '../../stores/studio-assistants/personas'
import PersonaFields from './PersonaFields.vue'
import PersonaSources from './PersonaSources.vue'
const store = usePersonasStore()
const t = useMessages()
const words = computed(() => t.value.studioAssistants.personas)
const common = computed(() => t.value.studioAssistants.pool)
const saveLabel = computed(() =>
  store.pending ? common.value.saving : store.release ? words.value.publish : common.value.save
)
const cancelLabel = computed(() => (store.release ? words.value.discard : common.value.cancel))
</script>
<template>
  <form v-if="store.draft" @submit.prevent="store.save()" @keydown.esc.stop.prevent="store.cancel()">
    <PersonaFields />
    <template v-if="store.release">
      <label
        >{{ words.assumption
        }}<textarea
          v-model="store.release.assumption"
          maxlength="4000"
          data-persona-assumption
          :disabled="store.pending"
        />
      </label>
      <label
        >{{ words.confidence
        }}<select v-model="store.release.confidence" data-persona-confidence :disabled="store.pending">
          <option v-for="(label, key) in words.levels" :key="key" :value="key">{{ label }}</option>
        </select></label
      >
      <label
        >{{ words.rationale
        }}<textarea
          v-model="store.release.rationale"
          required
          maxlength="4000"
          data-persona-rationale
          :disabled="store.pending"
        />
      </label>
      <p class="quiet">{{ words.preview }}</p>
      <PersonaSources v-if="store.local" :value="store.local" editing />
    </template>
    <p v-else class="quiet">{{ words.shared }}</p>
    <div class="actions">
      <button type="submit" class="button primary" :disabled="!store.canSave" data-persona-save>
        {{ saveLabel }}
      </button>
      <button type="button" class="button" :disabled="store.pending" data-persona-cancel @click="store.cancel()">
        {{ cancelLabel }}
      </button>
    </div>
  </form>
</template>
<style scoped>
form,
label {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
}
form {
  gap: 12px;
}
.quiet {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>
