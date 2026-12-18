import { memoryJournal } from '@tests/fakes/event-journal'
import { eventJournalConformance } from '../../../event-journal/conformance'

eventJournalConformance('memoryJournal', () => memoryJournal())
