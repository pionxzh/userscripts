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
                'name': {
                    '': packageJson.title,
                    'zh-CN': 'Bilibili 字幕下载',
                },
                'author': packageJson.author,
                'namespace': packageJson.author,
                'description': {
                    '': packageJson.description,
                    'zh-CN': '一键下载 B 站视频字幕，支持 CC 字幕与 AI 字幕',
                },
                'license': packageJson.license,
                'match': [
                    'https://www.bilibili.com/video/*',
                    // language-prefixed site, e.g. /en/video/
                    'https://www.bilibili.com/*/video/*',
                    'https://www.bilibili.com/list/*',
                ],
                'run-at': 'document-end',
            },
            build: {
                fileName: 'bilibili-subtitle.user.js',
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
