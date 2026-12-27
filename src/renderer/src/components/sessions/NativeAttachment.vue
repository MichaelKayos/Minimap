<script setup lang="ts">
import { FileText, FileSpreadsheet } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { imageFile, officeFile } from '../../../../shared/sessions/native-context'
import { readAttachments } from '../../sessions/native-references'
import { useMessages } from '../../composables/use-i18n'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ file: File }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeReferences)
const url = ref('')
const open = ref(false)
const text = ref<string>()
const invalid = ref(false)
watch(
  () => props.file,
  (file, _, cleanup) => {
    open.value = false
    invalid.value = false
    text.value = undefined
    if (!imageFile.test(file.name)) return
    const src = URL.createObjectURL(file)
    url.value = src
    cleanup(() => {
      URL.revokeObjectURL(src)
      url.value = ''
    })
  },
  { immediate: true }
)
async function inspect() {
  open.value = true
  if (url.value) return
  const file = props.file
  const result = await readAttachments([file])
  if (file !== props.file) return
  invalid.value = 'reason' in result
  text.value = 'value' in result ? result.value[0]?.text : undefined
}
</script>
<template>
  <button
    type="button"
    class="button quiet attachment"
    :title="t.preview + ' · ' + file.name"
    :aria-label="t.preview + ' · ' + file.name"
    @click="inspect"
  >
    <img v-if="url" :src="url" alt="" />
    <FileSpreadsheet v-else-if="/\.(xlsx|csv|tsv)$/i.test(file.name)" :size="13" aria-hidden="true" />
    <FileText v-else :size="13" aria-hidden="true" />
    <span class="truncate">{{ file.name }}</span>
  </button>
  <ModalDialog
    v-if="open"
    class="modal-dialog attachment-preview"
    :aria-label="file.name"
    return-focus
    @close="open = false"
  >
    <header>
      <strong class="truncate">{{ file.name }}</strong
      ><button type="button" class="button" :aria-label="t.closePreview" @click="open = false">×</button>
    </header>
    <p v-if="officeFile.test(file.name)">{{ t.converted }}</p>
    <p v-if="invalid" role="alert">{{ t.invalid }}</p>
    <img v-else-if="url" :src="url" :alt="file.name" @error="invalid = true" />
    <pre v-else tabindex="0">{{ text ?? t.loading }}</pre>
  </ModalDialog>
</template>
<style scoped>
.attachment,
header {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.attachment {
  font-size: var(--text-s);
  padding: 1px 0 1px 6px;
  min-height: 24px;
  gap: 5px;
}
.attachment svg {
  color: inherit;
  flex: none;
}
.attachment img {
  width: 24px;
  height: 20px;
  margin-left: -3px;
  object-fit: cover;
  border-radius: var(--radius-s);
}
header {
  justify-content: space-between;
  margin-bottom: 12px;
}
.attachment-preview {
  width: min(800px, 90vw);
  padding: 16px;
}
.attachment-preview img {
  display: block;
  max-width: 100%;
  max-height: 70vh;
  margin: auto;
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
  max-height: 60vh;
  overflow: auto;
}
</style>
