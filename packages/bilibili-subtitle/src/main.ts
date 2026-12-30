/**
 * Bilibili 字幕下載
 *
 * A button in the video player's control bar. Clicking it lists the current video's
 * subtitle tracks (uploader CC and AI subtitles); each track can be saved as
 * SRT or TXT, or copied as plain text.
 *
 * Data flow, all requests made from the page with the user's cookies:
 * 1. `/x/web-interface/view?bvid=` → aid, title, and the cid of each part (?p=)
 * 2. `/x/player/wbi/v2?aid=&cid=` (WBI-signed) → subtitle track list
 * 3. each track's `subtitle_url` → JSON body `[{ from, to, content }]`
 *
 * The unsigned `/x/player/v2` is avoided: it has been seen returning another
 * video's subtitles. The track list comes back empty when logged out, and on
 * 充電專屬 previews even though the player offers subtitles there. In that case
 * the languages come from the player's own menu, and the cues from the subtitle
 * file the player downloads when a language is selected.
 */
import { md5 } from './md5'
import './style.scss'

const LOG = '[bili-subtitle]'
const API = 'https://api.bilibili.com'

interface Page { cid: number, page: number, part: string }
interface VideoInfo { aid: number, bvid: string, title: string, pages: Page[] }
interface MenuTrack { lan: string, lan_doc: string, ai_type?: number }
interface Track extends MenuTrack { id: number, subtitle_url: string }
interface Cue { from: number, to: number, content: string }
interface SubtitleFile { lang?: string, body: Cue[] }

