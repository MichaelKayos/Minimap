<script setup lang="ts">
/** Der Systemkontext, wie ihn die Diagramm-Kommandos zeichnen (`src/shared/diagrams/`). */
import { ref, watchEffect } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import { DIAGRAM_FORMAT, readDiagramDocument, targetOf } from '@src/shared/diagrams/document'
import { drawPicture } from '@src/shared/diagrams/picture'
import { DIAGRAM_WORDS } from '@src/shared/diagrams/words'
import { crossed, few, load, longNames, minimap } from './modelle'

const dummy = useClickdummy()

const source = dummy.load
  ? load
  : dummy.isOn('lange-namen')
    ? longNames
    : dummy.isOn('ein-nachbar')
      ? few
      : dummy.isOn('untereinander')
        ? crossed
        : minimap
const { title, revision } = source

async function draw(state: string): Promise<string> {
  const diagrams = { system: { type: 'c4', ...source } }
  const document = readDiagramDocument({ format: DIAGRAM_FORMAT, title, revision, diagrams })
  if ('reason' in document) throw new Error(`${document.rule} ${document.path}`)
  const target = targetOf(document.diagrams, { diagram: 'system' })
  if ('reason' in target) throw new Error(target.rule)
  const theme = state === 'bild-dunkel' ? 'dark' : 'light'
  const picture = await drawPicture(target, { words: DIAGRAM_WORDS.de.picture, theme, revision })
  if ('reason' in picture) throw new Error(picture.rule)
  return picture.svg
}

const picture = ref('')
watchEffect(async () => {
  picture.value = `data:image/svg+xml,${encodeURIComponent(await draw(dummy.state.value))}`
})
</script>

<template>
  <main class="page">
    <img v-if="picture" class="picture" :src="picture" :alt="title" />
  </main>
</template>

<style scoped>
.page {
  display: grid;
  gap: 12px;
  align-content: start;
  height: 100vh;
  padding: 16px;
  overflow: auto;
}
.picture {
  max-width: 100%;
  height: auto;
}
</style>
