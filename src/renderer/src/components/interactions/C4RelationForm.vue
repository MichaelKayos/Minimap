<script setup lang="ts">
/**
 * Eine Beziehung des C4-Modells anlegen, ändern oder entfernen (agent-driven-interactions/51): Quelle, Ziel, Aktion,
 * Protokoll und Beleg. Eine Beziehung, die noch eine Sicht zeigt, weist die Bearbeitung beim Entfernen ab.
 */
import type { C4Edit } from '../../../../shared/interactions/c4/edit'
import type { C4Model } from '../../../../shared/interactions/c4/model'
import { useC4Pick, useC4Words } from '../../composables/use-c4-form'
import { relationDraftOf, relationEditOf } from '../../interactions/c4-edit-form'

const props = defineProps<{ model: C4Model }>()
const emit = defineEmits<{ apply: [edit: C4Edit] }>()

const { t, words } = useC4Words()

const { draft, existing, picked } = useC4Pick(
  () => props.model.relations,
  props.model.relations[0]?.id ?? '',
  (relation) => relationDraftOf(relation, props.model)
)

const labelOf = (id: string) => props.model.elements.find((element) => element.id === id)?.label ?? id
</script>

<template>
  <form class="c4-form" data-test="c4-relation-form" @submit.prevent="emit('apply', relationEditOf(draft))">
    <label>
      <span>{{ t.pick }}</span>
      <select v-model="picked" data-test="c4-relation-pick">
        <option value="">{{ t.newEntry }}</option>
        <option v-for="relation in model.relations" :key="relation.id" :value="relation.id">
          {{ words.link(labelOf(relation.from), labelOf(relation.to), relation.label, relation.protocol) }}
        </option>
      </select>
    </label>
    <label>
      <span>{{ t.id }}</span>
      <input v-model="draft.id" :readonly="!!existing" data-test="c4-relation-id" />
    </label>
    <div class="c4-pair">
      <label>
        <span>{{ t.from }}</span>
        <select v-model="draft.from" data-test="c4-relation-from">
          <option v-for="element in model.elements" :key="element.id" :value="element.id">{{ element.label }}</option>
        </select>
      </label>
      <label>
        <span>{{ t.to }}</span>
        <select v-model="draft.to" data-test="c4-relation-to">
          <option v-for="element in model.elements" :key="element.id" :value="element.id">{{ element.label }}</option>
        </select>
      </label>
    </div>
    <div class="c4-pair">
      <label>
        <span>{{ t.action }}</span>
        <input v-model="draft.label" data-test="c4-relation-label" />
      </label>
      <label>
        <span>{{ t.protocol }}</span>
        <input v-model="draft.protocol" data-test="c4-relation-protocol" />
      </label>
    </div>
    <label>
      <span>{{ t.source }}</span>
      <input v-model="draft.source" data-test="c4-relation-source" />
    </label>
    <div class="control-row">
      <button
        v-if="existing"
        type="button"
        class="button quiet small"
        data-test="c4-relation-remove"
        @click="emit('apply', { op: 'remove_relation', id: existing.id })"
      >
        {{ t.remove }}
      </button>
      <button type="submit" class="button small" data-test="c4-relation-apply">{{ t.apply }}</button>
    </div>
  </form>
</template>
