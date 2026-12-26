<script setup lang="ts">
/**
 * Einstellungen und Angaben zur App: Projekt, Verbindung, womit neue Chats beginnen, der Weg zu den Agenten, Mitteilungen, was dieses Gerät darf, Version
 * und Abmelden. Die Rechte vergibt nur der Rechner.
 */
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { ChevronRight } from '@lucide/vue'
import SwitchButton from '../../../components/ui/SwitchButton.vue'
import { currentLocale } from '../../../composables/use-i18n'
import { useConnection } from '../../composables/use-connection'
import { useNotifications } from '../../composables/use-notifications'
import { usePhone } from '../../composables/use-phone'
import { useRemoteText } from '../../composables/use-remote-text'
import { createRow, useRowFocus } from '../../composables/use-view-focus'
import ProjectSwitch from './ProjectSwitch.vue'
import StartDefaults from './StartDefaults.vue'
import ScreenContent from '../frame/ScreenContent.vue'
import ScreenHeader from '../frame/ScreenHeader.vue'
import ScreenView from '../frame/ScreenView.vue'

const { navigation, installation } = usePhone()
const { installed, needsHelp, install } = installation
const t = useRemoteText()
const { live, online, seenAt, device, leave } = useConnection()
const { available, checked, on, denied, toggle } = useNotifications()
const computer = location.host
const version = import.meta.env.MINIMAP_VERSION
const rights = computed(() => ({
  read: true,
  send: true,
  control: device.value.control,
  start: device.value.start
}))
/** Getrennt steht da, von wann das Gezeigte ist. */
const lastSeen = computed(() =>
  online.value || seenAt.value === undefined
    ? undefined
    : t.value.asOf(new Date(seenAt.value).toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' }))
)
/** Abmelden fragt nach: Danach braucht es am Rechner einen neuen Code. */
const leaving = ref(false)
const signOut = useTemplateRef('signOut')
useRowFocus(useTemplateRef('agents'), () => createRow)
const cancel = useTemplateRef('cancel')
async function ask(open: boolean): Promise<void> {
  leaving.value = open
  await nextTick()
  const button = (open ? cancel : signOut).value
  button?.focus({ preventScroll: true })
  button?.scrollIntoView({ block: 'nearest' })
}
</script>

<template>
  <ScreenView>
    <template #header>
      <ScreenHeader :title="t.tabs.device" root />
    </template>
    <ScreenContent>
      <ProjectSwitch />
      <section>
        <h2>{{ t.connection }}</h2>
        <dl class="facts">
          <dt>{{ t.computer }}</dt>
          <dd>{{ computer }}</dd>
          <dt>{{ t.state }}</dt>
          <dd role="status">{{ [live ? t.isConnected : t.reconnecting, lastSeen].filter(Boolean).join(' · ') }}</dd>
        </dl>
      </section>
      <StartDefaults />
      <section v-if="device.inbox">
        <button ref="agents" type="button" class="row-button agents" @click="navigation.openAgents()">
          <span>{{ t.agents.title }}</span><ChevronRight :size="18" aria-hidden="true" />
        </button>
      </section>
      <section v-if="available || checked">
        <h2>{{ t.notifications }}</h2>
        <SwitchButton v-if="available" class="notify" :on="on" :label="t.whileOpen" @toggle="toggle" />
        <p v-else class="help">{{ t.trust }}</p>
        <p v-if="denied" class="help" role="alert">{{ t.notAllowed }}</p>
      </section>
      <section>
        <h2>{{ t.rights }}</h2>
        <ul class="rows">
          <li v-if="device.label"><span>{{ t.marker }}</span><b class="off">{{ device.label }}</b></li>
          <li v-for="(granted, right) in rights" :key="right">
            <span>{{ t.right[right] }}</span><b :class="{ off: !granted }">{{ granted ? t.allowed : t.off }}</b>
          </li>
        </ul>
      </section>
      <section>
        <h2>{{ t.app }}</h2>
        <ul class="rows">
          <li v-if="version"><span>{{ t.version }}</span><b class="off">{{ version }}</b></li>
        </ul>
        <p v-if="leaving" class="ask" role="status">{{ t.confirmSignOut }}</p>
        <div class="more">
          <button v-if="!installed && !leaving" type="button" class="button" @click="install">{{ t.install }}</button>
          <template v-if="leaving">
            <button ref="cancel" type="button" class="button" @click="ask(false)">{{ t.cancel }}</button>
            <button type="button" class="button primary" @click="leave">{{ t.signOut }}</button>
          </template>
          <button v-else ref="signOut" type="button" class="button" @click="ask(true)">{{ t.signOut }}</button>
        </div>
        <p v-if="needsHelp" class="help" role="status">{{ t.installHelp }}</p>
      </section>
    </ScreenContent>
  </ScreenView>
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

.off {
  overflow-wrap: anywhere;
  min-width: 0;
  text-align: right;
}

.more {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.more button {
  scroll-margin-block: 16px;
}

.row-button.agents {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  margin-top: 14px;
  font-size: var(--text-base);
  font-weight: 650;
}

.agents svg {
  color: var(--muted);
}

.ask {
  margin: 12px 0 0;
}

.notify {
  height: 44px;
  margin-left: -6px;
  font-size: var(--text-base);
}
</style>
