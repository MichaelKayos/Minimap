<script setup lang="ts">
import { computed } from 'vue'
import { remoteText } from '../../../../shared/i18n/remote'
import { currentLanguage } from '../../composables/use-i18n'
import type { RemoteDetails, RemoteSettings } from '../../../../shared/remote'
const t = computed(() => remoteText(currentLanguage()))
defineProps<{ details: RemoteDetails; pending: boolean; inviting: boolean }>()
const emit = defineEmits<{ change: [options: Omit<RemoteSettings, 'enabled'>] }>()
</script>
<template>
  <div>
    <p v-if="details.devices.length">{{ t.devices }}</p>
    <div v-for="phone in details.devices" :key="phone.id" class="device">
      <div>
        <b>{{ phone.name || t.device }} · {{ phone.id.slice(0, 6) }}</b>
        <button type="button" class="button quiet" :disabled="pending" @click="emit('change', { device: phone.id })">
          {{ t.remove }}
        </button>
      </div>
      <small>{{ t.expires }} {{ new Date(phone.until).toLocaleDateString() }}</small>
      <label
        ><input
          type="checkbox"
          :checked="phone.control"
          :disabled="pending"
          @change="emit('change', { device: phone.id, control: !phone.control })"
        />{{ t.allow }}</label
      >
      <label
        ><input
          type="checkbox"
          :checked="phone.start"
          :disabled="pending"
          @change="emit('change', { device: phone.id, start: !phone.start })"
        />{{ t.allowStart }}</label
      >
    </div>
    <small v-if="details.devices.length >= 16">{{ t.limit }}</small>
    <button
      v-else-if="!inviting"
      type="button"
      class="button"
      :disabled="pending"
      @click="emit('change', { invite: true })"
    >
      {{ t.add }}
    </button>
  </div>
</template>
<style scoped>
.device {
  border-block-start: 1px solid var(--line);
  padding: 10px 0;
}
.device div {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.device label {
  display: block;
  margin-top: 6px;
}
</style>
