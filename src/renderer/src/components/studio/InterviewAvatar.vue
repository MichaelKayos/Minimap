<script setup lang="ts">
import type { InterviewActor } from '../../../../shared/contract/interviews'
defineProps<{ actor: InterviewActor }>()
const hair = {
  alex: 'M3 18Q0 3 16 2Q31 3 29 20L24 15L21 8Q16 15 3 18',
  robin: 'M4 16Q2 7 8 7Q8 1 14 4Q19 0 22 5Q29 4 28 16L21 11L16 13L9 10Z',
  sam: 'M3 22Q0 2 16 2Q30 1 30 25L24 21L19 9L9 15L7 24Z'
}
</script>
<template>
  <svg viewBox="0 0 32 32" width="27" height="27" aria-hidden="true">
    <circle cx="16" cy="16" r="15" fill="var(--line-strong)" />
    <path d="M5 30Q16 17 27 30" fill="var(--muted)" />
    <ellipse cx="16" cy="16" rx="10" ry="11" fill="var(--text)" />
    <path :d="hair[actor]" fill="var(--inset)" />
    <path
      d="M12 16v2 M20 16v2 M14 22q2 1 4 0"
      fill="none"
      stroke="var(--inset)"
      stroke-width="1.5"
      stroke-linecap="round"
    />
  </svg>
</template>