async function getJson<T>(url: string): Promise<T> {
    const res = await fetch(url, { credentials: 'include' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const json = await res.json() as { code: number, message: string, data: T }
    if (json.code !== 0) throw new Error(`${json.message} (${json.code})`)
    return json.data
}

// ---------------------------------------------------------------------------
// WBI signature
// ---------------------------------------------------------------------------
const MIXIN_KEY_ENC_TAB = [46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49, 33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13, 37, 48, 7, 16, 24, 55, 40, 61, 26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11, 36, 20, 34, 44, 52]

interface Nav { isLogin: boolean, wbi_img: { img_url: string, sub_url: string } }

// nav answers with code -101 when logged out but still carries wbi_img
async function getNav(): Promise<Nav> {
    const res = await fetch(`${API}/x/web-interface/nav`, { credentials: 'include' })
    const json = await res.json() as { data: Nav }
    return json.data
}

const keyOf = (url: string) => url.slice(url.lastIndexOf('/') + 1).split('.')[0]

function signWbi(params: Record<string, string | number>, nav: Nav): string {
    const raw = keyOf(nav.wbi_img.img_url) + keyOf(nav.wbi_img.sub_url)
    const mixinKey = MIXIN_KEY_ENC_TAB.map(i => raw[i]).join('').slice(0, 32)
    const all: Record<string, string | number> = { ...params, wts: Math.round(Date.now() / 1000) }
    const query = Object.keys(all).sort()
        .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(String(all[k]).replace(/[!'()*]/g, ''))}`)
        .join('&')
    return `${query}&w_rid=${md5(query + mixinKey)}`
}

// ---------------------------------------------------------------------------
// Current video
// ---------------------------------------------------------------------------
function currentIds(): { id: string, p: number } | null {
    const url = new URL(location.href)
    const fromPath = url.pathname.match(/\/video\/(BV\w+|av\d+)/i)?.[1]
    const id = fromPath ?? url.searchParams.get('bvid')
    if (!id) return null
    const p = Number.parseInt(url.searchParams.get('p') ?? '1', 10)
    return { id, p: Number.isNaN(p) ? 1 : p }
}

async function getVideo(id: string): Promise<VideoInfo> {
    const query = /^av/i.test(id) ? `aid=${id.slice(2)}` : `bvid=${id}`
    return getJson<VideoInfo>(`${API}/x/web-interface/view?${query}`)
}

async function getTracks(aid: number, cid: number, nav: Nav): Promise<Track[]> {
    const data = await getJson<{ subtitle?: { subtitles?: Track[] } }>(
        `${API}/x/player/wbi/v2?${signWbi({ aid, cid }, nav)}`,
    )
    return data.subtitle?.subtitles ?? []
}

async function getSubtitleFile(url: string): Promise<SubtitleFile> {
    const res = await fetch(url.startsWith('//') ? `https:${url}` : url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json() as SubtitleFile
}

const getCues = async (url: string) => (await getSubtitleFile(url)).body

// ---------------------------------------------------------------------------
// Subtitles through the player's own menu
// ---------------------------------------------------------------------------
const MENU_ITEM = '.bpx-player-ctrl-subtitle-language-item'

const videoKey = () => {
    const ids = currentIds()
    return ids ? `${ids.id}?p=${ids.p}` : ''
}

/** Subtitle files the player has downloaded, with the video they were for. */
const playerFiles: { key: string, url: string }[] = []
new PerformanceObserver((list) => {
    for (const { name } of list.getEntries()) {
        if (/\/bfs\/(?:ai_)?subtitle\//.test(name) && !playerFiles.some(f => f.url === name)) {
            playerFiles.push({ key: videoKey(), url: name })
        }
    }
}).observe({ type: 'resource', buffered: true })

function getMenuTracks(): MenuTrack[] {
    // the menu holds a second copy of the list for bilingual subtitles
    const tracks = new Map<string, MenuTrack>()
    for (const item of Array.from(document.querySelectorAll<HTMLElement>(`${MENU_ITEM}[data-lan]`))) {
        const lan = item.dataset.lan
        if (lan && !tracks.has(lan)) tracks.set(lan, { lan, lan_doc: item.textContent?.trim() || lan })
    }
    return [...tracks.values()]
}

/** Select the language in the player, take the file it downloads, then restore the selection. */
async function readFromPlayer(lan: string): Promise<Cue[]> {
    const key = videoKey()
    const item = document.querySelector<HTMLElement>(`${MENU_ITEM}[data-lan="${lan}"]`)
    if (!item) throw new Error(`no ${lan} in the player menu`)
    const previous = document.querySelector<HTMLElement>(`${MENU_ITEM}.bpx-state-active`)
        ?? document.querySelector<HTMLElement>('.bpx-player-ctrl-subtitle-close-switch')

    const checked = new Set<string>()
    if (previous !== item) item.click()
    try {
        // the player downloads each language once, so the file may already be listed
        for (const deadline = Date.now() + 10000; Date.now() < deadline;) {
            for (const { url } of playerFiles.filter(f => f.key === key && !checked.has(f.url))) {
                checked.add(url)
                const file = await getSubtitleFile(url)
                if (file.lang && file.lang === lan.replace(/^ai-/, '')) return file.body
            }
            await new Promise(r => setTimeout(r, 200))
        }
        throw new Error(`the player did not load ${lan}`)
    }
    finally {
        if (previous !== item && videoKey() === key) previous?.click()
    }
}

// one at a time: each read changes the player's selected language
let playerQueue: Promise<unknown> = Promise.resolve()
function getCuesFromPlayer(lan: string): Promise<Cue[]> {
    const result = playerQueue.then(() => readFromPlayer(lan))
    playerQueue = result.catch(() => {})
    return result
}

// ---------------------------------------------------------------------------
// Formats
// ---------------------------------------------------------------------------
function srtTime(sec: number): string {
    const ms = Math.round(sec * 1000)
    const pad = (n: number, w = 2) => String(n).padStart(w, '0')
    return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`
}

const toSrt = (cues: Cue[]) => cues
    .map((c, i) => `${i + 1}\n${srtTime(c.from)} --> ${srtTime(c.to)}\n${c.content}\n`)
    .join('\n')

const toTxt = (cues: Cue[]) => `${cues.map(c => c.content).join('\n')}\n`

function saveFile(name: string, text: string): void {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
}

const safeName = (s: string) => s.replace(/[\\/:*?"<>|\r\n]+/g, '_').trim()

// ---------------------------------------------------------------------------
// UI
// ---------------------------------------------------------------------------
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ''): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag)
    node.className = cls
    node.textContent = text
    return node
}

function actionButton(label: string, run: () => Promise<string>): HTMLButtonElement {
    const btn = el('button', 'bsd-action', label)
    btn.type = 'button'
    btn.addEventListener('click', async () => {
        btn.disabled = true
        try {
            btn.textContent = await run()
        }
        catch (e) {
            console.error(LOG, e)
            btn.textContent = '失敗'
        }
        setTimeout(() => {
            btn.textContent = label
            btn.disabled = false
        }, 1500)
    })
    return btn
}

function trackRow(track: MenuTrack, baseName: string, fetchCues: (() => Promise<Cue[]>) | null): HTMLElement {
    const row = el('div', 'bsd-row')
    const name = track.ai_type || track.lan.startsWith('ai-') ? `${track.lan_doc}（AI）` : track.lan_doc
    row.appendChild(el('span', 'bsd-lang', name))
    if (!fetchCues) {
        row.appendChild(el('span', 'bsd-note', '無下載網址'))
        return row
    }
    // fetched once per row, on first use; a failure is retried on the next click
    let cues: Promise<Cue[]> | null = null
    const load = () => (cues ??= fetchCues().catch((e) => {
        cues = null
        throw e
    }))
    const file = `${baseName}.${track.lan}`
    row.append(
        actionButton('SRT', async () => {
            saveFile(`${file}.srt`, toSrt(await load()))
            return '已下載'
        }),
        actionButton('TXT', async () => {
            saveFile(`${file}.txt`, toTxt(await load()))
            return '已下載'
        }),
        actionButton('複製', async () => {
            await navigator.clipboard.writeText(toTxt(await load()))
            return '已複製'
        }),
    )
    return row
}

async function fillPanel(panel: HTMLElement): Promise<void> {
    panel.replaceChildren(el('div', 'bsd-note', '載入中…'))
    const ids = currentIds()
    if (!ids) {
        panel.replaceChildren(el('div', 'bsd-note', '這頁找不到影片 ID'))
        return
    }
    try {
        const [video, nav] = await Promise.all([getVideo(ids.id), getNav()])
        const page = video.pages.find(p => p.page === ids.p) ?? video.pages[0]
        const tracks = await getTracks(video.aid, page.cid, nav)
        const menuTracks = tracks.length === 0 ? getMenuTracks() : []
        const baseName = safeName(video.pages.length > 1 ? `${video.title} P${page.page} ${page.part}` : video.title)

        const nodes: HTMLElement[] = [el('div', 'bsd-title', baseName)]
        if (tracks.length === 0 && menuTracks.length === 0) nodes.push(el('div', 'bsd-note', '這支影片沒有字幕'))
        for (const t of tracks) nodes.push(trackRow(t, baseName, t.subtitle_url ? () => getCues(t.subtitle_url) : null))
        for (const t of menuTracks) nodes.push(trackRow(t, baseName, () => getCuesFromPlayer(t.lan)))
        if (!nav.isLogin) nodes.push(el('div', 'bsd-note', '未登入：B 站不提供字幕清單，請先登入'))
        panel.replaceChildren(...nodes)
    }
    catch (e) {
        console.error(LOG, e)
        panel.replaceChildren(el('div', 'bsd-note', `讀取失敗：${(e as Error).message}`))
    }
}

const DOWNLOAD_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/></svg>'

/** The button lives in the player's control bar, so it also shows in fullscreen. */
function createControl(): HTMLElement {
    const ctrl = el('div', 'bpx-player-ctrl-btn bsd-ctrl')
    ctrl.setAttribute('role', 'button')
    ctrl.setAttribute('aria-label', '下載字幕')
    ctrl.title = '下載字幕'
    const icon = el('span', 'bsd-icon')
    icon.innerHTML = DOWNLOAD_ICON
    const panel = el('div', 'bsd-panel')
    panel.hidden = true

    icon.addEventListener('click', () => {
        panel.hidden = !panel.hidden
        // reload every time: the page is an SPA and the video or part may have changed
        if (!panel.hidden) void fillPanel(panel)
    })
    // keep clicks in the panel away from the player's own handlers
    panel.addEventListener('click', e => e.stopPropagation())

    ctrl.append(icon, panel)
    return ctrl
}

// The player is built after page load and can be rebuilt on in-page navigation.
// It only renders its own 字幕 button when the video has subtitles, so ours
// follows that button: added next to it, removed when it is gone.
function syncControl(): void {
    const ctrl = document.querySelector('.bsd-ctrl')
    const subtitle = document.querySelector('.bpx-player-control-bottom-right .bpx-player-ctrl-subtitle')
    if (!subtitle) {
        ctrl?.remove()
        return
    }
    if (subtitle.nextElementSibling === ctrl) return
    ctrl?.remove()
    subtitle.after(createControl())
}

// click outside closes the panel
document.addEventListener('click', (e) => {
    const ctrl = document.querySelector('.bsd-ctrl')
    const panel = ctrl?.querySelector<HTMLElement>('.bsd-panel')
    if (ctrl && panel && !ctrl.contains(e.target as Node)) panel.hidden = true
})

let queued = false
new MutationObserver(() => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => {
        queued = false
        syncControl()
    })
}).observe(document.documentElement, { childList: true, subtree: true })
syncControl()
