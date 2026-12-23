<script setup lang="ts">
/**
 * Ein Element des C4-Modells anlegen, ändern oder entfernen (agent-driven-interactions/51). Die ID bleibt beim Ändern
 * fest; eine Umbenennung ändert nur den Namen und wirkt so in jeder Sicht. Was die Prüfung abweist, meldet der Editor.
 */
import { computed, watch } from 'vue'
import type { C4Edit } from '../../../../shared/interactions/c4/edit'
import { C4_ELEMENT_KINDS, type C4Model } from '../../../../shared/interactions/c4/model'
import { useC4Pick, useC4Words } from '../../composables/use-c4-form'
import { elementDraftOf, elementEditOf } from '../../interactions/c4-edit-form'

const props = defineProps<{ model: C4Model; selectedId?: string | undefined }>()
const emit = defineEmits<{ apply: [edit: C4Edit] }>()

const { t, words } = useC4Words()
const kinds = computed(() => words.value.elementKind)

const { picked, existing, draft } = useC4Pick(() => props.model.elements, props.selectedId ?? '', elementDraftOf)
// Eine Grenze ist nie das Element selbst.
const boundaries = computed(() => props.model.elements.filter((element) => element.id !== draft.value.id.trim()))
const runnable = computed(() =>
  props.model.elements.filter((element) => element.kind === 'system' || element.kind === 'container')
)
watch(
  () => props.selectedId,
  (id) => {
    if (id !== undefined) picked.value = id
  }
)
</script>

<template>
  <form class="c4-form" data-test="c4-element-form" @submit.prevent="emit('apply', elementEditOf(draft))">
    <label>
      <span>{{ t.pick }}</span>
      <select v-model="picked" data-test="c4-element-pick">
        <option value="">{{ t.newEntry }}</option>
        <option v-for="element in model.elements" :key="element.id" :value="element.id">
          {{ element.label }} · {{ element.id }}
        </option>
      </select>
    </label>
    <div class="c4-pair">
      <label>
        <span>{{ t.id }}</span>
        <input v-model="draft.id" :readonly="!!existing" data-test="c4-element-id" />
      </label>
      <label>
        <span>{{ t.kind }}</span>
        <select v-model="draft.kind" data-test="c4-element-kind">
          <option v-for="kind in C4_ELEMENT_KINDS" :key="kind" :value="kind">{{ kinds[kind] }}</option>
        </select>
      </label>
    </div>
    <label>
      <span>{{ t.label }}</span>
      <input v-model="draft.label" data-test="c4-element-label" />
    </label>
    <label>
      <span>{{ t.description }}</span>
      <input v-model="draft.description" data-test="c4-element-description" />
    </label>
    <div class="c4-pair">
      <label>
        <span>{{ t.parent }}</span>
        <select v-model="draft.parent" data-test="c4-element-parent">
          <option value="">{{ t.none }}</option>
          <option v-for="element in boundaries" :key="element.id" :value="element.id">{{ element.label }}</option>
        </select>
      </label>
      <label>
        <span>{{ t.technology }}</span>
        <input v-model="draft.technology" data-test="c4-element-technology" />
      </label>
    </div>
    <div class="c4-pair">
      <label>
        <span>{{ t.ref }}</span>
        <select v-model="draft.ref" data-test="c4-element-ref">
          <option value="">{{ t.none }}</option>
          <option v-for="element in runnable" :key="element.id" :value="element.id">{{ element.label }}</option>
        </select>
      </label>
      <label>
        <span>{{ t.source }}</span>
        <input v-model="draft.source" data-test="c4-element-source" />
      </label>
    </div>
    <div class="control-row">
      <button
        v-if="existing"
        type="button"
        class="button quiet small"
        data-test="c4-element-remove"
        @click="emit('apply', { op: 'remove_element', id: existing.id })"
      >
        {{ t.remove }}
      </button>
      <button type="submit" class="button small" data-test="c4-element-apply">{{ t.apply }}</button>
    </div>
  </form>
</template>
