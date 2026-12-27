/**
 * Die Pfadregeln (`join`, `dirname`, `resolve`) zu einer `PathPlatform`. So
 * folgen die Git-Leiste und ihre Aktionen den Regeln, die der Aufrufer nennt,
 * statt denen des Rechners, auf dem sie laufen; Tests mit `/repo` gehen dann
 * auch unter Windows.
 */
import path from 'node:path'
import type { PathPlatform } from '../../shared/path-containment'

export const pathRulesFor = (platform: PathPlatform): path.PlatformPath =>
  platform === 'win32' ? path.win32 : path.posix
