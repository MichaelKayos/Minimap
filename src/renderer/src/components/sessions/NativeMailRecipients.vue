<script setup lang="ts">
import { computed } from 'vue'
import { X, Plus } from '@lucide/vue'
import { useMessages } from '../../composables/use-i18n'
import type { NativeMail } from '../../composables/use-native-mail'
defineProps<{ mail: NativeMail }>()
defineEmits<{ clear: [] }>()
const messages = useMessages()
const labels = computed(() => messages.value.nativeMail)
</script>
<template>
  <div class="mail-recipients">
    <small>{{ mail.council.value ? labels.group : labels.to }}</small>
    <button
      type="button"
      v-for="(target, n) in mail.chosen.value"
      :key="n"
      class="button quiet"
      :title="labels.remove"
      @click="mail.remove(n)"
    >
      <span class="truncate">{{ mail.name(target) }}{{ target.kind === 'new' ? ' · ' + labels.new : '' }}</span
      ><X :size="13" />
    </button>
    <button type="button" class="button quiet" :aria-label="labels.more" @click="mail.open('targets')">
      <Plus :size="14" />
    </button>
    <button type="button" class="button quiet" :aria-label="labels.clear" @click="$emit('clear')">
      <X :size="14" />
    </button>
  </div>
  <small v-if="mail.problem.value" role="alert">{{ mail.problem.value }}</small>
</template>
