<script setup lang="ts">
/**
 * Ein Tag eines Releases zum Eingeben, mit derselben Meldung in jedem Formular. Ein halb getipptes Datum meldet das Feld
 * des Browsers als `''`, als wäre es geleert; hier gilt es als ungültig. `read` liest vor dem Abschicken noch einmal.
 */
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import { isReleaseDay } from '../../../../../shared/releases/values'
import { useMessages } from '../../../composables/use-i18n'

const props = defineProps<{ caption: string; optional?: boolean; required?: boolean; autofocus?: boolean }>()
/** `JJJJ-MM-TT` oder leer. */
const value = defineModel<string>({ required: true })
const emit = defineEmits<{ 'update:invalid': [invalid: boolean] }>()

const t = useMessages()
const problemId = useId()
const field = useTemplateRef('field')
const unfinished = ref(false)
const isValid = (day: string): boolean => !unfinished.value && (day ? isReleaseDay(day) : !props.required)
const invalid = computed(() => !isValid(value.value))
watch(invalid, (now) => emit('update:invalid', now), { immediate: true, flush: 'sync' })

/** Übernimmt, was im Feld steht, auch was ohne `input` hineinkam; `false`, wenn es kein gültiges Datum ist. */
function read(): boolean {
  if (!field.value) return isValid(value.value)
  unfinished.value = field.value.validity.badInput
  value.value = field.value.value
  return isValid(field.value.value)
}
defineExpose({ read })
</script>

<template>
  <label class="field release-date">
    <span class="caption">{{ caption }} <small v-if="optional">{{ t.workflow.newTicket.optional }}</small></span>
    <input
      ref="field"
      type="date"
      :value="value"
      :required="required"
      :autofocus="autofocus"
      :aria-invalid="invalid"
      :aria-describedby="invalid ? problemId : undefined"
      @input="read"
      @blur="read"
    />
  </label>
  <p v-if="invalid" :id="problemId" class="error release-date-problem" role="alert">
    {{ t.workflow.releases.problems.invalidFields(caption) }}
  </p>
</template>

<style scoped>
.release-date {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.caption {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

/* Der Rand des Browsers um Tag, Monat und Jahr machte das Feld 2 px höher als Text und Auswahl daneben. */
input::-webkit-datetime-edit,
input::-webkit-datetime-edit-fields-wrapper {
  padding-block: 0;
}

.release-date-problem {
  margin: 0;
  color: var(--red);
}
</style>
