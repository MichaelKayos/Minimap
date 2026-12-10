<script setup lang="ts">
/**
 * Im Reiter „Vorlagen“, solange es keine Datei-Vorlage gibt: die Vorgaben als
 * Dateien anlegen, erst den Ort wählen, dann die Vorschau bestätigen. Den
 * Stand (`choosing`, `plan`) hält der Reiter.
 */
import { computed } from 'vue'
import {
  REPO_TEMPLATES_PATH,
  templateFileName,
  type SeedEntry,
  type TemplateFileOrigin
} from '../../../../shared/workflow/templates'
import { useMessages } from '../../composables/use-i18n'
import { hasSomethingToSeed } from '../../workflow/template-tab'

const props = defineProps<{
  busy: boolean
  choosing: boolean
  plan: { origin: TemplateFileOrigin; entries: SeedEntry[] } | undefined
}>()
const emit = defineEmits<{ choose: [choosing: boolean]; plan: [origin: TemplateFileOrigin]; cancel: []; seed: [] }>()

const t = useMessages()
const words = computed(() => t.value.workflow.templates.manage)

const planFolder = computed(() =>
  props.plan?.origin === 'repo' ? `${REPO_TEMPLATES_PATH}/` : t.value.workflow.templates.picker.localPath('')
)
const cannotSeed = computed(() => props.busy || !hasSomethingToSeed(props.plan?.entries ?? []))

function seedLine(entry: SeedEntry): string {
  return entry.action === 'create' ? words.value.seedCreate : words.value.seedSkip[entry.reason ?? 'failed']
}
</script>

<template>
  <section class="seed" aria-labelledby="templates-seed-heading">
    <p id="templates-seed-heading" class="seed-text">{{ words.builtinOnly }}</p>
    <div v-if="!choosing && !plan">
      <button type="button" class="button" :disabled="busy" @click="emit('choose', true)">{{ words.seed }}</button>
    </div>
    <div v-else-if="!plan" class="seed-choice" role="group" :aria-label="words.seedQuestion">
      <span class="seed-question">{{ words.seedQuestion }}</span>
      <button type="button" class="button" :disabled="busy" @click="emit('plan', 'repo')">{{ words.seedRepo }}</button>
      <button type="button" class="button" :disabled="busy" @click="emit('plan', 'local')">
        {{ words.seedLocal }}
      </button>
      <button type="button" class="button quiet" :disabled="busy" @click="emit('choose', false)">
        {{ words.seedCancel }}
      </button>
    </div>
    <div v-else class="seed-plan">
      <p class="seed-question">{{ words.seedPlan(planFolder) }}</p>
      <ul>
        <li v-for="entry in plan.entries" :key="entry.id" :class="{ skip: entry.action === 'skip' }">
          <code>{{ templateFileName(entry.id) }}</code> <span>{{ seedLine(entry) }}</span>
        </li>
      </ul>
      <div class="seed-actions">
        <button type="button" class="button quiet" :disabled="busy" @click="emit('cancel')">
          {{ words.seedCancel }}
        </button>
        <button type="button" class="button" :disabled="cannotSeed" @click="emit('seed')">
          {{ words.seedConfirm }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Vorgaben anlegen: ein ruhiger Kasten über der Liste. */
.seed {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.seed-text,
.seed-question {
  margin: 0;
  font-size: var(--text-m);
  line-height: 1.5;
}

.seed-choice,
.seed-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.seed-plan ul {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 8px 0;
  padding: 0;
  list-style: none;
  font-size: var(--text-s);
}

.seed-plan li.skip {
  color: var(--muted);
}

.seed-plan code {
  font-family: var(--mono);
}

.seed-actions {
  justify-content: flex-end;
}
</style>
