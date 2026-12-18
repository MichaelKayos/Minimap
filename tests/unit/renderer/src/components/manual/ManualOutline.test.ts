import { expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import ManualOutline from '@src/renderer/src/components/manual/ManualOutline.vue'

function section(title: string) {
  const article = document.createElement('article')
  article.innerHTML = '<h1 data-source-block="0" data-document-title>Titel</h1>' + title
  return article
}

function setup() {
  const reading = document.createElement('section')
  const paper = document.createElement('main')
  reading.append(paper)
  const article = section(
    '<h2 data-source-block="1">Teil</h2><h3 data-source-block="2">Unterpunkt</h3><h2 data-source-block="3">Teil</h2>'
  )
  paper.append(article)
  Object.defineProperties(paper, { clientHeight: { value: 300 }, scrollHeight: { value: 900 } })
  let width = 786
  Object.defineProperty(reading, 'clientWidth', { get: () => width })
  const headings = article.querySelectorAll('h2,h3')
  headings.forEach((h, index) =>
    vi
      .spyOn(h, 'getBoundingClientRect')
      .mockImplementation(() => new DOMRect(0, [100, 250, 810][index]! - paper.scrollTop, 20, 20))
  )
  const { wrapper } = mountWithApp(ManualOutline, { props: { article, paper } })
  return {
    wrapper,
    paper,
    resize: (n: number) => {
      width = n
      wrapper.vm.measure()
    }
  }
}

it('überspringt den Titel und hält gleichnamige Sprungziele auseinander', async () => {
  const { wrapper, paper } = setup()
  const buttons = wrapper.findAll('button')
  expect(buttons.map((b) => b.text())).toEqual(['Teil', 'Unterpunkt', 'Teil'])
  expect(buttons[1]!.attributes('style')).not.toBe(buttons[0]!.attributes('style'))
  await buttons[0]!.trigger('click')
  expect(paper.scrollTop).toBe(100)
  expect(buttons[0]!.attributes('aria-current')).toBe('location')
  await buttons[2]!.trigger('click')
  expect(paper.scrollTop).toBe(600)
  expect(buttons[2]!.attributes('aria-current')).toBe('location')
})

it('folgt dem Scrollen und markiert am Ende den kurzen letzten Abschnitt', async () => {
  const { wrapper, paper } = setup()
  paper.scrollTop = 255
  paper.dispatchEvent(new Event('scroll'))
  await nextTick()
  expect(wrapper.get('[aria-current]').text()).toBe('Unterpunkt')
  paper.scrollTop = 600
  paper.dispatchEvent(new Event('scroll'))
  await nextTick()
  expect(wrapper.findAll('button')[2]!.attributes('aria-current')).toBe('location')
})

it('schließt in der schmalen Lesespalte nach einem Sprung und ersetzt die Gliederung', async () => {
  const { wrapper, resize } = setup()
  expect(wrapper.vm.compact).toBe(false)
  resize(785)
  expect(wrapper.vm.compact).toBe(true)
  wrapper.vm.toggle()
  await nextTick()
  expect(wrapper.vm.open).toBe(true)
  await wrapper.get('button').trigger('click')
  expect(wrapper.vm.open).toBe(false)
  resize(786)
  expect(wrapper.vm.compact).toBe(false)
  await wrapper.setProps({ article: section('<h2 data-source-block="1">Heading</h2>') })
  expect(wrapper.findAll('button').map((b) => b.text())).toEqual(['Heading'])
  await wrapper.setProps({ article: section('') })
  expect(wrapper.find('nav').exists()).toBe(false)
})
