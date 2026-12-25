import { harnessDetailsPlugin } from '../../../../shared/plugins/harness-details'
import { defineRendererPlugin } from '../define'
import HarnessButton from '../../components/harness-details/HarnessButton.vue'
export const harnessDetailsRenderer = defineRendererPlugin(harnessDetailsPlugin, {
  pages: { harnessDetails: { load: () => import('../../components/harness-details/HarnessPage.vue') } },
  overviewButtons: [HarnessButton]
})
