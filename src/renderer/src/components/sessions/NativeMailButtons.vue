<script setup lang="ts">
import { computed } from 'vue'
import { AtSign, ShieldCheck } from '@lucide/vue'
import { useMessages } from '../../composables/use-i18n'
import type { NativeMail } from '../../composables/use-native-mail'
const props = defineProps<{ mail: NativeMail; allowed: boolean }>()
defineEmits<{ dismiss: [] }>()
const messages = useMessages()
const labels = computed(() => messages.value.nativeMail)
const grant = computed(() => props.mail.state.value?.grant)
</script>
<template>
  <button
    type="button"
    class="button quiet sessions-menu"
    :aria-label="labels.sessions"
    :title="labels.sessions"
    :disabled="!allowed"
    @click="
      $emit('dismiss');
      mail.open('actions')
    "
  >
    <AtSign /><span>{{ labels.sessions }}</span>
  </button>
  <button
    type="button"
    class="button quiet mail-grant"
    :aria-label="labels.grant"
    :title="labels.grant"
    :class="{ granted: grant }"
    @click="
      $emit('dismiss');
      mail.open('grant')
    "
  >
    <ShieldCheck /><span>{{ labels.grant }}</span>{{ grant ? grant.remaining + '/10' : labels.off }}
  </button>
</template>
