<script setup lang="ts">
import type { Environment } from '../../../../shared/environment'
import { useMessages } from '../../composables/use-i18n'
import LoadingNotice from '../ui/LoadingNotice.vue'

defineProps<{ environment: Environment }>()
const t = useMessages()
</script>

<template>
  <LoadingNotice class="checking" :label="t.environment.app.loadingProject(environment.name)" />
</template>
