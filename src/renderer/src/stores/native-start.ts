import { defineStore } from 'pinia'
import { api } from '../app/api'
import type { NativeDraft } from '../../../shared/contract/native'
import type { ChatWorktreeRequest } from '../../../shared/contract/new-session'
import { targets } from '../../../shared/provider-settings'

export const useNativeStartStore = defineStore('native-start', () => ({
  provision: (input: ChatWorktreeRequest) => api.newSession.provision(input),
  retrySetup: (path: string, requestId: number, chat: { providerId: string; branch: string }, approved?: string[]) =>
    api.git.prepareWorktree({ path, requestId, chat, ...(approved ? { approved } : {}) }),
  cancelSetup: (requestId: number, retry: boolean) =>
    retry ? api.git.cancelPreparation({ requestId }) : api.newSession.cancel({ requestId }),
  connect: (method: 'connection' | 'signIn' | 'cancelSignIn', provider: string) =>
    provider === targets.claudeChat.instanceId ? api.native.connection(provider) : api.native[method](provider),
  open: (folder: string, providerId: string) => api.native.open({ providerId, folder }),
  disconnect: (provider: string) => api.native.signOut(provider),
  rename: (sessionId: string, name: string) => api.native.rename({ sessionId, name }),
  start: (sessionId: string, commandId: string, prompt: string, options: NativeDraft['options']) =>
    api.native.start({
      sessionId,
      commandId,
      prompt,
      references: [],
      options
    })
}))
