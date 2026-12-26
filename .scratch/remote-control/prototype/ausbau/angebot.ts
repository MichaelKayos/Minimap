/** Was der Rechner zum Start anbietet (erfunden), und die Auswahl dazu über die echte Regel der Handyseite. */
import { computed, ref } from 'vue'
import { chosen, type StartChoice } from '@src/renderer/src/phone/start/start-choice'
import type { RemoteOffer } from '@src/shared/remote'
import { useRemote } from './steuerung'

const efforts = ['low', 'medium', 'high']
export const offer: RemoteOffer = {
  worktree: true,
  providers: [
    {
      id: 'claude',
      state: 'ready',
      models: [
        { id: 'opus', efforts, defaultEffort: 'high' },
        { id: 'sonnet', efforts, defaultEffort: 'medium' },
        { id: 'haiku', efforts: [], defaultEffort: null }
      ],
      profiles: ['read-only', 'ask-first']
    },
    { id: 'codex', state: 'signed-out', models: [], profiles: [] },
    {
      id: 'ollama',
      state: 'ready',
      models: [{ id: 'qwen3-coder:30b', efforts: ['high'], defaultEffort: null }],
      profiles: ['read-only', 'approval']
    }
  ]
}

/** Die Auswahl eines Composers; `fixed`: das Projekt steht durch Session oder Pull Request fest. */
export function useAuswahl(fixed?: string) {
  const { openProjects } = useRemote()
  const project = ref(fixed ?? openProjects.value[0] ?? '')
  const wanted = ref<Partial<StartChoice>>({})
  const choice = computed(() => chosen(offer, wanted.value))
  const projects = computed(() =>
    [...new Set([...(fixed ? [fixed] : []), ...openProjects.value])].map((name) => ({ id: name, name }))
  )
  function pick(part: Partial<StartChoice>): void {
    wanted.value = { ...wanted.value, ...choice.value, ...part }
  }
  return { offer, project, projects, choice, pick }
}
