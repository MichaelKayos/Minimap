import { platform } from '../adapters/platform'
import { nativeImage } from 'electron'
import icon from '../../../build/icon.png?asset'
import { serveRemote, type RemotePlace } from '../adapters/remote-control'
import type { RemoteChat, RemoteControl } from '../ports/remote-control'

/** `place`: eigener Ordner, eigene Adresse und eigener Port; nur der E2E-Bau gibt ihn an, die App nimmt die Vorgaben. Ohne `log` nur die Probe. */
export function remoteHost(
  chat: RemoteChat,
  log?: Parameters<RemoteControl>[1],
  place?: Partial<RemotePlace>,
  invites?: boolean
): ReturnType<RemoteControl> {
  const source = nativeImage.createFromPath(icon)
  const icons = (size: number) => source.resize({ width: size, height: size }).toPNG()
  return serveRemote(chat, icons, platform.id, place, log, invites)
}
