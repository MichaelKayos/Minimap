import { gitControlCenterWithContract } from '../../../../shared/plugins/git-control-center/contract'
import { defineMainPlugin } from '../define'

/** Die Seite braucht keine zusätzlichen Zugriffe auf Git. */
export const gitControlCenterMain = defineMainPlugin(gitControlCenterWithContract, { routes: () => ({}) })
