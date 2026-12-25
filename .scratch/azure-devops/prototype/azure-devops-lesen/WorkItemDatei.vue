<script setup lang="ts">
/** Platzhalter für die Dateivorschau der App: zeigt den Inhalt der Datei als Text. */
import { computed, onMounted, ref } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { fileOf, type WorkItem } from './daten'
import { useTexte } from './texte'

const props = defineProps<{ item: WorkItem }>()
const emit = defineEmits<{ back: [] }>()
const t = useTexte()
const text = computed(() => fileOf(props.item))
const back = ref<HTMLButtonElement>()
onMounted(() => back.value?.focus())
</script>

<template>
  <section class="page has-back">
    <header>
      <button ref="back" class="button quiet back-link" @click="emit('back')">
        <AppIcon name="back" />{{ t.back }}
      </button>
      <p class="path">.minimap/azure-devops/backlog/{{ item.id }}.md</p>
    </header>
    <div class="body">
      <pre tabindex="0">{{ text }}</pre>
    </div>
  </section>
</template>

<style scoped>
.path,
pre {
  margin: 0;
  font-family: var(--mono);
  overflow-wrap: anywhere;
}
pre {
  padding: 14px;
  white-space: pre-wrap;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
</style>
