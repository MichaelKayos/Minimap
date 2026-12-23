<script setup lang="ts">
// „n weitere anzeigen“ unter einer Liste des Reiters „Umgebung“; aufgeklappt „Weniger anzeigen“.
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ more: number }>()
const all = defineModel<boolean>({ required: true })
const messages = useMessages()
const t = computed(() => messages.value.nativeEnvironment)
</script>

<template>
  <li>
    <button type="button" class="row more" :aria-expanded="all" @click="all = !all">
      {{ all ? t.less : t.more(more) }}
    </button>
  </li>
</template>

<style scoped src="./native-environment.css"></style>
