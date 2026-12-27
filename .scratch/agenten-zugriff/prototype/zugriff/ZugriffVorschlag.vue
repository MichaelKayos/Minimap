<script setup lang="ts">
/**
 * Entwurf (agenten-zugriff/04, Q8, E5): Hat der Nutzer den Fokus mit Eingabe, wechselt eine Aktion des Agenten die
 * Ansicht nicht, sondern steht als leiser Vorschlag unten rechts, mit „Öffnen“. Nimmt keinen Fokus; geht mit
 * „Öffnen“ oder „Verwerfen“, ein neuer Vorschlag desselben Agenten löst ihn ab.
 */
import { accessTexts } from './texte'
import type { Suggestion } from './zugriff'

defineProps<{ suggestion: Suggestion }>()
const emit = defineEmits<{ open: []; dismiss: [] }>()
const t = accessTexts()
</script>

<template>
  <section class="access-suggestion" role="status" data-access-suggestion>
    <p>{{ t.suggestion.wants(suggestion.caller, suggestion.target) }}</p>
    <div class="actions">
      <button type="button" class="button quiet small" @click="emit('dismiss')">{{ t.suggestion.dismiss }}</button>
      <button type="button" class="button small" @click="emit('open')">{{ t.suggestion.open }}</button>
    </div>
  </section>
</template>

<style scoped>
.access-suggestion {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 10px 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  pointer-events: auto;
}

p {
  min-width: 0;
  margin: 0;
  color: var(--text);
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  gap: 6px;
  margin-inline-start: auto;
}
</style>
