<script setup lang="ts">
/**
 * Ein Zustand aus mehreren Wörtern, getrennt mit „·“: Jeder Teil bricht nur als Ganzes um, damit in schmalen Spalten
 * kein Zustandswort zerschnitten wird. In der Liste der Erweiterungen (`ExtensionRow.vue`) und der Server der Gruppe
 * „MCP-Server“ (`McpServerRow.vue`, mcp-server/07).
 */
defineProps<{ parts: readonly string[] }>()
</script>

<template>
  <span
    ><template v-for="(part, index) in parts" :key="index"
      >{{ index ? ' ' : '' }}<span class="part">{{ part }}{{ index < parts.length - 1 ? ' ·' : '' }}</span></template
    ></span
  >
</template>

<style scoped>
.part {
  display: inline-block;
}
</style>
