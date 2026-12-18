import { ref } from "vue";
import { defineExtension } from "@minimap/extension-api";

const count = ref(0);

export default defineExtension({
  commands: { zaehlen: () => count.value++ },
  pages: { uebersicht: { setup: () => () => `Zähler: ${count.value}` } }
});
