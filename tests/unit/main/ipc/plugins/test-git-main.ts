import { onTestFinished } from 'vitest'
import { gitAssembly } from '@tests/git/real-git'

/** Derselbe Haupt-Teil wie beim App-Start, ohne Zugriff auf das System. */
export function testGitMain() {
  const assembly = gitAssembly()
  onTestFinished(assembly.dispose)
  return assembly.main
}
