<script setup lang="ts">
/** Verbindung und Rechte dieses Handys. Die Rechte vergibt nur der Rechner. */
import { computed } from 'vue'
import SwitchButton from '../../components/ui/SwitchButton.vue'
import { useConnection } from '../composables/use-connection'
import { useNotifications } from '../composables/use-notifications'
import { useRemoteText } from '../composables/use-remote-text'

defineProps<{ installed: boolean; needsHelp: boolean }>()
defineEmits<{ install: [] }>()
const t = useRemoteText()
const { live, device } = useConnection()
const { available, checked, on, toggle } = useNotifications()
const computer = location.host
const rights = computed(() => ({
  read: true,
  send: true,
  control: device.value.control,
  start: device.value.start
}))
</script>

<template>
  <h1 class="visually-hidden" tabindex="-1">{{ t.tabs.device }}</h1>
  <div class="scroll">
    <section>
      <h2>{{ t.connection }}</h2>
      <dl class="facts">
        <dt>{{ t.computer }}</dt>
        <dd role="status">{{ computer }} · {{ live ? t.isConnected : t.reconnecting }}</dd>
        <template v-if="device.label">
          <dt>{{ t.marker }}</dt>
          <dd>{{ device.label }}</dd>
        </template>
      </dl>
    </section>
    <section>
      <h2>{{ t.rights }}</h2>
      <ul class="rows">
        <li v-for="(granted, right) in rights" :key="right">
          <span>{{ right === 'read' && device.pulls ? t.pulls.readRight : t.right[right] }}</span
          ><b :class="{ off: !granted }">{{ granted ? t.allowed : t.off }}</b>
        </li>
      </ul>
    </section>
    <section class="more">
      <SwitchButton v-if="available" :on="on" :label="t.notifications" @toggle="toggle" />
      <button v-if="!installed" type="button" class="button" @click="$emit('install')">{{ t.install }}</button>
    </section>
    <p v-if="needsHelp" class="help" role="status">{{ t.installHelp }}</p>
    <p v-if="checked && !available" class="help">{{ t.trust }}</p>
  </div>
</template>

<style scoped>
li {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 0;
}

b {
  font-weight: 600;
}

.off,
.help {
  color: var(--muted);
}

.more {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 24px;
}

.more :deep(.switch-button) {
  height: 44px;
  margin-left: -6px;
  font-size: var(--text-base);
}
</style>
