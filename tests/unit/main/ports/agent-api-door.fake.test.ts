import { agentDoorConformance } from '@tests/agent-door/conformance'
import { memoryAgentDoor } from '@tests/fakes/agent-door'

agentDoorConformance('memoryAgentDoor', () => memoryAgentDoor())
