import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const notices = [
  '@fontsource/bravura',
  '@fontsource-variable/dm-sans',
  '@fontsource-variable/source-serif-4',
  'lucide-react',
  'react',
  'react-dom',
  'scheduler',
  '@tauri-apps/api',
]
  .map((pkg) => {
    const file = pkg === '@tauri-apps/api' ? 'LICENSE-MIT' : 'LICENSE'
    return pkg + '\n' + readFileSync('node_modules/' + pkg + '/' + file, 'utf8')
  })
  .join('\n\n')
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'bundle-notices',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'notices.txt', source: notices })
      },
    },
  ],
  clearScreen: false,
})
