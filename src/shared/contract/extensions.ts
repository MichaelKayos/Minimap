import { extensionRequest, extensionResponse } from '../sessions/native-extensions'
import { request } from './define'

export const extensions = {
  execute: request('extensions.execute', { in: extensionRequest, out: extensionResponse })
}
