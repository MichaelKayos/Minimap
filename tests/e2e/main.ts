// E2E-Einstieg: derselbe Zusammenbau wie in src/main/index.ts, mit Ersatz für
// die Plattform und ersetzbaren Dialogen und Shell. Das Profil muss vor
// app.whenReady() gesetzt sein.
import './profile'
import { claudeData } from '../../src/main/adapters/claude-data'
import { electronAppShell } from '../../src/main/adapters/electron/app-shell'
import { nodeGitFiles } from '../../src/main/adapters/node-files/git-files'
import { environmentFiles } from '../../src/main/adapters/node-files/text-files'
import { compose } from '../../src/main/app/compose'
import { logger } from '../../src/main/logger'
import { platform } from '../fakes/platform'
import { replaceableSystemHost } from '../fakes/system-host'

compose({ platform, claudeData: claudeData(platform, logger), files: environmentFiles, gitFiles: nodeGitFiles, ...replaceableSystemHost() }, electronAppShell)
