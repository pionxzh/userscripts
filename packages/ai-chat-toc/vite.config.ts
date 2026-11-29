import { defineConfig } from 'vite'
import monkey, { cdn } from 'vite-plugin-monkey'
import packageJson from './package.json'

// https://vitejs.dev/config/
export default defineConfig({
    // https://github.com/lisonge/vite-plugin-monkey/issues/10#issuecomment-1207264978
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
                    'https://chatgpt.com/*',
                    'https://gemini.google.com/*',
                ],
                'run-at': 'document-idle',
            },
            build: {
                fileName: 'ai-chat-toc.user.js',
                // 保持 @grant none（在 page context 跑，pushState patch 才有效），
                // 所以不用預設的 GM_addStyle，自己塞 <style>
                cssSideEffects: (css: string) => {
                    const style = document.createElement('style')
                    style.id = 'ai-toc-styles'
                    style.textContent = css
                    document.head.appendChild(style)
                },
                externalGlobals: {
                    'sentinel-js': cdn.cdnjs('sentinel', 'sentinel.min.js'),
                },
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
