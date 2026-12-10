<script setup lang="ts">
/**
 * „Epic …“ im Menü einer Feature-Karte (workflow-board/50): „Kein Epic“, die
 * Epics in ihrer Reihenfolge und „Neues Epic …“ mit Titel und Beschreibung
 * gleich darunter, als Liste mit Optionsfeldern; das jetzige Epic trägt
 * „· aktuell“. Geschrieben wird nur die Zeile `epic:` in der `spec.md` des Features.
 */
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNoticesStore } from '../../stores/workflow-notices'
import './choice-list.css'
import { epicChoiceReady, epicOptions, featureCountOf, NEW_EPIC } from '../../workflow/epic-field'
import NewEpicFields from './NewEpicFields.vue'
import WorkflowDialog from './WorkflowDialog.vue'

const props = defineProps<{ featureId: string }>()
const emit = defineEmits<{ close: [] }>()

const board = useWorkflowStateStore()
const boardNotices = useWorkflowNoticesStore()
const t = useMessages()
const fields = useTemplateRef('fields')
const group = useTemplateRef('group')

const feature = computed(() => board.features.find(({ id }) => id === props.featureId))
const current = feature.value?.epic ?? ''
const value = ref(current)
const newTitle = ref('')
const newDescription = ref('')
const busy = ref(false)
const problem = ref<string>()
const titleMissing = ref(false)
/** Das Epic, das dieser Dialog angelegt hat, solange das Zuordnen fehlte: Wer abbricht, nimmt es wieder heraus. */
const madeEpic = ref<string>()

function leave(): void {
  if (madeEpic.value) void board.epicWork.discardEmptyEpic(madeEpic.value)
  emit('close')
}

const words = computed(() => t.value.workflow.epic)
const options = computed(() => epicOptions(board.config?.epics ?? [], board.features))
const choice = computed(() => ({ value: value.value, title: newTitle.value, description: newDescription.value }))
const featureTitle = computed(() => feature.value?.title ?? props.featureId)

// Die Tastatur beginnt auf dem jetzigen Epic, nicht auf dem ersten Eintrag.
onMounted(() => group.value?.querySelector<HTMLInputElement>('input:checked')?.focus())

function choose(next: string): void {
  value.value = next
  titleMissing.value = false
  if (next === NEW_EPIC) void nextTick(() => fields.value?.focus())
}

async function save(): Promise<void> {
  if (busy.value) return
  if (!epicChoiceReady(choice.value)) {
    titleMissing.value = true
    fields.value?.focus()
    return
  }
  if (value.value === current) return leave()
  busy.value = true
  problem.value = undefined
  try {
    let epic = value.value
    let epicTitle = options.value.find(({ id }) => id === epic)?.title ?? epic
    if (epic === NEW_EPIC) {
      const created = await board.epicWork.addEpic(newTitle.value, newDescription.value)
      if (!created.ok) {
        problem.value = created.message
        return
      }
      // Gelingt das Zuordnen danach nicht, bleibt das Epic gewählt: Ein zweiter Versuch legt kein zweites an.
      epic = created.id
      madeEpic.value = created.id
      value.value = epic
      epicTitle = newTitle.value.trim()
    }
    const result = await board.epicWork.assign([props.featureId], epic)
    if (!result.ok) {
      problem.value = result.message
      return
    }
    if (result.failed.length) {
      problem.value = words.value.notSaved(result.failed)
      return
    }
    if (madeEpic.value && madeEpic.value !== epic) void board.epicWork.discardEmptyEpic(madeEpic.value)
    emit('close')
    boardNotices.notifyPage(
      epic ? words.value.pick.assigned(featureTitle.value, epicTitle) : words.value.pick.removed(featureTitle.value)
    )
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <WorkflowDialog :title="words.pick.title(featureTitle)" :busy="busy" @close="leave" @submit="save">
    <div ref="group" class="choice-list" role="radiogroup" :aria-label="words.pick.group">
      <label class="choice">
        <input type="radio" name="epic" value="" :checked="value === ''" @change="choose('')" />
        <span class="choice-title"
          >{{ words.field.none
          }}<span v-if="current === ''" class="current-note"> · {{ words.pick.current }}</span></span
        >
        <span class="choice-sub">{{ words.pick.noneHint }}</span>
      </label>
      <label v-for="option in options" :key="option.id" class="choice">
        <input type="radio" name="epic" :value="option.id" :checked="value === option.id" @change="choose(option.id)" />
        <span class="choice-title"
          >{{ option.listed ? option.title : words.field.unlisted(option.id)
          }}<span v-if="current === option.id" class="current-note"> · {{ words.pick.current }}</span></span
        >
        <span class="choice-sub">{{ words.pick.features(featureCountOf(board.features, option.id)) }}</span>
      </label>
      <label class="choice">
        <input type="radio" name="epic" :value="NEW_EPIC" :checked="value === NEW_EPIC" @change="choose(NEW_EPIC)" />
        <span class="choice-title">{{ words.field.newEpic }}</span>
        <span class="choice-sub">{{ words.pick.newHint }}</span>
      </label>
    </div>
    <template v-if="value === NEW_EPIC">
      <NewEpicFields
        ref="fields"
        v-model:title="newTitle"
        v-model:description="newDescription"
        :invalid="titleMissing"
      />
      <small v-if="titleMissing" class="error" role="alert">{{ words.field.titleMissing }}</small>
    </template>
    <p v-if="problem" class="error" role="alert">{{ problem }}</p>
    <template #actions="{ keys }">
      <button type="button" class="button quiet" :disabled="busy" @click="leave">
        {{ t.workflow.cancel }} <kbd>{{ keys.cancel }}</kbd>
      </button>
      <button type="submit" class="button primary" :disabled="busy">
        {{ busy ? words.pick.busy : words.pick.submit }} <kbd v-if="!busy">{{ keys.submit }}</kbd>
      </button>
    </template>
  </WorkflowDialog>
</template>
