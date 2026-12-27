<script setup lang="ts">
/**
 * Inbox › Ausführung auf der Seite Einstellungen (app-rahmen/87, Plan Entscheidungen 4 und 6; Entwurf
 * `AbschnittInbox.vue`): die Grenzen als Zahlenfelder (`settings/inbox-limits.ts`). Ein gültiger Wert gilt beim
 * Verlassen des Feldes; eine geleerte freie Grenze heißt „Ohne Grenze“ und verliert ihren Schlüssel; ein ungültiger
 * Wert nennt den Bereich und schreibt nicht. Pausieren und Notstopp stehen in der Inbox selbst (Entscheidung 12).
 * Bis die Zustellungen geladen sind, sind die Felder gesperrt und der Abschnitt sagt „Nicht geladen“: Sonst schriebe
 * der Anfangszustand alle Grenzen zurück. Jede Änderung baut auf dem zuletzt geschriebenen Stand auf, nicht auf dem
 * gemeldeten, der dem Schreiben nachläuft; scheitert sie, gilt wieder der gemeldete Stand.
 */
import { computed, ref, shallowRef, watch } from 'vue'
import type { DeliverySettings } from '../../../../shared/agent-inbox/delivery'
import { useMessages } from '../../composables/use-i18n'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import { INBOX_LIMITS, limitSetting, shownLimit, withLimit, type InboxLimitKey } from '../../settings/inbox-limits'
import SettingsNumber from './SettingsNumber.vue'

const t = useMessages()
const delivery = useInboxDelivery()
/** Der zuletzt geschriebene Stand, bis der Hauptprozess einen neuen meldet und kein Schreiben mehr läuft. */
const written = shallowRef<DeliverySettings>()
const settings = computed(() => written.value ?? delivery.snapshot.settings)
const failed = ref(false)
let running = 0
watch(
  () => delivery.snapshot.settings,
  () => running === 0 && (written.value = undefined)
)

async function setLimit(key: InboxLimitKey, value: number | undefined): Promise<void> {
  const next = withLimit(settings.value, key, value)
  written.value = next
  running += 1
  try {
    failed.value = 'reason' in (await delivery.configure(next))
  } finally {
    running -= 1
  }
  if (failed.value) written.value = undefined
}
</script>

<template>
  <p v-if="!delivery.loaded" class="settings-section-state" role="status">{{ t.settingsPage.notLoaded }}</p>
  <h2 data-setting="limits">{{ t.inbox.delivery.settings.limits }}</h2>
  <SettingsNumber
    v-for="limit in INBOX_LIMITS"
    :key="limit.key"
    :label="t.inbox.delivery.settings.fields[limit.key]"
    :setting="limitSetting(limit.key)"
    :model-value="shownLimit(settings, limit.key)"
    :min="limit.min"
    :max="limit.max"
    :optional="'optional' in limit"
    :disabled="!delivery.loaded"
    @update:model-value="setLimit(limit.key, $event)"
    @clear="setLimit(limit.key, undefined)"
  />
  <p v-if="failed" class="state error" role="alert">{{ t.inbox.delivery.commandFailed }}</p>
</template>
