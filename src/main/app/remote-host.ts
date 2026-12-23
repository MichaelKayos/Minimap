import { platform } from '../adapters/platform'
import { nativeImage } from 'electron'
import icon from '../../../build/icon.png?asset'
import { serveRemote } from '../adapters/remote-control'
import type { RemoteControl } from '../ports/remote-control'

export const remoteHost: RemoteControl = (chat) => {
  const source = nativeImage.createFromPath(icon)
  return serveRemote(chat, (size) => source.resize({ width: size, height: size }).toPNG(), platform.id)
}
