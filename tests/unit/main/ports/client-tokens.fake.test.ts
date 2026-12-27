import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { clientTokenFileConformance } from '@tests/client-tokens/conformance'

clientTokenFileConformance('memoryClientTokenFile', () => memoryClientTokenFile())
