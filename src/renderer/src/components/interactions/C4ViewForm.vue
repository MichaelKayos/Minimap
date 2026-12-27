<script setup lang="ts">
/**
 * Eine Sicht des C4-Modells anlegen, ändern oder entfernen (agent-driven-interactions/51): Art, Titel,
 * Geltungsbereich, Umgebung, die sichtbaren Elemente und die Verbindungen als geordnete Schrittliste. Im Ablauf ist die
 * Reihenfolge die Schrittfolge; verschoben wird nach Stelle, weil eine Beziehung mehrmals vorkommen darf.
 */
import { ref } from 'vue'
import type { C4Edit } from '../../../../shared/interactions/c4/edit'
import { C4_VIEW_KINDS, type C4Model } from '../../../../shared/interactions/c4/model'
import { useC4Pick, useC4Words } from '../../composables/use-c4-form'
import { movedStep, toggledMember, viewDraftOf, viewEditOf, withStep } from '../../interactions/c4-edit-form'

const props = defineProps<{ model: C4Model; viewId: string }>()
const emit = defineEmits<{ apply: [edit: C4Edit] }>()

const { t, words } = useC4Words()

const { picked, existing, draft } = useC4Pick(() => props.model.views, props.viewId, viewDraftOf)

const candidate = ref(props.model.relations[0]?.id ?? '')
const labelOf = (id: string) => props.model.elements.find((element) => element.id === id)?.label ?? id
function stepText(id: string): string {
  const relation = props.model.relations.find((item) => item.id === id)
  return relation
    ? words.value.link(labelOf(relation.from), labelOf(relation.to), relation.label, relation.protocol)
    : id
}

function move(from: number, to: number): void {
  draft.value = { ...draft.value, links: movedStep(draft.value.links, from, to) }
}
function dropStep(at: number): void {
  draft.value = { ...draft.value, links: draft.value.links.filter((_id, index) => index !== at) }
}
function append(): void {
  const relation = props.model.relations.find((item) => item.id === candidate.value)
  if (relation) draft.value = withStep(draft.value, relation)
}
</script>

<template>
  <form class="c4-form" data-test="c4-view-form" @submit.prevent="emit('apply', viewEditOf(draft))">
    <label>
      <span>{{ t.pick }}</span>
      <select v-model="picked" data-test="c4-view-pick">
        <option value="">{{ t.newEntry }}</option>
        <option v-for="view in model.views" :key="view.id" :value="view.id">
          {{ words.viewOption(words.viewKind[view.kind], view.title) }}
        </option>
      </select>
    </label>
    <div class="c4-pair">
      <label>
        <span>{{ t.id }}</span>
        <input v-model="draft.id" :readonly="!!existing" data-test="c4-view-id" />
      </label>
      <label>
        <span>{{ t.viewKind }}</span>
        <select v-model="draft.kind" data-test="c4-view-kind">
          <option v-for="kind in C4_VIEW_KINDS" :key="kind" :value="kind">{{ words.viewKind[kind] }}</option>
        </select>
      </label>
    </div>
    <label>
      <span>{{ t.title }}</span>
      <input v-model="draft.title" data-test="c4-view-title" />
    </label>
    <div class="c4-pair">
      <label>
        <span>{{ t.scope }}</span>
        <select v-model="draft.scope" data-test="c4-view-scope">
          <option value="">{{ t.none }}</option>
          <option v-for="element in model.elements" :key="element.id" :value="element.id">{{ element.label }}</option>
        </select>
      </label>
      <label>
        <span>{{ t.environment }}</span>
        <input v-model="draft.environment" data-test="c4-view-environment" />
      </label>
    </div>
    <fieldset class="c4-members">
      <legend>{{ t.members }}</legend>
      <label v-for="element in model.elements" :key="element.id" class="c4-check">
        <input
          type="checkbox"
          :checked="draft.members.includes(element.id)"
          :data-test="`c4-view-member-${element.id}`"
          @change="draft = toggledMember(draft, element.id)"
        />
        <span>{{ element.label }}</span>
      </label>
    </fieldset>
    <fieldset class="c4-steps">
      <legend>{{ t.steps }}</legend>
      <ol>
        <li v-for="(id, index) in draft.links" :key="`${index}-${id}`" class="control-row" data-test="c4-view-step">
          <span class="c4-step-text">{{ words.stepped(index + 1, stepText(id)) }}</span>
          <button
            type="button"
            class="button quiet small"
            :aria-label="t.stepUp(index + 1)"
            :disabled="index === 0"
            :data-test="`c4-step-up-${index}`"
            @click="move(index, index - 1)"
          >
            ↑
          </button>
          <button
            type="button"
            class="button quiet small"
            :aria-label="t.stepDown(index + 1)"
            :disabled="index === draft.links.length - 1"
            :data-test="`c4-step-down-${index}`"
            @click="move(index, index + 1)"
          >
            ↓
          </button>
          <button
            type="button"
            class="button quiet small"
            :aria-label="t.removeStep(index + 1)"
            @click="dropStep(index)"
          >
            ×
          </button>
        </li>
      </ol>
      <div v-if="model.relations.length" class="control-row">
        <select v-model="candidate" :aria-label="t.steps" data-test="c4-step-candidate">
          <option v-for="relation in model.relations" :key="relation.id" :value="relation.id">
            {{ stepText(relation.id) }}
          </option>
        </select>
        <button type="button" class="button quiet small" data-test="c4-step-add" @click="append">
          {{ t.addStep }}
        </button>
      </div>
    </fieldset>
    <div class="control-row">
      <button
        v-if="existing"
        type="button"
        class="button quiet small"
        data-test="c4-view-remove"
        @click="emit('apply', { op: 'remove_view', id: existing.id })"
      >
        {{ t.remove }}
      </button>
      <button type="submit" class="button small" data-test="c4-view-apply">{{ t.apply }}</button>
    </div>
  </form>
</template>
