import { expect, test } from '@playwright/test'

// Opt-in, da diese Messreihe die Schreibgrenze ausschließlich im Fake-Transport anhebt.
if (process.env.MARKDOWN_SIZE_STUDY === '1') {
  for (const size of [1, 2, 5]) {
    test('Speicher und Reaktionszeiten bei ' + size + ' MiB', async ({ page, browser }) => {
      test.setTimeout(240000)
      await page.setViewportSize({ width: 1280, height: 900 })
      await page.goto('/?markdownSize=' + size)
      await page.getByRole('treeitem', { name: 'docs', exact: true }).click()
      const cdp = await page.context().newCDPSession(page)
      async function heap() {
        const stats = await cdp.send('Runtime.getHeapUsage')
        return Math.round((stats.usedSize / 1048576) * 10) / 10
      }
      const baseline = await heap()
      const file = page.locator('.file-preview')
      async function timedClick(trigger, selector) {
        await trigger.evaluate((element, target) => {
          const win = element.ownerDocument.defaultView
          element.addEventListener(
            'click',
            () => {
              const start = win.performance.now()
              const frame = () => {
                const done = element.ownerDocument.querySelector(target)
                if (done)
                  win.requestAnimationFrame(() =>
                    done.setAttribute('data-open', String(Math.round(win.performance.now() - start)))
                  )
                else win.requestAnimationFrame(frame)
              }
              win.requestAnimationFrame(frame)
            },
            { once: true, capture: true }
          )
        }, selector)
        await trigger.click()
        const result = page.locator(selector).first()
        await expect(result).toHaveAttribute('data-open', /^\d+$/, { timeout: 60000 })
        return Number(await result.getAttribute('data-open'))
      }

      const open = await timedClick(
        page.getByRole('treeitem', { name: 'aufbau.md', exact: true }),
        '.file-preview article h1'
      )
      const reader = await heap()
      const split = await timedClick(file.locator('[data-mode=split]'), '.file-preview .cm-content')
      const editor = await heap()
      const source = file.locator('.cm-content')
      await source.click()
      await source.press('ControlOrMeta+Home')
      const samples = []
      for (const token of ['X', 'Y', 'Z']) {
        await source.press('End')
        await source.press('Shift+ArrowLeft')
        await source.evaluate((element, token) => {
          const win = element.ownerDocument.defaultView
          element.removeAttribute('data-ready')
          element.addEventListener(
            'beforeinput',
            () => {
              const start = win.performance.now()
              let input
              const measureInput = () => {
                if (!input && element.querySelector('.cm-line')?.textContent?.includes(token))
                  input = Math.round(win.performance.now() - start)
              }

              const frame = () => {
                measureInput()
                const heading = element.ownerDocument.querySelector('.split-reader article h1')
                if (input && heading?.textContent?.includes(token)) {
                  win.requestAnimationFrame(() =>
                    element.setAttribute(
                      'data-ready',
                      JSON.stringify({ input, preview: Math.round(win.performance.now() - start) })
                    )
                  )
                } else if (element.isConnected) win.requestAnimationFrame(frame)
              }
              win.requestAnimationFrame(frame)
            },
            { once: true }
          )
        }, token)
        await page.keyboard.insertText(token)
        await expect(source).toHaveAttribute('data-ready', /^\{/, { timeout: 60000 })
        samples.push(JSON.parse((await source.getAttribute('data-ready')) ?? 'null'))
      }
      const edited = await heap()
      await cdp.send('HeapProfiler.collectGarbage')
      const retained = await heap()
      const nodes = await cdp.send('Memory.getDOMCounters')
      console.log(
        'MD-SIZE',
        JSON.stringify({
          size,
          version: browser.version(),
          open,
          split,
          baseline,
          reader,
          editor,
          edited,
          retained,
          nodes: nodes.nodes,
          samples
        })
      )
    })
  }
}
