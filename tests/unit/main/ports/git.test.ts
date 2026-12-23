import { gitConformance } from '../../../git/conformance'
import { realGit } from '../../../git/real-git'

gitConformance('createGit (Erweiterung Git)', (scene) => realGit(scene))
