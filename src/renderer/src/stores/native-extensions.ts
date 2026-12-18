import { defineStore } from 'pinia'
import { api } from '../app/api'
import type { ExtensionRequest } from '../../../shared/sessions/native-extensions'

export const useNativeExtensions = defineStore('native-extensions', () => ({
  execute: (request: ExtensionRequest) => api.extensions.execute(request)
}))
