<script setup lang="ts">
/**
 * Die Aktionen zum Zustand der Inbox in ihrer Kopfzeile (app-rahmen/88, Plan Entscheidungen 12 und 13): Pausieren
 * oder Fortsetzen, der Notstopp mit Rückfrage und ein Menü für das, was man selten braucht („Projekt einrichten“,
 * „Migration prüfen“). Wie früher der Reiter Einstellungen erst, wenn die Inbox und ihre Zustellungen geladen sind.
 */
import { useTemplateRef } from 'vue'
import { useInboxPause } from '../../composables/use-inbox-pause'
import { useInboxPopover } from '../../composables/use-inbox-popover'
import { useMessages } from '../../composables/use-i18n'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import AppIcon from '../ui/AppIcon.vue'
import InboxMigration from './InboxMigration.vue'
import InboxProjectSetup from './InboxProjectSetup.vue'

defineProps<{ ready: boolean }>()
const t = useMessages()
const delivery = useInboxDelivery()
const { blocked, failed, paused, toggle, stop } = useInboxPause()
const { id, triggerStyle, panelStyle, close, escape, move, opened } = useInboxPopover('bottom span-left')
const setup = useTemplateRef('setup')
const migration = useTemplateRef('migration')

/** Das Menü schließt zuerst, damit der Fokus nach dem Dialog auf seinen Knopf zurückkehrt. */
function choose(open: (() => unknown) | undefined) {
  close()
  void open?.()
}
</script>

<template>
  <div class="inbox-header-actions control-row" @keydown.esc="escape">
    <button class="button" type="button" data-inbox-pause :disabled="!ready || blocked" @click="toggle">
      {{ paused ? t.inbox.view.resume : t.inbox.view.pause }}
    </button>
    <button class="button" type="button" data-inbox-stop :disabled="!ready || blocked" @click="stop">
      {{ t.inbox.view.emergency }}
    </button>
    <button
      ref="trigger"
      class="icon-button"
      type="button"
      data-inbox-more
      :aria-label="t.inbox.menu"
      :disabled="!ready || !delivery.loaded"
      :popovertarget="id"
      :style="triggerStyle"
    >
      <AppIcon name="more" />
    </button>
    <div
      :id="id"
      ref="panel"
      class="inbox-header-menu inbox-action-menu"
      :style="panelStyle"
      popover="auto"
      @toggle="opened"
      @keydown.down="move"
      @keydown.up="move"
    >
      <button class="button quiet" type="button" data-inbox-setup @click="choose(setup?.open)">
        {{ t.inboxAccess.setup.open }}
      </button>
      <button class="button quiet" type="button" data-inbox-migration @click="choose(migration?.open)">
        {{ t.inbox.view.migrate }}
      </button>
    </div>
    <span v-if="failed" class="inbox-header-failed" role="alert">{{ t.inbox.delivery.commandFailed }}</span>
    <InboxProjectSetup ref="setup" />
    <InboxMigration ref="migration" />
  </div>
</template>

<style scoped>
.inbox-header-menu {
  min-width: 150px;
  border: 1px solid var(--line);
}
.inbox-header-failed {
  color: var(--red);
  font-size: var(--text-m);
}
</style>
