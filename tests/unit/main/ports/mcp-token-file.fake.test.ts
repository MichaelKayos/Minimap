import { memoryTokenFile } from '@tests/fakes/mcp-endpoint'
import { mcpTokenFileConformance } from '@tests/mcp-token-file/conformance'

mcpTokenFileConformance('memoryTokenFile', () => memoryTokenFile())
