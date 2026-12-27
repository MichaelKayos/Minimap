<script setup lang="ts">
import { computed } from 'vue'
import { useAccountsStore } from '../../stores/accounts'
import { useSessionFilters } from '../../stores/session-filters'
import { useSessionsStore } from '../../stores/sessions'
import { useMessages } from '../../composables/use-i18n'
import { accountWord, presentAccounts } from '../../sessions/session-filter-menu'
import { providerGroupOf, providerName } from '../../sessions/session-identity'
import GroupingSelect from './GroupingSelect.vue'

const props = defineProps<{ grouping?: boolean; terminalProviders?: readonly string[] }>()
const filters = useSessionFilters()
const sessions = useSessionsStore()
const registered = useAccountsStore()
const t = useMessages()
const words = computed(() => t.value.sessionFilters)
const labels = computed(() => t.value.providerSettings)
const providers = computed(
  () => new Set([...(sessions.sessions ?? []).map(providerGroupOf), ...(props.terminalProviders ?? [])])
)
/**
 * Die Liste Beendet, das Archiv und die Session-Auswahl filtern nur nach Anbieter, Art und
 * Konto (app-rahmen/74); den Status wählt man im Baum und an den Zählern, hier gibt es kein Feld dafür.
 */
const filtered = computed(() => {
  const { provider, kind, account } = filters.selection
  return !!(provider || kind || account)
})
/** „Unbekannt“ steht als fester Eintrag davor. */
const accounts = computed(() =>
  presentAccounts(sessions.sessions ?? [], registered.names).filter((value) => value !== -1)
)
</script>
<template>
  <details class="session-filters">
    <summary>{{ filtered ? words.filtered : words.filters }}</summary>
    <div class="session-filter-options">
      <label
        >{{ words.provider
        }}<select v-model="filters.selection.provider">
          <option value="">{{ words.all }}</option>
          <option v-for="id in providers" :key="id" :value="id">{{ providerName(id, labels) }}</option>
        </select></label
      >
      <label
        >{{ words.kind
        }}<select v-model="filters.selection.kind">
          <option value="">{{ words.all }}</option>
          <option value="terminal">{{ labels.terminal }}</option>
          <option value="native">{{ labels.native }}</option>
        </select></label
      >
      <label v-if="accounts.length || filters.selection.account"
        >{{ words.account
        }}<select v-model="filters.selection.account">
          <option :value="0">{{ words.all }}</option>
          <option :value="-1">{{ labels.unknown }}</option>
          <option v-for="value in accounts" :key="value" :value="value">
            {{ accountWord(value, t, registered.names) }}
          </option>
        </select></label
      >
      <GroupingSelect v-if="grouping" />
      <button v-if="filtered" type="button" class="button quiet" @click="filters.clear()">
        {{ words.clear }}
      </button>
    </div>
  </details>
</template>
<style scoped>
.session-filters {
  margin: 4px var(--overview-padding, 10px) 8px;
  font-size: var(--text-s);
  color: var(--muted);
}
summary {
  cursor: pointer;
  width: fit-content;
}
.session-filter-options {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: end;
  padding-block: 6px;
}
:deep(label) {
  display: grid;
  gap: 3px;
  min-width: 0;
}
:deep(select) {
  max-width: 100%;
  min-height: 26px;
}
</style>
