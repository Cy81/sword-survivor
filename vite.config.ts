import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'

// Keep the relative Pages build, plus a portable copy that works over file://.
export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 4000 },
  plugins: [
    {
      name: 'offline-copy',
      apply: 'build',
      enforce: 'post',
      writeBundle(options) {
        const out = options.dir!
        const read = (name: string) => readFileSync(join(out, name), 'utf8')
        const page = read('index.html')
        const js = page.match(/<script[^>]*src="([^"]+)"[^>]*><\/script>/)
        const css = page.match(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/)
        if (!js || !css) throw new Error('Cannot locate built entry points for offline copy')
        const license = readFileSync('node_modules/three/LICENSE', 'utf8')
        const script = read(js[1]).replace(/<\/script/gi, '<\\/script')
        const html = page
          .replace(js[0], () => `<script type="module">\n/* ${license} */\n${script}\n</script>`)
          .replace(css[0], () => `<style>${read(css[1])}</style>`)
        writeFileSync(join(out, 'offline.html'), html)
      },
    },
  ],
})
