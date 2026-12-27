import { defineComponent, h } from 'vue'
import { probe } from './loaded'

probe.loaded = true

export const Inner = defineComponent({ name: 'ProbeInner', render: () => h('p', 'geladen') })
