<script setup lang="ts">
/** Unter der Liste im Reiter „Vorlagen“: Dateien, die sich nicht als Vorlage lesen ließen. */
import { computed } from 'vue'
import { REPO_TEMPLATES_PATH, type TemplateLists } from '../../../../shared/workflow/templates'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ files: TemplateLists['invalid'] }>()

const t = useMessages()
const words = computed(() => t.value.workflow.templates.manage)

const pathOf = (file: TemplateLists['invalid'][number]): string =>
  file.origin === 'repo'
    ? `${REPO_TEMPLATES_PATH}/${file.file}`
    : t.value.workflow.templates.picker.localPath(file.file)
</script>

<template>
  <section class="invalid" aria-labelledby="templates-invalid-heading">
    <h3 id="templates-invalid-heading">{{ words.invalid }}</h3>
    <ul>
      <li v-for="file in files" :key="`${file.origin}:${file.file}`">
        <code>{{ pathOf(file) }}</code>
      </li>
    </ul>
    <small>{{ words.invalidHint }}</small>
  </section>
</template>

<style scoped>
.invalid {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.invalid h3 {
  margin: 0;
  font-size: var(--text-s);
  font-weight: 600;
}

.invalid ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.invalid code {
  font-family: var(--mono);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}
</style>
