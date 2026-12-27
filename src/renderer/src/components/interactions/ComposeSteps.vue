<script setup lang="ts">
/**
 * Ein Schrittknoten im Compose-Baum (agent-driven-interactions/11, bedienung.md): je Schritt sein Name als
 * Überschrift, die Stelle als Wort („Schritt 2 von 3“) und seine Blätter. „Zurück“ und „Weiter“ wechseln nur den
 * Schritt, nie wird dabei gesendet; eine Auswahl wechselt ihn nie. Erst der ausdrückliche Wechsel setzt den Fokus
 * auf die neue Überschrift. Der Schritt steht im Store und übersteht den Wechsel der Frage.
 */
import { computed, nextTick, useId, useTemplateRef } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { ComposeNode } from '../../../../shared/interactions/quick/compose-tree'
import { useMessages } from '../../composables/use-i18n'
import { stepKey } from '../../interactions/compose-view'
import { useInteractionsStore } from '../../stores/interactions'
import ComposeLeaf from './ComposeLeaf.vue'

const props = defineProps<{ item: FrameItem; node: ComposeNode & { kind: 'steps' }; disabled?: boolean }>()

const t = useMessages()
const store = useInteractionsStore()
const heading = useTemplateRef<HTMLElement>('heading')
const headingId = useId()
const key = computed(() => stepKey(props.item, props.node.id))
const index = computed(() => Math.min(store.steps[key.value] ?? 0, props.node.steps.length - 1))
const step = computed(() => props.node.steps[index.value])

async function go(delta: -1 | 1): Promise<void> {
  store.showStep(key.value, index.value + delta)
  await nextTick()
  heading.value?.focus()
}
</script>

<template>
  <section v-if="step" class="compose-steps" :aria-labelledby="headingId" data-test="node-steps">
    <p class="position">{{ t.interactions.compose.step(index + 1, node.steps.length) }}</p>
    <h3 :id="headingId" ref="heading" class="step-title" tabindex="-1" dir="auto">{{ step.label }}</h3>
    <ComposeLeaf v-for="leaf in step.children" :key="leaf.id" :item="item" :leaf="leaf" :disabled="disabled" />
    <div class="step-nav">
      <button type="button" class="button quiet" :disabled="index === 0" data-test="step-back" @click="go(-1)">
        {{ t.interactions.compose.back }}
      </button>
      <button
        type="button"
        class="button"
        :disabled="index === node.steps.length - 1"
        data-test="step-next"
        @click="go(1)"
      >
        {{ t.interactions.compose.next }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.compose-steps {
  display: grid;
  gap: 10px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.position {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.step-title {
  margin: 0;
  font-size: var(--text-m, inherit);
}

.step-nav {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
