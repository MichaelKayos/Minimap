<script setup lang="ts">
/**
 * Die Seite Arbeitsstände im Hauptbereich (M15, Ticket 53): mit `id` der Editor dieses Stands,
 * sonst die Übersicht des Projekts. Beim Wechsel bekommt die Überschrift den Fokus, außer er
 * liegt schon in der Seite.
 */
import { nextTick, useTemplateRef, watch } from 'vue'
import WorkContextEditor from './WorkContextEditor.vue'
import WorkContextOverview from './WorkContextOverview.vue'

const props = defineProps<{ id?: string | undefined; hidden?: boolean }>()
const root = useTemplateRef<HTMLElement>('root')

watch(
  () => props.id,
  async () => {
    await nextTick()
    const page = root.value
    if (!page || props.hidden || page.contains(document.activeElement)) return
    const heading = page.querySelector<HTMLHeadingElement>('h1')
    if (!heading) return
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  },
  { immediate: true, flush: 'post' }
)
</script>

<template>
  <div ref="root" class="work-context-page">
    <!-- Je Stand eine eigene Instanz: Der offene Reiter des vorigen Stands bleibt nicht stehen. -->
    <WorkContextEditor v-if="id" :key="id" :id="id" />
    <WorkContextOverview v-else />
  </div>
</template>

<style scoped>
.work-context-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}
</style>
