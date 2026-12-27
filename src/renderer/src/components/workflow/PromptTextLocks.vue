<script setup lang="ts">
/**
 * Die Sperren eines Prompttexts unter dem Feld (cli-aufrufe/25, Q34): je Platzhalter und gesperrtem Teil eine Marke,
 * die beim Tippen „fehlt“ zeigt, und je Platzhalter, den der Text nicht kennt, „unbekannt“. Gesperrt wird erst beim
 * Speichern; die Marken zeigen nur, was die Prüfung abweisen wird.
 */
import { computed } from 'vue'
import type { PromptTextView } from '../../../../shared/prompts/prompt-file'
import { useMessages } from '../../composables/use-i18n'
import { lockStatus, unknownPlaceholders } from '../../workflow/prompt-texts'

const props = defineProps<{ view: PromptTextView; text: string }>()

const t = useMessages()
const words = computed(() => t.value.workflow.promptTexts)
const locks = computed(() => lockStatus(props.view, props.text))
const unknown = computed(() => unknownPlaceholders(props.view, props.text))
</script>

<template>
  <section v-if="locks.length || unknown.length" class="prompt-locks" :aria-label="words.locked">
    <h3 class="caption">{{ words.locked }}</h3>
    <ul>
      <li v-for="lock in locks" :key="lock.text" :class="{ missing: !lock.present }">
        <code>{{ lock.text }}</code>
        <span v-if="!lock.present" class="lock-state">{{ words.missing }}</span>
      </li>
      <li v-for="name in unknown" :key="name" class="missing">
        <code>{{ name }}</code>
        <span class="lock-state">{{ words.unknown }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.prompt-locks .caption {
  margin: 0 0 6px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.prompt-locks ul {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.prompt-locks li {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  max-width: 100%;
  padding: 1px 6px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}

.prompt-locks li.missing {
  border-color: var(--red);
}

.prompt-locks code {
  font: var(--text-s) / 1.5 var(--mono);
  overflow-wrap: anywhere;
}

.lock-state {
  color: var(--red);
  font-size: var(--text-s);
}
</style>
