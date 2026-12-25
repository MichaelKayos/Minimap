/** Welche Antworten auf Rückfragen des Autopiloten nicht hinausgingen, und warum (cli-aufrufe/57); je Frage. */
import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { QuestionFailures } from '../../../shared/agent-inbox/question-failures'
import { followValue } from '../../../shared/contract/follow-value'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'

export const useInboxQuestionFailures = defineStore('inbox-question-failures', () => {
  const entries = shallowRef<QuestionFailures>({})
  const follow = followOnce(() => {
    entries.value = {}
    return [
      followValue(api.inbox.onQuestionFailuresChanged, api.inbox.questionFailures, (value) => {
        entries.value = value
      })
    ]
  })
  return { entries, follow }
})
