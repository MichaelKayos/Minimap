<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useDrawerStore } from '../../stores/drawer'
import { useReviewChatStore } from '../../stores/review-chat'
import SidebarResizer from './SidebarResizer.vue'

const ReviewChat = defineAsyncComponent(() => import('../workflow/ReviewChat.vue'))
const reviewChat = useReviewChatStore()
const drawer = useDrawerStore()
const t = useMessages()
</script>
<template>
  <ReviewChat v-if="reviewChat.selected" />
  <!-- Der Inhalt hat mehrere mögliche Wurzeln. Nur den gemeinsamen Rahmen
           ausblenden, damit ein eingebettetes Terminal eingehängt bleibt. -->
  <div v-show="!reviewChat.selected" class="sidebar-body">
    <slot />
  </div>
  <SidebarResizer
    v-if="drawer.rightExpanded"
    right
    :label="t.sidebar.resizer.rightLabel"
    :title="t.sidebar.resizer.title"
    :value-text="t.sidebar.resizer.value"
  />
</template>
<style scoped>
.sidebar-body {
  display: contents;
}
</style>
