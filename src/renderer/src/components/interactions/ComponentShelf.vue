<script setup lang="ts">
/**
 * Die eigenen Komponenten im Katalog „Komponenten“ (agent-driven-interactions/60; Q95): was Agenten dieser Umgebung
 * mit define_component gespeichert haben, mit Herkunft als Wort, Versionswahl, Feldern, dem Aufruf von
 * create_interaction und der Antwort, die der Agent bekäme. Die Ansicht sendet nichts; ohne Definition fehlt sie.
 */
import { computed, reactive, useId } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { componentView } from '../../interactions/component-rows'
import { useInteractionLibraryStore } from '../../stores/interaction-library'

const t = useMessages()
const library = useInteractionLibraryStore()
const words = computed(() => t.value.interactions)
const heading = useId()
/** Die gewählte Version je Komponente; ohne Wahl die neueste. */
const chosen = reactive<Record<string, number>>({})
const views = computed(() =>
  library.components.flatMap((component) => componentView(component, chosen[component.id], words.value) ?? [])
)

function choose(id: string, event: Event): void {
  if (event.target instanceof HTMLSelectElement) chosen[id] = Number(event.target.value)
}
</script>

<template>
  <section v-if="views.length" class="component-shelf" :aria-labelledby="heading" data-test="own-components">
    <h4 :id="heading">{{ words.componentUse.catalog }}</h4>
    <ul>
      <li v-for="view in views" :key="view.id" :data-component="view.id">
        <details>
          <summary>
            <span class="name" dir="auto">{{ view.title }}</span> <code>{{ view.id }}</code>
            <span class="quiet"> · {{ view.origin }} · {{ words.componentUse.versionOf(view.version) }}</span>
          </summary>
          <label class="version">
            {{ words.componentUse.version }}
            <select :value="view.version" data-test="component-version" @change="choose(view.id, $event)">
              <option v-for="version in view.versions" :key="version" :value="version">
                {{ words.componentUse.versionOf(version) }}
              </option>
            </select>
          </label>
          <h5>{{ words.componentUse.fields }}</h5>
          <ul class="fields" data-test="component-fields">
            <li v-for="field in view.fields" :key="field.id">
              <span dir="auto">{{ field.label }}</span> <code>{{ field.id }}</code>
              <span class="quiet"> · {{ field.kind }} · {{ field.need }}</span>
            </li>
          </ul>
          <h5>{{ words.library.example }}</h5>
          <pre data-test="component-call">{{ view.call }}</pre>
          <h5>{{ words.library.exampleAnswer }}</h5>
          <pre data-test="component-answer">{{ view.answer }}</pre>
        </details>
      </li>
    </ul>
  </section>
</template>

<style scoped>
/* Listen, Unterüberschriften, Code und Beispiele gestaltet der Katalog (BlockCatalog.vue). */
.component-shelf {
  display: grid;
  gap: 6px;
}

h4,
h5 {
  margin: 0;
}

li {
  padding: 6px 0;
  border-bottom: 1px solid var(--border);
}

.fields li {
  padding: 2px 0;
  border-bottom: 0;
}

.version {
  display: flex;
  gap: 6px;
  align-items: center;
  margin-top: 6px;
}

.quiet {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
