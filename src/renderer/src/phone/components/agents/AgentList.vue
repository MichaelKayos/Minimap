<script setup lang="ts">
/** Die Agenten der offenen Projekte. Anlegen darf nur ein Gerät mit beiden Rechten. */
import { computed } from 'vue'
import AppIcon from '../../../components/ui/AppIcon.vue'
import { agentKey } from '../../composables/use-agents'
import { useConnection } from '../../composables/use-connection'
import { usePhone } from '../../composables/use-phone'
import { useProjectFilter } from '../../composables/use-project-filter'
import { useRemoteText } from '../../composables/use-remote-text'
import { createRow } from '../../composables/use-view-focus'
import ScreenContent from '../frame/ScreenContent.vue'
import ScreenHeader from '../frame/ScreenHeader.vue'
import ScreenView from '../frame/ScreenView.vue'
import NoProject from '../ui/NoProject.vue'
import LoadingState from '../ui/LoadingState.vue'
import AgentRow from './AgentRow.vue'

const t = useRemoteText()
const { online, device } = useConnection()
const { navigation, agents } = usePhone()
const { projects, failed, refresh } = agents
const { project: chosen } = useProjectFilter(() => (projects.value ?? []).map(({ name }) => name))
/** Nur die des gewählten Projekts. */
const shown = computed(() => (projects.value ?? []).filter(({ name }) => !chosen.value || name === chosen.value))
const allowed = computed(() => device.value.control && device.value.start)
</script>

<template>
  <ScreenView>
    <template #header>
      <ScreenHeader :title="t.agents.title" @back="navigation.go({ tab: 'device' }, createRow)" />
    </template>
    <ScreenContent>
      <LoadingState v-if="!projects" :failed="failed" @retry="refresh" />
      <NoProject v-else-if="!projects.length" />
      <section v-for="{ id: project, name, team } in shown" :key="project">
        <div class="head">
          <h2>{{ name }}</h2>
          <button
            v-if="allowed && team"
            type="button"
            class="icon-button"
            :aria-label="`${t.agents.create}: ${name}`"
            :disabled="!online"
            @click="navigation.openAgent({ project })"
          >
            <AppIcon name="plus" />
          </button>
        </div>
        <p v-if="!team" class="quiet" role="status">{{ t.agents.unread }}</p>
        <template v-else>
          <p v-if="!team.agents.length && !team.broken.length" class="quiet">{{ t.agents.empty }}</p>
          <ul class="rows">
            <li v-for="agent in team.agents" :key="agent.id">
              <AgentRow
                :agent="agent"
                :row="agentKey({ project, id: agent.id })"
                @open="navigation.openAgent({ project, id: agent.id })"
              />
            </li>
            <li v-for="file in team.broken" :key="file" class="broken">
              <span>{{ file }}</span><span class="bad">{{ t.agents.broken }}</span>
            </li>
          </ul>
        </template>
      </section>
    </ScreenContent>
  </ScreenView>
</template>

<style scoped>
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
  margin-top: 12px;
}

h2 {
  margin: 0;
  overflow-wrap: anywhere;
}

.head .icon-button {
  flex: none;
  margin-right: -10px;
}

.broken {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  justify-content: space-between;
  padding: 11px 0;
  overflow-wrap: anywhere;
}
</style>
