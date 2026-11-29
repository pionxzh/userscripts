import sentinel from 'sentinel-js'
import './style.scss'

declare global {
    interface Window { __aiTocRunning?: boolean }
    interface History { __aiTocPatched?: boolean }
}

interface SiteConfig {
    userMessageSelector: string
    textExtractor: (el: Element) => string
    darkModeDetector: () => boolean
    darkModeObserveTarget: () => Element | null
}

interface TocItem {
    el: Element
    text: string
}

// ─── Site Configs ───────────────────────────────────────────────────────────

const SITE_CONFIGS: Record<string, SiteConfig> = {
    'chatgpt.com': {
        userMessageSelector: '[data-message-author-role="user"]',
        textExtractor: (el) => {
            const inner = el.querySelector('.whitespace-pre-wrap')
            return (inner || el).textContent?.trim() ?? ''
        },
        darkModeDetector: () => document.documentElement.classList.contains('dark'),
        darkModeObserveTarget: () => document.documentElement,
    },
    'gemini.google.com': {
        userMessageSelector: 'user-query',
        textExtractor: (el) => {
            // .query-text-line holds the real text; .cdk-visually-hidden is the a11y label ("你說了")
            const line = el.querySelector('.query-text-line')
            if (line) return line.textContent?.trim() ?? ''
            // fallback: strip cdk-visually-hidden spans then grab .query-text
            const qt = el.querySelector('.query-text')
            if (qt) {
                const hidden = qt.querySelector('.cdk-visually-hidden')
                return (qt.textContent ?? '').replace(hidden?.textContent ?? '', '').trim()
            }
            return el.textContent?.trim() ?? ''
        },
        // Gemini uses body.dark-theme / body.light-theme
        darkModeDetector: () => document.body.classList.contains('dark-theme'),
        darkModeObserveTarget: () => document.body,
    },
}

// ─── Main Class ──────────────────────────────────────────────────────────────

class AIChatTOC {
    private items: TocItem[] = []
    private activeIndex = -1
    private root!: HTMLDivElement
    private track!: HTMLDivElement
    private panel!: HTMLDivElement
    private darkModeObserver: MutationObserver | null = null
    private scrollObserver: IntersectionObserver | null = null
    private guardObserver: MutationObserver | null = null
    private scanTimer: ReturnType<typeof setTimeout> | undefined
    private hideTimer: ReturnType<typeof setTimeout> | undefined

    constructor(private config: SiteConfig) {
        this.createUI()
        this.setupDarkModeObserver()
        this.setupSentinel()
    }

    // ── Sentinel: watches for user messages appearing/disappearing ───────────

    private setupSentinel() {
        // sentinel.on fires for existing elements immediately + new ones as they appear
        sentinel.on(this.config.userMessageSelector, () => {
            clearTimeout(this.scanTimer)
            this.scanTimer = setTimeout(() => this.scanMessages(), 200)
        })
    }

    // ── Hover ────────────────────────────────────────────────────────────────

    private setupHover() {
        const show = () => {
            clearTimeout(this.hideTimer)
            this.panel.classList.add('open')
        }
        const hide = () => {
            this.hideTimer = setTimeout(() => this.panel.classList.remove('open'), 120)
        }
        this.track.addEventListener('mouseenter', show)
        this.track.addEventListener('mouseleave', hide)
        this.panel.addEventListener('mouseenter', show)
        this.panel.addEventListener('mouseleave', hide)
    }

    // ── UI ───────────────────────────────────────────────────────────────────

    private createUI() {
        const root = document.createElement('div')
        root.id = 'ai-toc-root'

        this.panel = document.createElement('div')
        this.panel.className = 'ai-toc-panel'

        this.track = document.createElement('div')
        this.track.className = 'ai-toc-track'

        root.appendChild(this.panel)
        root.appendChild(this.track)
        document.body.appendChild(root)

        // Self-heal: ChatGPT's deferred hydration (React/Next.js) may remove
        // elements from document.body that weren't in the SSR output.
        // Re-append and re-render whenever that happens (max 5 times).
        let healCount = 0
        this.guardObserver = new MutationObserver((mutations) => {
            for (const m of mutations) {
                if (Array.from(m.removedNodes).includes(root) && healCount < 5) {
                    healCount++
                    document.body.appendChild(root)
                    this.renderTOC()
                    this.setupScrollObserver()
                }
            }
        })
        this.guardObserver.observe(document.body, { childList: true })

        this.root = root
        this.updateDarkMode()
        this.setupHover()
    }

    // ── Scan messages ────────────────────────────────────────────────────────

    private scanMessages() {
        const els = Array.from(document.querySelectorAll(this.config.userMessageSelector))
        if (els.length === 0) return

        this.items = els.map(el => ({
            el,
            text: this.config.textExtractor(el),
        }))

        this.renderTOC()
        this.setupScrollObserver()
    }

