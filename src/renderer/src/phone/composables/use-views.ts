/**
 * Das Ansichtsregister der Handyseite (remote-control/76): welche Ansicht zu einem Weg gehört. Eine Ansicht hat keine
 * Angaben, sie holt sich alles mit `usePhone`. Eine neue kommt hier dazu; Rahmen und `PhoneApp.vue` bleiben, wie sie sind.
 */
import { computed, type Component } from 'vue'
import AgentList from '../components/agents/AgentList.vue'
import OpenAgent from '../components/agents/OpenAgent.vue'
import InboxList from '../components/inbox/InboxList.vue'
import OpenInbox from '../components/inbox/OpenInbox.vue'
import OpenPull from '../components/pulls/OpenPull.vue'
import PullList from '../components/pulls/PullList.vue'
import OpenMap from '../components/sessions/OpenMap.vue'
import OpenSession from '../components/sessions/OpenSession.vue'
import SessionList from '../components/sessions/SessionList.vue'
import SettingsView from '../components/settings/SettingsView.vue'
import OpenForm from '../components/start/OpenForm.vue'
import type { Tab } from '../route'
import { agentKey } from './use-agents'
import type { usePhone } from './use-phone'

const lists: Record<Tab, Component> = { chats: SessionList, inbox: InboxList, pulls: PullList, device: SettingsView }

type Place = Pick<ReturnType<typeof usePhone>, 'navigation' | 'opened'>

/** Von oben nach unten: Es gilt die erste, die etwas zu zeigen hat. `key`: Wechselt er, beginnt die Ansicht neu. */
const details: { view: Component; key: (place: Place) => string | undefined }[] = [
  { view: OpenForm, key: ({ opened }) => opened.form.value },
  {
    view: OpenMap,
    key: ({ navigation, opened }) => (navigation.route.value.map ? opened.session.value?.id : undefined)
  },
  { view: OpenSession, key: ({ opened }) => opened.session.value?.id },
  { view: OpenPull, key: ({ opened }) => opened.pull.value?.id },
  { view: OpenInbox, key: ({ opened }) => opened.inbox.value?.id },
  {
    view: OpenAgent,
    key: ({ navigation }) => {
      const { agent } = navigation.route.value
      return agent && agentKey(agent)
    }
  },
  { view: AgentList, key: ({ navigation }) => (navigation.route.value.agents ? 'agents' : undefined) }
]

export function useViews(place: Place) {
  return {
    /** Die Liste des gewählten Reiters. */
    list: computed(() => lists[place.navigation.route.value.tab]),
    /** Was darüber offen ist. */
    detail: computed(() => {
      for (const { view, key } of details) {
        const own = key(place)
        if (own !== undefined) return { view, key: own }
      }
      return undefined
    })
  }
}
