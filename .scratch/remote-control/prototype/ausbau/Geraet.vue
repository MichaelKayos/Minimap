<script setup lang="ts">
/** Verbindung und Rechte dieses Handys. Die Rechte vergibt nur der Rechner. */
import { ref } from 'vue'
import SwitchButton from '@src/renderer/src/components/ui/SwitchButton.vue'
import { remoteText } from '@src/shared/i18n/remote'
import { useRemote } from './steuerung'

const { rights, offline, texte } = useRemote()
const remote = remoteText('de')
const notify = ref(false)
const granted = { read: true, send: true, control: rights.control, start: rights.start }
</script>

<template>
  <header class="top">
    <h1>{{ texte.tabs.device }}</h1>
  </header>
  <div class="scroll">
    <section>
      <h2>{{ texte.connection }}</h2>
      <dl class="facts">
        <dt>{{ texte.computer }}</dt>
        <dd>192.168.178.24 · {{ offline ? remote.reconnecting : texte.connected }}</dd>
        <dt>{{ texte.code }}</dt>
        <dd>a7f31c</dd>
        <dt>{{ texte.until }}</dt>
        <dd>24.3.2027</dd>
      </dl>
    </section>
    <section>
      <h2>{{ texte.rights }}</h2>
      <ul class="rows">
        <li v-for="(on, right) in granted" :key="right">
          <span>{{ texte.right[right] }}</span
          ><b :class="{ off: !on }">{{ on ? texte.allowed : texte.off }}</b>
        </li>
      </ul>
    </section>
    <section class="more">
      <SwitchButton :on="notify" :label="remote.notifications" @toggle="notify = $event" />
      <button type="button" class="button">{{ remote.install }}</button>
    </section>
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

.off {
  color: var(--muted);
}

.more {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 24px;
}

.more :deep(.switch-button) {
  height: 44px;
  margin-left: -6px;
  font-size: var(--text-base);
}
</style>
