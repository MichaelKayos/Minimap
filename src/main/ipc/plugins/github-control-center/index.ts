import { githubControlCenterWithContract } from '../../../../shared/plugins/github-control-center/contract'
import { defineMainPlugin } from '../define'
/** Alle GitHub-Aufträge gehen über die bestehenden PR-Routen an GitHubClient. */
export const githubControlCenterMain = defineMainPlugin(githubControlCenterWithContract, { routes: () => ({}) })
