<script setup lang="ts">
/**
 * Bilder und Dateien über dem Text eines Eingabefelds und, nach dem Plus, woher Weiteres kommt: aus der Zwischenablage,
 * den Fotos oder den Dateien. „Einfügen“ braucht einen eigenen Knopf, weil iOS es im Textfeld bei einem Bild nicht anbietet.
 */
import { ClipboardPaste, FileText, Image } from '@lucide/vue'
import type { ImageInput } from '../../composables/use-images'
import { useRemoteText } from '../../composables/use-remote-text'
import FileList from './FileList.vue'
import ImageList from './ImageList.vue'

const props = defineProps<{
  images: ImageInput
  /** Ob die Knöpfe für ein weiteres dastehen. */
  adding: boolean
  locked: boolean
  /** Was die Nachricht aufhält oder schiefging, oder ein bloßer Stand. */
  note: string | undefined
  problem: boolean
}>()
const emit = defineEmits<{ added: []; emptied: [] }>()
const t = useRemoteText()
async function take(work: Promise<void>): Promise<void> {
  await work
  if (!props.images.problem) emit('added')
}
function pick(event: Event): void {
  const field = event.target
  if (!(field instanceof HTMLInputElement)) return
  const files = [...(field.files ?? [])]
  // Dasselbe Foto noch einmal zu wählen, soll wieder zählen.
  field.value = ''
  if (files.length) void take(props.images.add(files))
}
</script>

<template>
  <div v-if="images.count || images.reading || adding || note" class="images">
    <ImageList
      v-if="images.list.length || images.reading"
      :images="images"
      :locked="locked"
      @emptied="$emit('emptied')"
    />
    <FileList v-if="images.files.length" :images="images" :locked="locked" @emptied="$emit('emptied')" />
    <div v-if="adding" class="ways">
      <button
        v-if="images.pastes"
        type="button"
        class="button"
        :disabled="locked || images.reading"
        @mousedown.prevent
        @click="take(images.paste())"
      >
        <ClipboardPaste aria-hidden="true" />{{ t.images.paste }}
      </button>
      <label class="button" :class="{ disabled: locked || images.reading }">
        <Image aria-hidden="true" />{{ t.images.pick }}
        <input type="file" accept="image/*" multiple :disabled="locked || images.reading" @change="pick" />
      </label>
      <label class="button" :class="{ disabled: locked || images.reading }">
        <FileText aria-hidden="true" />{{ t.images.file }}
        <input type="file" multiple :disabled="locked || images.reading" @change="pick" />
      </label>
    </div>
    <p v-if="note" :class="{ problem }">{{ note }}</p>
  </div>
</template>

<style scoped>
.images {
  display: grid;
  flex: 1 0 100%;
  gap: 8px;
  min-width: 0;
  padding: 6px 4px 4px;
}

.ways {
  display: flex;
  gap: 8px;
}

.ways .button {
  position: relative;
  flex: 1;
  justify-content: center;
  gap: 8px;
  padding-inline: 8px;
}

.ways svg {
  width: 18px;
  height: 18px;
}

.ways input {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
  cursor: pointer;
}

.ways .button:has(:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.ways .disabled {
  opacity: 0.6;
}

p {
  margin: 0;
  padding: 0 4px;
  color: var(--muted);
  font-size: var(--text-m);
}

.problem {
  color: var(--amber);
  font-weight: 600;
}

/* Wenig Höhe, quer oder neben der Tastatur: Bilder klein, die Wege daneben. */
:global(:root[data-low='true'] .remote .phone-composer .images) {
  grid-template-columns: minmax(0, auto) minmax(min-content, 1fr);
  align-items: center;
}

:global(:root[data-low='true'] .remote .phone-composer .images li) {
  width: 56px;
  height: 56px;
}
</style>
