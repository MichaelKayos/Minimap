import { defineStore } from 'pinia'
import { reactive } from 'vue'

export const useNativeReviews = defineStore('native-reviews', () => {
  const checked = reactive(new Map<string, string>())
  return { checked }
})
