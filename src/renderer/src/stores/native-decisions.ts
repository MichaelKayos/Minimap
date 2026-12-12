import { defineStore } from 'pinia'
import { api } from '../app/api'
import type { NativeAnswer } from '../../../shared/sessions/native-provider'

export const useNativeDecisions = defineStore('native-decisions', () => {
  async function answer(input: NativeAnswer) {
    try {
      return 'value' in (await api.native.answer(input))
    } catch {
      return false
    }
  }
  return { answer }
})
