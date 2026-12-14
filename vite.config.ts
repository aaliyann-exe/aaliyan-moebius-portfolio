import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const VENDOR_CHUNKS: [string, RegExp][] = [
  ['three', /\/node_modules\/three\//],
  ['gsap', /\/node_modules\/gsap\//],
  ['lenis', /\/node_modules\/lenis\//],
  ['vue-vendor', /\/node_modules\/(vue|@vue|reka-ui)\//],
]

export default defineConfig({
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks: (id) => VENDOR_CHUNKS.find(([, path]) => path.test(id))?.[0],
      },
    },
  },
  plugins: [vue(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
})
