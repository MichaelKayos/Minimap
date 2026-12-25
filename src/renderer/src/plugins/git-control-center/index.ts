import { gitControlCenterPlugin } from '../../../../shared/plugins/git-control-center'
import { defineRendererPlugin } from '../define'

export const gitControlCenterRenderer = defineRendererPlugin(gitControlCenterPlugin, {
  pages: { gitControlCenter: { load: () => import('../../components/git-review/GitControlCenter.vue') } }
})
