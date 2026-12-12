<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'

const t = useMessages()
const surface = useTemplateRef('surface')
defineExpose({ surface })
</script>

<template>
  <div ref="surface" class="item-detail" role="group" :aria-label="t.environment.view.itemDetail"></div>
</template>

<style scoped>
.item-detail {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
</style>
