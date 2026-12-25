<script setup lang="ts">
/** Das Bild eines Schritts mit seinen Verbindungen als Text und den Belegen; ein Beleg öffnet seine Stelle. */
import { ref } from 'vue'
import type { Picture } from '../../../../shared/diagrams/picture'
import { sourceOf } from '../../../../shared/interactions/c4/source'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useOpenFile } from '../../composables/use-open-file'

defineProps<{ picture: Picture & { url: string }; sources: readonly { label: string; source: string }[] }>()

const t = useMessages()
const openFile = useOpenFile()
/** Warum ein Beleg nicht aufging, neben ihm als Wort. */
const notOpened = ref<{ source: string; reason: 'notFound' | 'openFailed' }>()

async function open(source: string): Promise<void> {
  const place = sourceOf(source)
  if (!place) return
  notOpened.value = undefined
  const found = await api.explorer.existingFiles([place.path]).catch(() => undefined)
  const entry = found?.[0]
  if (entry) await openFile(entry, { line: place.line })
  else notOpened.value = { source, reason: found ? 'notFound' : 'openFailed' }
}
</script>

<template>
  <p class="about">{{ picture.about }}</p>
  <div class="picture" tabindex="0" role="group" :aria-label="picture.about">
    <img
      :src="picture.url"
      :alt="picture.about"
      :width="picture.width"
      :height="picture.height"
      :style="{ minWidth: `${Math.round(picture.width * 0.75)}px` }"
    />
  </div>
  <details v-if="picture.links.length">
    <summary>{{ t.diagramStory.connections }}</summary>
    <ul class="compact-list">
      <li v-for="(link, index) in picture.links" :key="index">{{ link }}</li>
    </ul>
  </details>
  <details v-if="sources.length" data-test="diagram-sources">
    <summary>{{ t.diagramStory.sources }}</summary>
    <ul class="compact-list">
      <li v-for="{ label, source } in sources" :key="`${label} ${source}`">
        {{ label }}
        <button type="button" class="text-button link" @click="open(source)">
          <code>{{ source }}</code>
        </button>
        <span v-if="notOpened?.source === source" class="muted" role="status">
          {{ t.diagramView[notOpened.reason] }}
        </span>
      </li>
    </ul>
  </details>
</template>

<style scoped>
.about {
  margin: 16px 0 10px;
  color: var(--muted);
  font-size: var(--text-m);
}
.picture {
  overflow-x: auto;
}
.picture img {
  display: block;
  max-width: 100%;
  height: auto;
}
details {
  margin-top: 14px;
  font-size: var(--text-m);
}
summary {
  width: fit-content;
  color: var(--muted);
  cursor: pointer;
}
details ul {
  margin-top: 6px;
  overflow-wrap: anywhere;
}
</style>
