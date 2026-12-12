<!-- Das Minimap-Logo in kleinen Größen. Vorlage: docs/brand/minimap-logo-klein.svg -->
<template>
  <svg class="brand-logo" viewBox="0 0 512 512" aria-hidden="true">
    <rect class="logo-ground" width="512" height="512" rx="120" />
    <g fill="none" stroke-linecap="round" stroke-width="46">
      <path class="logo-line" d="M110 104h196" />
      <path d="M160 218h170" stroke="var(--blue)" />
      <path d="M160 294h214" stroke="var(--amber)" />
      <path class="logo-line" d="M110 408h236" />
    </g>
    <rect
      x="84"
      y="164"
      width="344"
      height="184"
      rx="44"
      fill="var(--accent)"
      fill-opacity="0.12"
      stroke="var(--accent)"
      stroke-width="24"
    />
  </svg>
</template>

<style scoped>
.logo-ground {
  fill: var(--logo-ground);
}

.logo-line {
  stroke: var(--logo-line);
}
</style>
