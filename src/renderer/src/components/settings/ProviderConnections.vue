<script setup lang="ts">
import { targets } from '../../../../shared/provider-settings'
import type { NativeConnection } from '../../../../shared/sessions/native-provider'
import { api } from '../../app/api'
import { computed, onBeforeUnmount, shallowRef, ref } from 'vue'
import { useProviderSettingsStore } from '../../stores/provider-settings'
import { useMessages } from '../../composables/use-i18n'
import ProviderCliStatus from './ProviderCliStatus.vue'
import ProviderExecutable from './ProviderExecutable.vue'
import { recovery, failureHint } from '../../sessions/provider-diagnostics'

const store = useProviderSettingsStore()
const t = useMessages()
const words = computed(() => t.value.providerSettings)
const native = computed(() => t.value.sessionDialogs.newSession.native)
const claude = shallowRef<NativeConnection>()
const checking = ref(false)
const claudeStatus = computed(() => {
  const result = claude.value
  if (checking.value) return words.value.waiting
  if (!result) return words.value.idle
  if (result.state === 'ready') return native.value.claude.ready
  return failureHint(t.value, targets.claudeChat.instanceId, result.reason) ?? words.value[recovery(result.reason)]
})
async function inspectClaude() {
  if (checking.value) return
  checking.value = true
  try {
    claude.value = await api.native.connection(targets.claudeChat.instanceId)
  } catch {
    claude.value = { state: 'unavailable', subscription: false, reason: 'unavailable' }
  } finally {
    checking.value = false
  }
}
const status = computed(() => {
  const state = store.connection
  if (store.login) return native.value.signingIn
  if (!state) return words.value.idle
  if (state.state === 'unavailable' && state.reason === 'busy') return native.value.busy
  const labels = { ...native.value, 'sign-in-required': native.value.login, 'signing-in': native.value.signingIn }
  return labels[state.state]
})
const advice = computed(() => {
  if (store.connection && store.connection.state !== 'ready') return recovery(store.connection.reason)
  if (store.capabilities && store.capabilities !== 'ready') return recovery(store.capabilities)
  return undefined
})
onBeforeUnmount(() => {
  if (store.login) void store.access('cancelSignIn')
})
</script>
<template>
  <ProviderCliStatus />
  <ProviderExecutable v-if="store.supportsDirect" />
  <details open>
    <summary>{{ words.chat }}</summary>
    <div class="stack">
      <span role="status"
        >{{ status }}<template v-if="store.version"> · {{ words.version }} {{ store.version }}</template></span
      >
      <small v-if="advice && !store.login">{{ words[advice] }}</small>
      <div class="row">
        <button v-if="store.login" class="button" type="button" @click="store.access('cancelSignIn')">
          {{ native.cancel }}
        </button>
        <template v-else>
          <button class="button" type="button" @click="store.access('connection')">{{ words.access }}</button>
          <button
            v-if="store.connection?.state === 'ready'"
            class="button quiet"
            type="button"
            @click="store.access('signOut')"
          >
            {{ words.signOut }}
          </button>
          <button
            v-if="store.connection?.state === 'sign-in-required'"
            class="button"
            type="button"
            @click="store.access('signIn')"
          >
            {{ native.signIn }}
          </button>
        </template>
      </div>
    </div>
  </details>
  <details class="claude-chat">
    <summary>{{ words.claudeChat }}</summary>
    <div class="stack">
      <span role="status">{{ claudeStatus }}</span>
      <div>
        <button class="button" type="button" :disabled="checking" @click="inspectClaude">{{ words.access }}</button>
      </div>
    </div>
  </details>
</template>
<style scoped src="./provider-connections.css"></style>
