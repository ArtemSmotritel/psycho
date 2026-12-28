import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
    plugins: [react(), tsconfigPaths()],
    test: {
        environment: 'jsdom',
        setupFiles: ['./app/test/setup.ts'],
        globals: true,
        // Node's own `localStorage` global hides the jsdom one and is undefined without a file.
        execArgv: ['--no-experimental-webstorage'],
    },
})
