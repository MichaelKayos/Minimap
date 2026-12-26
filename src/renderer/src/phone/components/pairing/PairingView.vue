<script setup lang="ts">
/**
 * Koppeln mit dem Einmalcode vom Rechner. Mit dem QR-Code geht es von selbst, auf dem iPhone nach der Wahl, ob in Safari
 * oder in diesem Browser (`invitation.ts`).
 */
import { ref, watch } from 'vue'
import { useConnection } from '../../composables/use-connection'
import { useRemoteText } from '../../composables/use-remote-text'
import { safariAddress } from '../../pairing/invitation'

const PRODUCT = 'Minimap'
const DIGITS = 6
const t = useRemoteText()
const { pair, pairing, problem, offered } = useConnection()
const { host } = location
const code = ref('')

/** Wer den Code am Rechner abliest, tippt vielleicht die Lücke mit. */
function submit(): void {
  const entered = code.value.replace(/\D/g, '')
  if (entered.length !== DIGITS) return
  code.value = ''
  void pair(entered)
}
// Die letzte Ziffer genügt, wie bei jedem Einmalcode.
watch(code, submit)
function connectHere(): void {
  history.replaceState(null, '', '/')
  void pair(offered.value)
}
</script>

<template>
  <main>
    <h1>{{ PRODUCT }} · {{ t.title }}</h1>
    <div v-if="offered" class="ways">
      <a class="button primary" :href="safariAddress(host, offered)">{{ t.openInSafari }}</a>
      <button type="button" class="button" :disabled="pairing" @click="connectHere">{{ t.connectHere }}</button>
    </div>
    <form v-else @submit.prevent="submit">
      <label for="code">{{ t.code }}</label>
      <input
        id="code"
        v-model="code"
        type="text"
        inputmode="numeric"
        maxlength="7"
        autocomplete="one-time-code"
        required
        :disabled="pairing"
      />
      <button class="button primary" :disabled="pairing">{{ pairing ? t.busy : t.connect }}</button>
    </form>
    <p v-if="problem" role="alert">{{ t[problem] }}</p>
  </main>
</template>

<style scoped>
main {
  box-sizing: border-box;
  width: min(100%, 420px);
  margin: auto;
  padding: 16px;
}

h1 {
  margin: 0 0 24px;
  font-size: var(--text-page);
  font-weight: 700;
  line-height: 1.25;
}

:is(form, .ways) {
  display: grid;
  gap: 10px;
}

.ways a {
  text-decoration: none;
}

input {
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.2em;
}

p {
  margin: 10px 0 0;
  color: var(--red);
}
</style>
