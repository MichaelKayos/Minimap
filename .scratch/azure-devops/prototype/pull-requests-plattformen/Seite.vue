<script setup lang="ts">
import PullRequestsPage from '@src/renderer/src/components/pull-requests/PullRequestsPage.vue'
</script>
<template>
  <main class="area"><PullRequestsPage /></main>
</template>
<style scoped>
.area {
  display: flex;
  flex-direction: column;
  height: 100vh;
}
</style>
