<script setup lang="ts">
/**
 * Das Eingabefeld der Handyseite: der Composer der App (`native-composer.css`) mit fingerbreiten Knöpfen. Steht immer am
 * unteren Rand, der Knopf zum Anhängen immer ganz links. Enter beginnt eine neue Zeile, gesendet wird mit dem Knopf ganz
 * rechts; im Lauf steht dort „Unterbrechen“, bis jemand im Feld etwas schreibt. Ohne Auswahl (`options`) bleibt es einzeilig.
 */
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { ArrowUp, Plus, Square } from '@lucide/vue'
import { MESSAGE_LIMIT } from '../../../../../shared/remote'
import { currentLocale } from '../../../composables/use-i18n'
import { useRemoteText } from '../../composables/use-remote-text'
import { useImageNote } from '../../composables/use-image-note'
import type { ImageInput } from '../../composables/use-images'
import { usePressed } from '../../composables/use-asked'
import { useTapGuard } from '../../composables/use-tap-guard'
import ComposerImages from './ComposerImages.vue'

/** Ab hier steht die Länge da. */
const NEAR_LIMIT = 3600

const props = defineProps<{
  label: string
  placeholder: string
  /** Ob sich absenden lässt, was gerade dasteht. */
  ready: boolean
  /** Ein Auftrag ist unterwegs: Text und Auswahl stehen fest, der Fokus bleibt. */
  locked?: boolean
  /** Was der Knopf tut, wenn er nicht „Senden“ heißt. */
  action?: string | undefined
  /** Der Knopf nennt sein Wort, statt nur den Pfeil zu zeigen. */
  labelled?: boolean
  /** Leer und ohne Fokus steht nur eine Zeile da; Ort und Auswahl kommen mit dem Tippen. */
  rests?: boolean
  /** Ohne Sendeknopf, wo der Text einen anderen Weg nimmt. */
  silent?: boolean
  /** Ein Lauf lässt sich anhalten. */
  interruptible?: boolean
  focused?: boolean
  /** Bilder und Dateien an dieser Nachricht; ohne nimmt das Feld nur Text. */
  images?: ImageInput | undefined
  /** Anhänge warten hier, bis der laufende Auftrag fertig ist. */
  imagesWait?: boolean
}>()
const emit = defineEmits<{ send: []; interrupt: [] }>()
const slots = defineSlots<{ place?(): unknown; options?(): unknown }>()
const text = defineModel<string>({ required: true })
const t = useRemoteText()
const field = useTemplateRef('field')
/** Die Wege zu einem weiteren Anhang stehen da. */
const adding = ref(false)
/** Der Fokus steht im Feld oder auf einem seiner Knöpfe. */
const active = ref(false)
/** Jemand wollte etwas an ein Feld hängen, das nur Text nimmt. */
const refused = ref(false)
const { problem, note, spoken } = useImageNote(
  () => props.images,
  () => !!props.imagesWait,
  () => refused.value
)
const attached = computed(() => !!props.images?.count)
/** „Unterbrechen“ und „Senden“ teilen sich einen Platz: Im Lauf geht Senden vor, solange jemand hier schreibt. */
const stops = computed(() => !!props.interruptible && !(active.value && text.value.trim()))
const pressed = usePressed<'stop'>(() => !!props.locked)
function stop(): void {
  pressed.value = 'stop'
  emit('interrupt')
}
/** Was am gemeinsamen Platz eben erst erschien, nimmt noch nichts an. „Senden“ nach dem Tippen gilt sofort. */
const fresh = useTapGuard(() => stops.value)
const ended = ref(false)
watch(stops, (now) => (ended.value = !now && !props.interruptible), { flush: 'sync' })
const ready = computed(() => {
  if (!props.ready || props.locked || (ended.value && fresh.value)) return false
  return !props.images?.blocked && !(props.imagesWait && attached.value)
})
const showsWays = computed(() => adding.value && !!props.images && !props.images.full)
const hint = computed(() => (attached.value ? t.value.images.ask : props.placeholder))
const name = computed(() => props.action ?? t.value.send)
const length = computed(() => {
  if (text.value.length < NEAR_LIMIT) return undefined
  return `${text.value.length.toLocaleString(currentLocale())} / ${MESSAGE_LIMIT.toLocaleString(currentLocale())}`
})
function left({ currentTarget, relatedTarget }: FocusEvent): void {
  active.value = currentTarget instanceof Node && relatedTarget instanceof Node && currentTarget.contains(relatedTarget)
}
function submit(): void {
  if (!ready.value) return
  // Der gesperrte Knopf verlöre den Fokus an die Seite.
  if (document.activeElement?.classList.contains('send')) field.value?.focus()
  adding.value = false
  emit('send')
}
/** Geht hier nichts dranzuhängen, sagt der Knopf es, statt zu fehlen. */
function attach(): void {
  if (props.images) adding.value = !adding.value
  else refused.value = !refused.value
}
function added(): void {
  adding.value = false
  field.value?.focus()
}
/** Text geht vor: Wer aus einem Dokument kopiert, bekommt oft beides. */
function receive(event: ClipboardEvent | DragEvent): void {
  const data = 'clipboardData' in event ? event.clipboardData : event.dataTransfer
  const files = [...(data?.files ?? [])]
  if (!files.length || data?.getData('text/plain')) return
  event.preventDefault()
  refused.value = !props.images
  if (!props.locked) void props.images?.add(files)
}
watch(text, () => (refused.value = false))
onMounted(() => {
  if (props.focused) field.value?.focus()
})
</script>

