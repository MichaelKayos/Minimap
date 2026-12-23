import { fakeGit } from '@tests/fakes/git'
import { gitConformance } from '../../../git/conformance'

gitConformance('fakeGit', (scene) => fakeGit(scene))
