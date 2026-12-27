import { computed } from 'vue'
import { productModel as de } from '../../../shared/i18n/de/product-model'
import { productModel as en } from '../../../shared/i18n/en/product-model'
import { currentLanguage } from './use-i18n'

export function useProductMessages() {
  return computed(() => ({ de, en })[currentLanguage()])
}
