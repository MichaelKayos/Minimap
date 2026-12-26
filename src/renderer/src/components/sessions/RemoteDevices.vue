<script setup lang="ts">
/**
 * Die gekoppelten Geräte im Dialog von Remote Control: entfernen, Rechte geben und entziehen. Gesperrt heißt
 * `aria-disabled`, damit der Fokus bleibt; die Sperre selbst hält `RemoteControl`.
 */
import { computed } from 'vue'
import { remoteText } from '../../../../shared/i18n/remote'
import { currentLanguage, currentLocale } from '../../composables/use-i18n'
import type { RemoteDetails, RemoteSettings } from '../../../../shared/remote'
const t = computed(() => remoteText(currentLanguage()))
defineProps<{ details: RemoteDetails; pending: boolean; inviting: boolean }>()
const emit = defineEmits<{ change: [options: Omit<RemoteSettings, 'enabled'>] }>()
type Phone = RemoteDetails['devices'][number]
/** Das Häkchen folgt dem Stand des Rechners, nicht dem Klick: Ein Recht gilt erst, wenn es gespeichert ist. */
function toggle(event: Event, phone: Phone, right: 'control' | 'start') {
  if (event.target instanceof HTMLInputElement) event.target.checked = phone[right]
  emit('change', { device: phone.id, [right]: !phone[right] })
}
</script>
<template>
  <div>
    <p v-if="details.devices.length">{{ t.devices }}</p>
    <div v-for="phone in details.devices" :key="phone.id" class="device">
      <div>
        <b>{{ phone.name || t.device }} · {{ phone.id.slice(0, 6) }}</b>
        <button
          type="button"
          class="button quiet"
          :aria-disabled="pending || undefined"
          @click="emit('change', { device: phone.id })"
        >
          {{ t.remove }}
        </button>
      </div>
      <small>{{ t.expires }} {{ new Date(phone.until).toLocaleDateString(currentLocale()) }}</small>
      <label
        ><input
          type="checkbox"
          :checked="phone.control"
          :aria-disabled="pending || undefined"
          @change="toggle($event, phone, 'control')"
        />{{ t.allow }}</label
      >
      <label
        ><input
          type="checkbox"
          :checked="phone.start"
          :aria-disabled="pending || undefined"
          @change="toggle($event, phone, 'start')"
        />{{ t.allowStart }}</label
      >
    </div>
    <small v-if="details.devices.length >= 16">{{ t.limit }}</small>
    <button
      v-else-if="!inviting"
      type="button"
      class="button"
      :aria-disabled="pending || undefined"
      @click="emit('change', { invite: true })"
    >
      {{ details.devices.length ? t.add : t.addFirst }}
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
