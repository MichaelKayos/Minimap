import { app } from 'electron'
import { isAbsolute, join } from 'node:path'

const root = process.env['MINIMAP_E2E_ROOT']
if (!root || !isAbsolute(root)) throw new Error('Minimap-E2E benötigt ein temporäres Testprofil.')

const profile = join(root, 'profile')
app.setPath('userData', profile)
app.setPath('sessionData', profile)
app.setPath('logs', join(profile, 'logs'))
