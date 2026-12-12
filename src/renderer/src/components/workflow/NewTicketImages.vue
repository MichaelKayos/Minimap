<script setup lang="ts">
/**
 * Bilder für „Neuer Bug“ (workflow-board/42): Das Feld „Was passiert“ steht im
 * Slot; wer ein Bild darauf zieht, einfügt oder auswählt, hängt es an. Die
 * Vorschau zeigt jedes Bild mit ✕, Fehler stehen gleich darunter. Die
 * `blob:`-Adressen der Vorschau gibt die Komponente beim Entfernen und beim
 * Schließen wieder frei.
 *
 * Einfügen fängt der Dialog ab und reicht es mit `paste` weiter: Liegt Text
 * in der Zwischenablage, bleibt es beim normalen Einfügen.
 */
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { ticketImageTypes, type TicketImage } from '../../../../shared/workflow/model'
import { appShortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { ticketImageOf } from '../../workflow/workflow-images'
import AppIcon from '../ui/AppIcon.vue'
import { carriesFiles, focusAfterRemove, pastedImages } from '../../workflow/ticket-images'

export interface NewTicketImage {
  key: number
  url: string
  image: TicketImage
}

const props = defineProps<{
  /** Id des Hinweises, damit das Feld im Slot ihn mit `aria-describedby` nennt. */
  hintId: string
  disabled?: boolean
}>()
const images = defineModel<NewTicketImage[]>({ required: true })

const t = useMessages()
const root = useTemplateRef('root')
const picker = useTemplateRef('picker')
const over = ref(false)
const problem = ref<string>()
/** Was eben geschah, für Screenreader: „Bild 2 entfernt.“ */
const said = ref('')
let nextKey = 0
const accept = ticketImageTypes.join(',')
const hint = computed(() => t.value.workflow.images.pasteHint(appShortcut.label('V')))

async function add(files: readonly File[]): Promise<void> {
  if (props.disabled || !files.length) return
  problem.value = undefined
  // Gesammelt und einmal übergeben: Das Model kommt erst mit dem nächsten Zeichnen zurück.
  const added: NewTicketImage[] = []
  for (const file of files) {
    const result = await ticketImageOf(file, images.value.length + added.length)
    if ('problem' in result) {
      // Der erste Grund zählt; zu viele Bilder bleiben zu viele.
      problem.value ??= result.text
      if (result.problem === 'count') break
      continue
    }
    const blob = new Blob([result.image.data as Uint8Array<ArrayBuffer>], { type: result.image.type })
    added.push({ key: nextKey++, url: URL.createObjectURL(blob), image: result.image })
  }
  if (added.length) images.value = [...images.value, ...added]
}

async function remove(index: number): Promise<void> {
  const gone = images.value[index]
  if (!gone) return
  URL.revokeObjectURL(gone.url)
  images.value = images.value.filter((one) => one !== gone)
  problem.value = undefined
  said.value = t.value.workflow.images.removed(index + 1)
  // Der Fokus bleibt in der Reihe: das nächste Bild, sonst das davor, sonst „Bild auswählen …“.
  await nextTick()
  const buttons = root.value?.querySelectorAll<HTMLButtonElement>('.thumb-remove')
  const at = focusAfterRemove(index, buttons?.length ?? 0)
  const next = at === undefined ? undefined : buttons?.[at]
  ;(next ?? root.value?.querySelector<HTMLButtonElement>('.choose'))?.focus()
}

/** Aus dem Dialog: ein Bild aus der Zwischenablage. Text geht vor, damit Einfügen in Felder bleibt, wie es ist. */
function paste(event: ClipboardEvent): void {
  const files = pastedImages(
    event.clipboardData ? { types: event.clipboardData.types, files: [...event.clipboardData.files] } : undefined,
    !!props.disabled
  )
  if (!files) return
  event.preventDefault()
  void add(files)
}

/** Nur Dateien von außen; Gezogenes aus der App (Explorer, Karten) bleibt unberührt. */
const carries = (event: DragEvent): boolean => carriesFiles(event.dataTransfer?.types)
/** Nimmt das Feld die gezogenen Dateien an? */
const takes = (event: DragEvent): boolean => !props.disabled && carries(event)
const filesOf = (event: DragEvent): File[] => [...(event.dataTransfer?.files ?? [])]

function dragOver(event: DragEvent): void {
  if (!takes(event)) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
  over.value = true
}

function dragLeave(event: DragEvent): void {
  if (event.relatedTarget instanceof Node && root.value?.contains(event.relatedTarget)) return
  over.value = false
}

function drop(event: DragEvent): void {
  over.value = false
  if (!takes(event)) return
  event.preventDefault()
  void add(filesOf(event))
}

function picked(event: Event): void {
  const input = event.target as HTMLInputElement
  const files = [...(input.files ?? [])]
  // Leeren, damit dieselbe Datei noch einmal gewählt werden kann.
  input.value = ''
  void add(files)
}

onBeforeUnmount(() => {
  for (const one of images.value) URL.revokeObjectURL(one.url)
})

defineExpose({ paste })
</script>

<template>
  <div
    ref="root"
    class="image-drop"
    :class="{ over }"
    @dragenter="dragOver"
    @dragover="dragOver"
    @dragleave="dragLeave"
    @drop="drop"
  >
    <slot />
    <div class="image-hint">
      <small :id="hintId">{{ over ? t.workflow.images.dropNow : hint }}</small>
      <button type="button" class="button quiet choose" :disabled="disabled" @click="picker?.click()">
        {{ t.workflow.images.choose }}
      </button>
      <input ref="picker" type="file" :accept="accept" multiple hidden tabindex="-1" @change="picked" />
    </div>
    <ul v-if="images.length" class="thumbs" :aria-label="t.workflow.images.label">
      <li v-for="(one, index) in images" :key="one.key" class="thumb">
        <img :src="one.url" :alt="t.workflow.images.preview(index + 1)" />
        <button
          type="button"
          class="thumb-remove"
          :disabled="disabled"
          :aria-label="t.workflow.images.remove(index + 1)"
          :title="t.workflow.images.remove(index + 1)"
          @click="remove(index)"
        >
          <AppIcon name="close" class="small" />
        </button>
      </li>
    </ul>
    <p v-if="problem" class="error" role="alert">{{ problem }}</p>
    <p class="visually-hidden" role="status">{{ said }}</p>
  </div>
</template>

<style scoped>
.image-drop {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: 6px;
  border-radius: var(--radius-m);
}

/* Beim Ziehen: gestrichelt im Akzent, wie die Ablageflächen der Ansicht. */
.image-drop.over {
  outline: 1px dashed var(--line-accent);
  outline-offset: 4px;
  background: color-mix(in srgb, var(--selected) 40%, transparent);
}

.image-drop.over .image-hint small {
  color: var(--accent);
}

.image-hint {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
}

.image-hint small {
  flex: 1 1 16em;
}

.choose {
  min-height: 30px;
  padding: 4px 8px;
  font-size: var(--text-s);
}

.thumbs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.thumb {
  position: relative;
  width: 96px;
  height: 64px;
}

.thumb img {
  display: block;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

/* ✕ oben rechts auf dem Bild, auf eigenem Grund, damit es auf jedem Bild lesbar bleibt. */
.thumb-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 24px;
  height: 24px;
  padding: 0;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-s);
  cursor: pointer;
}

.thumb-remove:hover:not(:disabled) {
  background: var(--hover);
  border-color: var(--line-hover);
}

.thumb-remove:disabled {
  opacity: 0.48;
  cursor: default;
}

@media (forced-colors: active) {
  .image-drop.over {
    outline-color: Highlight;
  }
}
</style>
