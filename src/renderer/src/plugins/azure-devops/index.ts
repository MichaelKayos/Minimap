/** Renderer-Teil von Azure DevOps (azure-devops/02): seine Seite, erst beim Öffnen geladen. */
import { azureDevOpsPlugin } from '../../../../shared/plugins/azure-devops'
import { defineRendererPlugin } from '../define'

export const azureDevOpsRenderer = defineRendererPlugin(azureDevOpsPlugin, {
  pages: { azureDevOps: { load: () => import('../../components/azure-devops/AzureDevOpsPage.vue') } }
})
