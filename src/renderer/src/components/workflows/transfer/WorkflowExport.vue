<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { useWorkflowsStore } from '../../../stores/workflows'
import { libraryError } from '../../../workflows/library'
import type { ExportRequest } from '../../../../../shared/contract/workflows'

const store = useWorkflowsStore()
const t = useMessages()
const l = computed(() => t.value.workflows.library)
const suffix = { xml: '.bpmn', package: '.workflow.json', markdown: '.md' }
const format = ref<ExportRequest['format']>('package')
const personal = ref(false)
const text = ref('')
const error = ref('')
const url = ref('')
const filename = computed(() => (store.base?.file.replace(/\.bpmn$/, '') || 'workflow') + suffix[format.value])
watch(
  [format, personal],
  async ([kind, template], _, cleanup) => {
    let current = true
    let link = ''
    cleanup(() => {
      current = false
      if (link) URL.revokeObjectURL(link)
    })
    text.value = ''
    error.value = ''
    url.value = ''
    const doc = store.base
    if (!doc || store.dirty || store.conflict) {
      error.value = l.value.change
      return
    }
    try {
      const result = await store.exportFile({
        file: doc.file,
        revision: doc.revision,
        format: kind,
        personal: kind === 'package' && template
      })
      if (!current) return
      if ('reason' in result) {
        error.value = libraryError(result, l.value)
        return
      }
      text.value = result.text
      link = URL.createObjectURL(new Blob([result.text], { type: 'text/plain;charset=utf-8' }))
      url.value = link
    } catch {
      if (current) error.value = l.value.failed
    }
  },
  { immediate: true }
)
</script>
<template>
  <section class="transfer-body">
    <label class="field"
      ><span class="caption">{{ l.exportTitle }}</span>
      <select v-model="format">
        <option value="package">{{ l.package }}</option>
        <option value="xml">{{ l.xml }}</option>
        <option value="markdown">{{ l.markdown }}</option>
      </select>
    </label>
    <label v-if="format === 'package'"><input v-model="personal" type="checkbox" /> {{ l.personal }}</label>
    <p class="hint">{{ format === 'xml' ? l.loss : l.portable }}</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <pre v-else-if="text" tabindex="0">{{ text }}</pre>
    <p v-else role="status">{{ l.loading }}</p>
  </section>
  <footer class="dialog-actions">
    <span class="dialog-note path">{{ filename }}</span>
    <a v-if="url" class="button primary" :href="url" :download="filename">{{ l.download }}</a>
  </footer>
</template>
<style scoped>
pre {
  margin: 0;
  padding: 12px;
  min-height: 72px;
  max-height: 46vh;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: var(--inset);
  border-radius: var(--radius-m);
  font: var(--text-m)/1.5 var(--mono);
}
a {
  text-decoration: none;
}
</style>
