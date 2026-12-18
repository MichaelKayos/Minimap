<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useChangeReview, type ReviewContext } from '../../composables/use-change-review'

const props = defineProps<ReviewContext>()
const emit = defineEmits<{ replace: [text: string] }>()
const t = useMessages()
const labels = computed(() => t.value.files.comparison.review)
const { busy, problem, message, checked, undo, approve, revert, comment } = useChangeReview(props, (text) =>
  emit('replace', text)
)
const commenting = ref(false)
const body = ref('')
async function send() {
  await comment(body.value.trim())
  if (message.value === 'commented') {
    commenting.value = false
    body.value = ''
  }
}
</script>
<template>
  <div class="review-tools">
    <template v-if="change">
      <button type="button" class="button review-one" :disabled="busy || checked" @click="approve(false)">
        {{ checked ? labels.checked : labels.one }}
      </button>
      <button type="button" class="button review-all" :disabled="busy" @click="approve(true)">{{ labels.all }}</button>
      <button
        type="button"
        class="button review-comment"
        :disabled="busy"
        :aria-expanded="commenting"
        @click="commenting = !commenting"
      >
        {{ labels.comment }}
      </button>
      <button type="button" class="button revert-one" :disabled="busy" @click="revert(false)">
        {{ labels.revert }}
      </button>
    </template>
    <button v-if="undo" type="button" class="button undo-revert" :disabled="busy" @click="revert(true)">
      {{ labels.undo }}
    </button>
  </div>
  <form v-if="commenting && change" class="comment-form" @submit.prevent="send">
    <textarea class="comment-text" required maxlength="32000" :aria-label="labels.comment" v-model="body"></textarea>
    <button class="button primary" type="submit" :disabled="busy || !body.trim()">{{ labels.send }}</button>
  </form>
  <p v-if="problem" role="alert" class="review-problem">{{ labels[problem] }}</p>
  <p v-else-if="message" role="status">{{ labels[message] }}</p>
</template>
<style scoped>
.review-tools,
.comment-form {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-block: 10px;
}
.review-tools button {
  white-space: normal;
}
.revert-one {
  margin-inline-start: auto;
}
.comment-text {
  min-width: 0;
  flex: 1 1 300px;
  min-height: 60px;
}
.review-problem {
  color: var(--red);
}
</style>
