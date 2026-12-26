import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import ChatMessage from '@src/renderer/src/phone/components/chat/ChatMessage.vue'

it('zeigt eine Antwort als Markdown, HTML darin als Text', () => {
  const wrapper = mount(ChatMessage, { props: { author: 'Claude', text: '**fett** <img src=x onerror=alert(1)>' } })
  expect(wrapper.get('strong').text()).toBe('fett')
  expect(wrapper.find('img').exists()).toBe(false)
  expect(wrapper.text()).toContain('<img src=x')
})

it('führt nirgendwohin und lädt nichts nach', () => {
  const text = '[Doku](https://example.org/x) ![Bild](https://example.org/b.png)'
  const wrapper = mount(ChatMessage, { props: { author: 'Claude', text } })
  expect(wrapper.find('[href], [src], [data-image-source]').exists()).toBe(false)
  expect(wrapper.text()).toContain('Doku')
})

it('lässt deinen Auftrag im Wortlaut', () => {
  const wrapper = mount(ChatMessage, { props: { text: '# kein Titel\n<b>' } })
  expect(wrapper.find('h1, b').exists()).toBe(false)
  expect(wrapper.get('.text').text()).toBe('# kein Titel\n<b>')
})
