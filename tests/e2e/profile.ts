import { app } from 'electron'
import { join } from 'node:path'
import { fixtureRoot } from '../fakes/platform'

const profile = join(fixtureRoot, 'profile')
app.setPath('userData', profile)
app.setPath('sessionData', profile)
app.setPath('logs', join(profile, 'logs'))
