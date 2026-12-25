/**
 * Azure DevOps im Hauptprozess: die Verbindung eines Ordners (azure-devops/02) sein Backlog
 * (azure-devops/03) und seine Pull Requests (azure-devops/06, 10, 11).
 */
export { createAzureBacklog, type FetchWindow } from './backlog'
export { createBacklogWatch, type BacklogWatch } from './backlog-watch'
export type { BacklogFiles } from './backlog-folder'
export { createConfirmations } from './confirmations'
export { createFetchLog } from './fetch-log'
export { createFolderRecords, type ExtensionData } from './folder-records'
export { createKeptAnswers } from './kept-answers'
export { createOverwriteQuestions } from './overwrite-questions'
export { createAzureConnections, type AzureConnectionsParts } from './service'
export { createAzurePullRequests } from './pull-requests'
export { createTeamRecords } from './teams'
