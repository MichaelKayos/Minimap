<script setup lang="ts">
/**
 * Unter dem Prompt einer Vorlage (cli-aufrufe/37, Spec „Oberfläche“ der Vorlagenvariablen): die Platzhalter des
 * Prompts je einmal, in der Folge im Text. Eine bekannte Variable verweist auf ihren Eintrag im Reiter „Variablen“,
 * ein Baustein des Prompt-Katalogs trägt das Wort „Baustein“, Unbekanntes das Wort „unbekannt“. Bekannt heißt: gilt
 * an einem der Einstiege der Vorlage oder beim Start (`promptVariables`).
 */
import { computed } from 'vue'
import type { TemplateEntry } from '@src/shared/workflow/templates'
import { useVariableWords } from './texte'
import { braced, promptVariables } from './variable-view'

const props = defineProps<{ prompt: string; entries: readonly TemplateEntry[] }>()
const emit = defineEmits<{ reveal: [id: string] }>()
const words = useVariableWords()
const found = computed(() => promptVariables(props.prompt, props.entries))
</script>

<template>
  <div v-if="found.length" class="prompt-variables">
    <span class="caption">{{ words.inPrompt }}</span>
    <ul>
      <li v-for="item in found" :key="item.name">
        <button v-if="item.kind === 'variable'" type="button" class="link" @click="emit('reveal', item.id)">
          <code>{{ braced(item.name) }}</code>
        </button>
        <template v-else>
          <code>{{ braced(item.name) }}</code>
          <span class="state" :class="{ error: item.kind === 'unknown' }">{{
            item.kind === 'unknown' ? words.unknown : words.baustein
          }}</span>
        </template>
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
