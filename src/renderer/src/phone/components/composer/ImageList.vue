<script setup lang="ts">
/** Die Vorschaubilder einer Nachricht, jedes mit einem Knopf zum Entfernen; `reading`: Das nächste entsteht gerade. */
import { nextTick, useTemplateRef } from 'vue'
import { X } from '@lucide/vue'
import type { ImageInput } from '../../composables/use-images'
import { useRemoteText } from '../../composables/use-remote-text'

const props = defineProps<{ images: ImageInput; locked: boolean }>()
const emit = defineEmits<{ emptied: [] }>()
const t = useRemoteText()
const items = useTemplateRef<HTMLButtonElement[]>('items')
/** Der Knopf verschwindet mit seinem Bild: Der Fokus geht auf den nächsten, ohne einen ins Textfeld. */
async function remove(index: number): Promise<void> {
  const focused = items.value?.includes(document.activeElement as HTMLButtonElement)
  // Mit dem letzten Bild verschwindet auch diese Liste.
  if (focused && props.images.list.length === 1) emit('emptied')
  props.images.remove(index)
  await nextTick()
  if (focused) items.value?.[Math.min(index, props.images.list.length - 1)]?.focus()
}
</script>

<template>
  <ul :aria-label="t.images.attached(images.list.length)">
    <li v-for="(url, index) in images.list" :key="url">
      <img :src="url" :alt="t.images.one(index + 1)" />
      <button
        ref="items"
        type="button"
        :aria-label="t.images.remove(index + 1)"
        :disabled="locked"
        @mousedown.prevent
        @click="remove(index)"
      >
        <X aria-hidden="true" />
      </button>
    </li>
    <li v-if="images.reading" class="next" aria-hidden="true" />
  </ul>
</template>

<style scoped>
/* Oben und rechts bleibt Platz, weil die Knöpfe über die Ecke ragen. */
ul {
  display: flex;
  gap: 18px;
  margin: 0;
  padding: 10px 12px 0 0;
  overflow-x: auto;
  list-style: none;
  scrollbar-width: none;
}

li {
  position: relative;
  flex: none;
  width: 64px;
  height: 64px;
}

img,
.next {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-l);
  box-sizing: border-box;
}

.next {
  width: 64px;
  height: 64px;
  border-style: dashed;
}

/* Fingerbreit über die Ecke hinaus, damit das Bild selbst frei bleibt; zu sehen ist nur der Kreis. */
button {
  position: absolute;
  top: -10px;
  right: -12px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  color: var(--text);
  background: none;
  border: 0;
  border-radius: var(--radius-l);
}

svg {
  width: 20px;
  height: 20px;
  padding: 3px;
  box-sizing: border-box;
  background: var(--base);
  border-radius: var(--radius-round);
}
</style>
