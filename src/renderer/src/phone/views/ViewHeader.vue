<script setup lang="ts">
/** Der Kopf einer geöffneten Ansicht: zurück und ihr Name. Beim Öffnen geht der Fokus auf den Namen. */
import { onMounted, useTemplateRef } from 'vue'
import AppIcon from '../../components/ui/AppIcon.vue'
import { useRemoteText } from '../composables/use-remote-text'

defineProps<{ title: string }>()
defineEmits<{ back: [] }>()
const t = useRemoteText()
const heading = useTemplateRef('heading')
onMounted(() => heading.value?.focus())
</script>

<template>
  <header class="top sub">
    <button type="button" class="icon-button back" :aria-label="t.back" @click="$emit('back')">
      <AppIcon name="back" />
    </button>
    <h1 ref="heading" tabindex="-1">{{ title }}</h1>
  </header>
</template>
