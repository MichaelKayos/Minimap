<script setup lang="ts">
import { ref, watch } from 'vue'
import type { PointAsset } from '../../../../shared/workflow/point-evidence'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { sniffImageType } from '../../../../shared/workflow/images'
const props = defineProps<{ path: string; file: PointAsset }>()
const t = useMessages()
const url = ref('')
const failed = ref(false)
watch(
  [() => props.path, () => props.file] as const,
  async ([path, file], _, cleanup) => {
    let live = true
    url.value = ''
    failed.value = false
    cleanup(() => {
      live = false
      if (url.value) URL.revokeObjectURL(url.value)
    })
    try {
      const reply = await api.workflow.pointAsset({ path, id: file.id })
      if (!live) return
      if ('reason' in reply || (sniffImageType(reply.data) ?? null) !== file.mime) {
        failed.value = true
        return
      }
      const blob = new Blob([reply.data.slice()], { type: file.mime ?? 'application/octet-stream' })
      url.value = URL.createObjectURL(blob)
    } catch {
      if (live) failed.value = true
    }
  },
  { immediate: true }
)
</script>
<template>
  <a
    v-if="url"
    :href="url"
    :download="file.mime ? file.src.split('/').at(-1) : file.name + '.bin'"
    :title="t.workflow.pointEvidence.download"
  >
    <img v-if="file.mime" :src="url" alt="" /><bdi>{{ file.name }}</bdi></a
  >
  <span v-else>{{ file.name }}<template v-if="failed"> · {{ t.workflow.pointEvidence.reason.missing }}</template></span>
</template>
<style scoped>
a {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--accent);
  overflow-wrap: anywhere;
}
img {
  width: 64px;
  height: 44px;
  object-fit: contain;
}
</style>
