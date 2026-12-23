<script setup lang="ts">
import { PREVIEW_TEXT_BYTES } from '../../../../shared/explorer'
import type { PaneBanner } from '../../frame/plugin-slots'
import { megabytes } from '../../preview/file-view'
import { useMessages } from '../../composables/use-i18n'
defineProps<{
  truncated: boolean
  opening: boolean
  openLabel: string
  openFailure: string
  noticeText: string
  failure: string
  /** Der Hinweis der eigenen Ansicht, bei Nutzer-Erweiterungen mit seiner Sprache (erweiterungen/24). */
  canvasBanner: PaneBanner | undefined
}>()
const emit = defineEmits<{ open: []; reload: []; keep: [] }>()
const t = useMessages()
</script>
<template>
  <p v-if="truncated" class="banner notice-banner">
    {{ t.files.preview.truncated(megabytes(PREVIEW_TEXT_BYTES)) }}
    <button type="button" class="button" :disabled="opening" :aria-busy="opening" @click="emit('open')">
      {{ openLabel }}
    </button>
  </p>
  <p v-if="openFailure" class="banner notice-banner" role="alert">{{ t.files.preview.openFailed(openFailure) }}</p>
  <p v-if="noticeText" class="banner notice-banner" role="alert">
    {{ noticeText }}
    <button type="button" class="button" @click="emit('reload')">{{ t.files.editing.reload }}</button>
    <button type="button" class="button" @click="emit('keep')">{{ t.files.editing.keepMine }}</button>
  </p>
  <p v-if="failure" class="banner notice-banner failure" role="alert">
    {{ t.files.editing.saveFailed(failure) }}
  </p>
  <p v-if="canvasBanner" class="banner notice-banner" :lang="canvasBanner.lang">{{ canvasBanner.text }}</p>
</template>
<style scoped>
.banner .button {
  white-space: normal;
}

.banner.failure {
  color: var(--red);
}

@container (max-width: 280px) {
  .banner {
    margin-inline: 8px;
    padding-inline: 8px;
  }
}
</style>
