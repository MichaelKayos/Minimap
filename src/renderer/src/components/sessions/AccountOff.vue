<script setup lang="ts">
/** Warum das Konto hier nicht gilt, etwa „Konto in diesem Projekt aus“, an Kachel, Fußzeile und Chat (mehrere-konten/19, D20). */
import { computed } from 'vue'
import { accountStopOf } from '../../../../shared/accounts/instance'
import { useMessages } from '../../composables/use-i18n'
import { accountOf, type AccountOwner } from '../../sessions/session-identity'
import { useProviderSettingsStore } from '../../stores/provider-settings'

const props = defineProps<{ session: AccountOwner }>()
const settings = useProviderSettingsStore()
const word = useMessages()
const off = computed(() => accountStopOf(settings.current, accountOf(props.session)))
</script>

<template>
  <span v-if="off" class="account-off">{{ word.failures.refusals[off] }}</span>
</template>

<style scoped>
/* Das Wort kürzt nie: Es sagt, warum die Session nicht weitergeht. */
.account-off {
  flex: none;
  color: var(--muted);
}
</style>
