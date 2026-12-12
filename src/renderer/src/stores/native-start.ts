import { defineStore } from 'pinia'
import { api } from '../app/api'

export const useNativeStartStore = defineStore('native-start', () => ({
  connect: (method: 'connection' | 'signIn' | 'cancelSignIn') => api.native[method]('codex'),
  open: (folder: string) => api.native.open({ providerId: 'codex', folder }),
  rename: (sessionId: string, name: string) => api.native.rename({ sessionId, name }),
  start: (sessionId: string, commandId: string, prompt: string, model: string) =>
    api.native.start({
      sessionId,
      commandId,
      prompt,
      references: [],
      options: { model, profile: 'read-only', effort: null }
    })
}))
