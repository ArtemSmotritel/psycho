import { reactRouter } from '@react-router/dev/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig(({ command }) => ({
    resolve: {
        // The SPA build prerenders the root page under Bun. The Bun build of react-dom/server
        // lacks renderToPipeableStream, so the build uses the Node build instead.
        // Dev must not use this alias. The alias makes Vite inline the CommonJS file, and
        // the file fails with "require is not defined".
        alias:
            command === 'build'
                ? [{ find: 'react-dom/server', replacement: 'react-dom/server.node' }]
                : [],
    },
    plugins: [tailwindcss(), reactRouter(), tsconfigPaths()],
    server: {
        proxy: {
            '/api': {
                target: process.env.VITE_API_URL ?? 'http://localhost:3000',
                changeOrigin: true,
            },
        },
    },
}))
