<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import type { NativeMail } from '../../composables/use-native-mail'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import NativeMailHistory from './NativeMailHistory.vue'
const NativeMailDialog = defineAsyncComponent(() => import('./NativeMailDialog.vue'))
defineProps<{ mail: NativeMail; disabled: boolean; dialog: NativeSnapshot | undefined; cwd: string | undefined }>()
</script>
<template>
  <NativeMailHistory v-if="mail.state.value?.jobs.length" :mail="mail" :disabled="disabled" />
  <NativeMailDialog v-if="dialog" :mail="mail" :snapshot="dialog" :cwd="cwd" />
</template>
