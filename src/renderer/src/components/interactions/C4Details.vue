<script setup lang="ts">
/**
 * Das gewählte Element einer C4-Sicht (agent-driven-interactions/50): Name, Art, Aufgabe und Technik ungekürzt, die
 * Grenze, bei einer Instanz das ausgeführte System oder der Container, die Verbindungen dieser Sicht und der Weg eine
 * Ebene tiefer. Ein Beleg öffnet die Stelle wie der Datenknoten (Ticket 37), wenn der Hauptprozess die Datei in der
 * Umgebung bestätigt; ohne Beleg steht „Annahme“ da. Der Beleg gilt für den Quellstand des Modells.
 */
import { computed, ref, watch } from 'vue'
import { api } from '../../app/api'
import type { C4Model, C4View } from '../../../../shared/interactions/c4/model'
import type { C4ResolvedElement } from '../../../../shared/interactions/c4/resolve'
import { useMessages } from '../../composables/use-i18n'
import { useOpenFile } from '../../composables/use-open-file'
import { sourceOf, type C4TextLink } from '../../interactions/c4-text'

const props = defineProps<{
  model: C4Model
  selected: C4ResolvedElement
  links: C4TextLink[]
  lower?: C4View | undefined
}>()
const emit = defineEmits<{ go: [viewId: string] }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.architecture)
const openFile = useOpenFile()
/** Warum der Beleg nicht aufging: Datei fehlt, oder der Abruf scheiterte (wie Review A17 bei den Datenknoten). */
const notOpened = ref<'notFound' | 'openFailed'>()

const element = computed(() => props.selected.element)
const source = computed(() => sourceOf(element.value))
const touching = computed(() =>
  props.links.filter((link) => link.from.id === element.value.id || link.to.id === element.value.id)
)

/** Grenze und ausgeführtes System oder Container in einer Zeile; leer, wenn das Element beides nicht hat. */
const context = computed(() => {
  const { boundary, instanceOf } = props.selected
  const parts = [boundary && t.value.boundary(boundary.label), instanceOf && t.value.runs(instanceOf.label)]
  return parts.filter(Boolean).join(' · ')
})

function linkWord(link: C4TextLink): string {
  const word = t.value.link(link.from.label, link.to.label, link.label, link.protocol)
  return link.step === undefined ? word : t.value.stepped(link.step, word)
}

watch(element, () => {
  notOpened.value = undefined
})

async function open(part: { source?: string | undefined }): Promise<void> {
  const shown = sourceOf(part)
  if (!shown) return
  notOpened.value = undefined
  const found = await api.explorer.existingFiles([shown.path]).catch(() => undefined)
  const entry = found?.[0]
  if (!entry) {
    notOpened.value = found ? 'notFound' : 'openFailed'
    return
  }
  await openFile(entry, { line: shown.line })
}
</script>

<template>
  <section class="c4-details" :aria-label="t.selection" data-test="c4-details">
    <h4>{{ element.label }} <span class="muted">{{ t.elementKind[element.kind] }}</span></h4>
    <dl>
      <dt>{{ t.responsibility }}</dt>
      <dd>{{ element.description }}</dd>
      <template v-if="element.technology">
        <dt>{{ t.technology }}</dt>
        <dd>{{ element.technology }}</dd>
      </template>
      <dt>{{ t.source }}</dt>
      <dd class="control-row">
        <template v-if="source">
          <code>{{ element.source }}</code>
          <span class="muted">{{ t.revision(model.revision) }}</span>
          <button type="button" class="button quiet small" data-test="c4-open-source" @click="open(element)">
            {{ t.openSource }}
          </button>
          <span v-if="notOpened" class="muted" role="status">{{ t[notOpened] }}</span>
        </template>
        <span v-else class="assumption" data-test="c4-assumption">{{ t.assumption }}</span>
      </dd>
    </dl>
    <p v-if="context" class="muted">{{ context }}</p>
    <ul v-if="touching.length" class="compact-list" :aria-label="t.connections">
      <li v-for="link in touching" :key="link.index">
        {{ linkWord(link) }}
        <button
          v-if="link.source"
          type="button"
          class="text-button link"
          data-test="c4-open-link-source"
          @click="open(link)"
        >
          <code>{{ link.source }}</code>
        </button>
      </li>
    </ul>
    <div v-if="lower" class="control-row">
      <button type="button" class="button small" data-test="c4-down" @click="emit('go', lower.id)">
        {{ t.down(lower.title) }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.c4-details {
  display: grid;
  gap: 6px;
  padding: 10px 12px;
  overflow-wrap: anywhere;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
h4,
p,
dl {
  margin: 0;
}
dl {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 4px 12px;
}
dt {
  color: var(--muted);
}
dd {
  margin: 0;
}
.muted {
  color: var(--muted);
  font-size: var(--text-s);
}
.assumption {
  color: var(--amber);
}
</style>
