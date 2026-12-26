<script setup lang="ts">
/**
 * Der Aufbau jeder Ansicht (remote-control/75): oben der Kopf, unten der Fuß, dazwischen der Inhalt. Der Inhalt bekommt,
 * was übrig bleibt; was darin rollt, ist ein `ScreenContent`. Schwebendes richtet sich an ihm aus.
 */
defineSlots<{ header?(): unknown; default(): unknown; footer?(): unknown }>()
</script>

<template>
  <section class="screen">
    <slot name="header" />
    <div class="content"><slot /></div>
    <div class="footer"><slot name="footer" /></div>
  </section>
</template>

<style scoped>
.screen,
.content,
.footer {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.screen,
.content {
  flex: 1;
}

.content {
  position: relative;
}

/* Reicht die Höhe nicht (quer, neben der Tastatur), gibt auch der Fuß nach. */
.footer {
  flex: 0 1 auto;
}
</style>
