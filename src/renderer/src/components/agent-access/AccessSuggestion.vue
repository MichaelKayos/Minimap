<script setup lang="ts">
/**
 * Der leise Vorschlag eines Agenten (agenten-zugriff/10, Q8, E5, Clickdummy 04): Arbeitet der Nutzer gerade, wechselt
 * die Ansicht nicht, sondern steht hier mit „Öffnen“. Kein Dialog, nimmt keinen Fokus, keine Systemmeldung. Er steht im
 * Stapel über der Karte der Anfrage: Der Stapel wächst nach oben, also verschiebt er sie nie unter den Zeiger.
 * „Öffnen“ gilt dem Ziel, das beim Drücken dastand, auch wenn vor dem Loslassen ein neues kam.
 */
import { useMessages } from '../../composables/use-i18n'
import { useAgentSteeringStore } from '../../stores/agent-steering'

const store = useAgentSteeringStore()
const t = useMessages()

let pressed: ReturnType<typeof store.pressable>
function press(): void {
  pressed = store.pressable()
}
function open({ detail }: MouseEvent): void {
  // Mit der Tastatur gibt es keinen Druck davor.
  if (detail === 0) press()
  void store.accept(pressed)
  pressed = undefined
}
</script>

<template>
  <section v-if="store.suggestion" class="access-suggestion" role="status" data-access-suggestion>
    <p>{{ t.agentAccess.suggestion.wants(store.suggestion.caller.name, store.target) }}</p>
    <div class="actions">
      <button type="button" class="button quiet small" @click="store.dismiss()">
        {{ t.agentAccess.suggestion.dismiss }}
      </button>
      <button type="button" class="button small" @pointerdown="press" @click="open">
        {{ t.agentAccess.suggestion.open }}
      </button>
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
