import type { AbsolutePath } from '../../shared/brands'
import type { Inventory, InventoryProvider } from '../../shared/sessions/native-inventory'

// Keine Anmeldung und kein Start eines Anbieters bei der lokalen Bestandsaufnahme.
export type InventoryReader = (provider: InventoryProvider, cwd: AbsolutePath) => Promise<Inventory>
