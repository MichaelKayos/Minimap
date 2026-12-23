<script setup lang="ts">
/**
 * Unter dem Prompt einer Vorlage (cli-aufrufe/38, Clickdummy 37): die Platzhalter des Prompts je einmal, in der Folge im
 * Text. Eine bekannte Variable verweist auf ihren Eintrag im Reiter „Variablen“; eine, die das Verzeichnis kennt, die an
 * den Einstiegen der Vorlage aber nicht gilt, verweist ebenso und trägt „gilt hier nicht“ (Q35); ein Baustein trägt
 * „Baustein“, ein Name, den das Verzeichnis nicht kennt, „unbekannt“ in Rot.
 */
import { computed } from 'vue'
import type { TemplateEntry } from '../../../../shared/workflow/templates'
import { useMessages } from '../../composables/use-i18n'
import { braced, promptVariables } from '../../workflow/template-variables-view'

const props = defineProps<{ prompt: string; entries: readonly TemplateEntry[] }>()
const emit = defineEmits<{ reveal: [id: string] }>()
const t = useMessages()
const words = computed(() => t.value.workflow.templates.variables)
/** Je Platzhalter: Verweis (mit Kennung im Verzeichnis), Wort dahinter, Rot nur für „unbekannt“. */
const found = computed(() =>
  promptVariables(props.prompt, props.entries).map((item) => ({
    name: item.name,
    id: 'id' in item ? item.id : undefined,
    word: item.kind === 'variable' ? '' : words.value[item.kind],
    error: item.kind === 'unknown'
  }))
)
</script>

<template>
  <div v-if="found.length" class="prompt-variables">
    <span class="caption">{{ words.inPrompt }}</span>
    <ul>
      <li v-for="item in found" :key="item.name">
        <button v-if="item.id" type="button" class="link" @click="emit('reveal', item.id)">
          <code>{{ braced(item.name) }}</code>
        </button>
        <code v-else>{{ braced(item.name) }}</code>
        <span v-if="item.word" class="state" :class="{ error: item.error }">{{ item.word }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.prompt-variables {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
  margin-top: 6px;
}

.prompt-variables ul {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.prompt-variables li {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.caption {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

code {
  font: var(--text-s) / 1.4 var(--mono);
}

.link {
  padding: 0;
  color: var(--accent);
  text-decoration: underline;
  text-underline-offset: 2px;
  background: none;
  border: 0;
  cursor: pointer;
}

.link:hover {
  color: var(--text);
}

.state {
  color: var(--muted);
  font-size: var(--text-s);
}

.state.error {
  color: var(--red);
}
</style>