<template>
  <form
    class="phone-composer"
    :class="{ single: !slots.options && !slots.place, rests: rests && !attached && !showsWays }"
    @submit.prevent="submit"
    @mousedown.self.prevent
    @focusin="active = true"
    @focusout="left"
    @paste="receive"
    @dragover.prevent
    @drop="receive"
  >
    <ComposerImages
      v-if="images"
      :images="images"
      :adding="showsWays"
      :locked="!!locked"
      :note="note"
      :problem="!!problem"
      @added="added"
      @emptied="field?.focus()"
    />
    <p v-else-if="note" class="refused">{{ note }}</p>
    <!-- Immer da: Was erst mit seinem Text entsteht, lesen Screenreader oft nicht vor. -->
    <span class="visually-hidden" role="status">{{ spoken }}</span>
    <div v-if="slots.place" class="place"><slot name="place" /></div>
    <div class="editor">
      <textarea
        ref="field"
        v-model="text"
        rows="1"
        :maxlength="MESSAGE_LIMIT"
        :placeholder="hint"
        :aria-label="label"
        :readonly="locked"
      />
    </div>
    <div class="actions" @mousedown.self.prevent>
      <button
        type="button"
        class="icon-button add"
        :class="{ alone: !slots.options }"
        :aria-label="t.images.add"
        :aria-expanded="showsWays"
        :disabled="locked || images?.full"
        @mousedown.prevent
        @click="attach"
      >
        <Plus aria-hidden="true" />
      </button>
      <slot name="options" />
      <small v-if="length" class="length">{{ length }}</small>
      <button
        v-if="stops"
        type="button"
        class="button quiet interrupt"
        :aria-label="t.interruptRun"
        :title="t.interruptRun"
        :disabled="locked || fresh"
        @mousedown.prevent
        :aria-busy="pressed === 'stop' && locked"
        @click="stop"
      >
        <Square aria-hidden="true" />
      </button>
      <button
        v-else-if="!silent"
        class="button send primary"
        :class="{ preview: labelled }"
        :aria-label="labelled ? undefined : name"
        :title="labelled ? undefined : name"
        :disabled="!ready"
        @mousedown.prevent
      >
        <template v-if="labelled">{{ name }}</template>
        <ArrowUp v-else aria-hidden="true" />
      </button>
    </div>
  </form>
