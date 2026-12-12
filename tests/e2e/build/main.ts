// E2E-Einstieg: die echten Bausteine aus `hostParts()` wie in src/main/index.ts,
// ersetzt sind nur die Plattform (tests/fakes/platform.ts) und, für den Treiber
// ersetzbar, Dialoge und Shell. Das Profil muss vor app.whenReady() gesetzt sein.
import './profile'
import { compose } from '../../../src/main/app/compose'
import { hostParts, hostShell } from '../../../src/main/app/host-parts'
import { fakeAutopilotQuestionRuns } from '../../fakes/autopilot-questions'
import { fixtureRoot, platform } from '../../fakes/platform'
import { replaceableSystemHost } from '../../fakes/system-host'

const parts = hostParts(platform)
compose(
  {
    ...parts,
    autopilotQuestions: fakeAutopilotQuestionRuns(fixtureRoot),
    logged: (log) => ({ ...parts.logged(log), ...replaceableSystemHost(log) })
  },
  hostShell
)
