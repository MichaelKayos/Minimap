<script setup lang="ts">
import { computed } from 'vue'
import { inboxTabs, type InboxPreferences } from '../../../../shared/agent-inbox/view-memory'
import { useMessages } from '../../composables/use-i18n'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import AppIcon from '../ui/AppIcon.vue'
import InboxHeaderActions from './InboxHeaderActions.vue'
defineProps<{ ready: boolean; current: InboxPreferences['tab']; action: string | undefined }>()
defineEmits<{ tab: [tab: InboxPreferences['tab']]; create: []; settings: [] }>()
const t = useMessages()
const delivery = useInboxDelivery()
/** Stopps, die der Notstopp nicht bestätigen konnte, stehen unter der Kopfzeile, solange es sie gibt. */
const uncertain = computed(() => delivery.snapshot.deliveries.filter((d) => d.status === 'uncertain'))
</script>
<template>
  <header class="top raster-top">
    <div class="heading control-row">
      <div class="identity">
        <h1 class="page-title" tabindex="-1">{{ t.inbox.title }}</h1>
        <span v-if="delivery.snapshot.settings.paused" class="status" data-inbox-state>{{ t.inbox.view.paused }}</span>
      </div>
      <div class="control-row">
        <button v-if="action" class="button" type="button" data-inbox-create @click="$emit('create')">
          <AppIcon name="plus" />{{ action }}
        </button>
        <InboxHeaderActions :ready="ready" />
      </div>
    </div>
    <p v-for="row in uncertain" :key="row.id" class="uncertain" role="status">
      {{ t.inbox.delivery.settings.uncertain }} · {{ row.recipient }} · {{ t.inbox.delivery.status.uncertain }}
    </p>
    <nav :aria-label="t.inbox.title">
      <button
        v-for="name in inboxTabs"
        :key="name"
        class="inbox-tab"
        :data-inbox-tab="name"
        :disabled="!ready"
        :aria-current="current === name ? 'page' : undefined"
        @click="$emit('tab', name)"
      >
        {{ t.inbox.view.tabs[name] }}
      </button>
      <!-- Die Einstellungen stehen auf der Seite Einstellungen, Gruppe Inbox (app-rahmen/87). -->
      <button class="inbox-tab" data-inbox-tab="settings" :disabled="!ready" @click="$emit('settings')">
        {{ t.inbox.view.tabs.settings }}
      </button>
    </nav>
  </header>
</template>
<style scoped>
.top {
  --overview-padding: var(--page-inline);
  display: block;
  flex: none;
  padding-bottom: 0;
  border-bottom: 1px solid var(--line);
}
.heading {
  justify-content: space-between;
}
.identity {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.status {
  color: var(--muted);
  font-size: var(--text-m);
  font-weight: 600;
}
.uncertain {
  margin: 0 0 8px;
  font-size: var(--text-m);
}
nav {
  display: flex;
  gap: 20px;
  overflow-x: auto;
}
.inbox-tab {
  font: inherit;
  background: none;
  border: 0;
  border-bottom: 2px solid transparent;
  color: var(--muted);
  padding: 10px 0;
  cursor: pointer;
  outline-offset: -2px;
}
.inbox-tab[aria-current],
.inbox-tab:hover:enabled {
  color: var(--text);
}
.inbox-tab[aria-current] {
  border-bottom-color: var(--accent);
}
@container inbox (max-width:560px) {
  .top {
    --overview-padding: 14px;
  }
  nav {
    gap: 10px;
    font-size: var(--text-s);
  }
  .page-title {
    font-size: var(--text-l);
  }
}
</style>