    // ── Render ───────────────────────────────────────────────────────────────

    private renderTOC() {
        const panelScrollTop = this.panel.scrollTop
        // Use replaceChildren — innerHTML is blocked by Gemini's Trusted Types CSP
        this.track.replaceChildren()
        this.panel.replaceChildren()

        this.items.forEach((item, i) => {
            const dash = document.createElement('div')
            dash.className = `ai-toc-dash${i === this.activeIndex ? ' active' : ''}`
            dash.addEventListener('click', () => this.scrollToItem(i))
            this.track.appendChild(dash)

            const panelItem = document.createElement('div')
            panelItem.className = `ai-toc-item${i === this.activeIndex ? ' active' : ''}`
            panelItem.addEventListener('click', () => this.scrollToItem(i))

            const text = document.createElement('span')
            text.className = 'ai-toc-text'
            text.textContent = item.text || `Message ${i + 1}`
            text.title = item.text.length > 200 ? `${item.text.slice(0, 200)}…` : item.text

            panelItem.appendChild(text)
            this.panel.appendChild(panelItem)
        })

        this.panel.scrollTop = panelScrollTop
    }

    private setActive(index: number) {
        if (index === this.activeIndex) return
        this.activeIndex = index

        const dashes = this.track.querySelectorAll('.ai-toc-dash')
        const panelItems = this.panel.querySelectorAll('.ai-toc-item')

        dashes.forEach((el, i) => el.classList.toggle('active', i === index))
        panelItems.forEach((el, i) => el.classList.toggle('active', i === index))

        panelItems[index]?.scrollIntoView({ block: 'nearest' })
    }

    private scrollToItem(index: number) {
        this.items[index]?.el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }

    // ── Scroll observer ──────────────────────────────────────────────────────

    private setupScrollObserver() {
        this.scrollObserver?.disconnect()

        const visibilityMap = new Map<Element, IntersectionObserverEntry>()

        this.scrollObserver = new IntersectionObserver(
            (entries) => {
                entries.forEach(entry => visibilityMap.set(entry.target, entry))

                let activeIdx = -1
                this.items.forEach((item, i) => {
                    const entry = visibilityMap.get(item.el)
                    if (!entry) return
                    if (entry.boundingClientRect.top <= 80) activeIdx = i
                })

                if (activeIdx >= 0) this.setActive(activeIdx)
                else if (this.items.length > 0) this.setActive(0)
            },
            { root: null, threshold: [0, 0.1, 0.5, 1], rootMargin: '0px 0px -20% 0px' },
        )

        this.items.forEach(item => this.scrollObserver!.observe(item.el))
    }

    // ── Dark mode ────────────────────────────────────────────────────────────

    private updateDarkMode() {
        this.root.classList.toggle('ai-toc-dark', this.config.darkModeDetector())
    }

    private setupDarkModeObserver() {
        const target = this.config.darkModeObserveTarget()
        if (!target) return

        this.darkModeObserver = new MutationObserver(() => this.updateDarkMode())
        this.darkModeObserver.observe(target, {
            attributes: true,
            attributeFilter: ['class'],
        })
    }

    destroy() {
        sentinel.off(this.config.userMessageSelector)
        this.guardObserver?.disconnect()
        this.darkModeObserver?.disconnect()
        this.scrollObserver?.disconnect()
        clearTimeout(this.scanTimer)
        clearTimeout(this.hideTimer)
        this.root.remove()
    }
}

// ─── SPA navigation & init ───────────────────────────────────────────────────

let tocInstance: AIChatTOC | null = null

function startOrReset() {
    tocInstance?.destroy()
    tocInstance = null
    document.getElementById('ai-toc-root')?.remove()

    const hostname = location.hostname
    const configKey = Object.keys(SITE_CONFIGS).find(key => hostname.includes(key))
    if (!configKey) return

    tocInstance = new AIChatTOC(SITE_CONFIGS[configKey])
}

// Guard against double-injection (e.g. an old standalone copy still installed)
if (!window.__aiTocRunning) {
    window.__aiTocRunning = true

    // Intercept history.pushState for reliable SPA navigation detection.
    // Debounced so rapid pushState calls during page hydration don't keep resetting.
    let navTimer: ReturnType<typeof setTimeout> | undefined
    const scheduleReset = () => {
        clearTimeout(navTimer)
        navTimer = setTimeout(startOrReset, 800)
    }

    // Only wrap once — guard against double-injection wrapping pushState twice
    if (!history.__aiTocPatched) {
        history.__aiTocPatched = true
        const origPush = history.pushState.bind(history)
        history.pushState = (...args: Parameters<History['pushState']>) => {
            origPush(...args)
            scheduleReset()
        }
        window.addEventListener('popstate', scheduleReset)
    }

    startOrReset()
}