</template>

<style scoped src="../../../components/sessions/native-composer.css"></style>
<style scoped>
.phone-composer {
  --composer-edge: var(--line-strong);
  --composer-radius: var(--radius-xl);
  --input-gap: 4px;

  flex: 1 1 100%;
  min-width: 0;
  padding: 5px 7px;
}

/* Das Feld selbst hat keinen Fokusring; der Rahmen zeigt ihn für alle. */
.phone-composer:focus-within:has(textarea:focus) {
  border-color: var(--accent);
}

.editor {
  padding: 0 6px;
}

.editor textarea {
  min-height: 44px;
  max-height: min(8lh, 30dvh);
  padding: 10px 0;
  line-height: 1.5;
}

.actions {
  flex-wrap: nowrap;
  justify-content: flex-end;
  gap: 8px;
}

/* Ohne Auswahl daneben hält er selbst den Abstand zum Senden. */
.actions .add.alone {
  margin-right: auto;
}

/* Ein gesperrter Knopf gibt den Tipper weiter; `mousedown.self` fängt ihn, sonst verlöre das Feld Fokus und Tastatur. */
.actions :deep(button:disabled) {
  pointer-events: none;
}

/* Ein gefülltes Quadrat im Kreis: anhalten, nicht ankreuzen. */
.actions .button.interrupt {
  width: var(--composer-target);
  background: var(--composer-control);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-round);
}

/* Heller als ein gesperrtes „Senden“ an derselben Stelle. */
.actions .button.interrupt:not(:disabled) {
  color: var(--text);
}

.actions .button.interrupt svg {
  width: 14px;
  height: 14px;
  fill: currentcolor;
}

/* Rund wie jeder Knopf hier, auch mit seinem Wort. */
.actions .button.send.preview {
  padding: 0 16px;
  border-radius: var(--radius-round);
  font-size: var(--text-m);
}

:is(.place, .actions) :deep(svg) {
  width: 18px;
  height: 18px;
}

/* Eine Zeile, damit der Verlauf Platz behält: ohne Auswahl immer, sonst leer und ohne Fokus. */
.single,
.rests:not(:focus-within):has(textarea:placeholder-shown) {
  display: flex;
  gap: 4px;
  align-items: flex-end;
}

:is(.single, .rests:not(:focus-within):has(textarea:placeholder-shown)) .editor {
  flex: 1;
  min-width: 0;
}

/* Die Knöpfe stehen dann einzeln in der Zeile, der zum Anhängen vor dem Text. */
:is(.single, .rests:not(:focus-within):has(textarea:placeholder-shown)) .actions {
  display: contents;
}

:is(.single, .rests:not(:focus-within):has(textarea:placeholder-shown)) .add {
  order: -1;
}

:is(.single, .rests:not(:focus-within):has(textarea:placeholder-shown)) :is(.images, .refused) {
  order: -2;
}

.place {
  display: flex;
  gap: 4px;
  min-width: 0;
}

.rests:not(:focus-within):has(textarea:placeholder-shown) :is(.place, .actions :deep(.choice)) {
  display: none;
}

.phone-composer:has(> .images, > .refused) {
  flex-wrap: wrap;
}

.actions .add {
  flex: none;
  margin: 0;
  color: var(--composer-label);
  background: none;
  border: 0;
  border-radius: var(--radius-round);
}

.actions .add svg {
  width: 22px;
  height: 22px;
}

.actions .add[aria-expanded='true'] {
  color: var(--text);
  background: var(--composer-control);
}

.refused {
  flex: 1 0 100%;
  margin: 0;
  padding: 6px 8px 0;
  color: var(--amber);
  font-size: var(--text-m);
  font-weight: 600;
}

.length {
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

/* Eine Zeile bleibt eine, auch auf dem schmalsten Handy. */
textarea::placeholder {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
