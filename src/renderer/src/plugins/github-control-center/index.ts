import { githubControlCenterPlugin } from '../../../../shared/plugins/github-control-center'
import { defineRendererPlugin } from '../define'
export const githubControlCenterRenderer = defineRendererPlugin(githubControlCenterPlugin, {
  pages: { githubControlCenter: { load: () => import('../../components/github-center/GitHubControlCenter.vue') } }
})
