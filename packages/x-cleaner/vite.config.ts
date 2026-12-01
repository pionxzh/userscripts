import { defineConfig } from 'vite'
import monkey from 'vite-plugin-monkey'
import packageJson from './package.json'

// https://vitejs.dev/config/
export default defineConfig({
    esbuild: {
        charset: 'utf8',
    },
    plugins: [
        monkey({
            entry: 'src/main.ts',
            userscript: {
                'name': packageJson.title,
                'author': packageJson.author,
                'namespace': packageJson.author,
                'description': packageJson.description,
                'license': packageJson.license,
                'match': [
                    'https://x.com/*',
                    'https://twitter.com/*',
                ],
                'run-at': 'document-start',
            },
            build: {
                fileName: 'x-cleaner.user.js',
            },
            server: {
                open: false,
            },
        }),
    ],
    build: {
        cssMinify: false,
    },
})
