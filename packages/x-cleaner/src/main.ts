/**
 * X Cleaner
 *
 * As of 2026-12 X serves two timeline UIs and picks one per page load:
 * - new (Tailwind): `main ul > li[data-index]`, no data-testid
 * - old (React Native Web): `[data-testid=cellInnerDiv]` > `article[data-testid=tweet]`
 *
 * Both are virtual lists that place rows with `translateY` from measured
 * heights. The rules are plain CSS (`:has()`), so an ad row is already hidden
 * when the list first measures it.
 *
 * New UI: each `li` is watched by a ResizeObserver and read with
 * `offsetHeight`. A `display: none` row is 0x0, the same as ResizeObserver's
 * initial size, so the callback never fires and the row keeps the list's
 * estimated height (400px), leaving a 400px gap. So the ad row stays in layout
 * at full width and 1px tall, and only its content is hidden.
 *
 * How an ad is recognised, in both UIs: a normal post shows a timestamp,
 * promoted posts don't. Some ads put a "廣告"/"Ad" label there, some show
 * nothing at all, so "no timestamp" catches both, in any UI language.
 * (`placementTracking` is no signal: ordinary video posts carry it too.)
 */

// New UI: the timestamp is a link to the post itself in the post header. The
// post must sit in a clickable card, which leaves out the focal post on a
// status page (its timestamp is at the bottom, not in the header).
const NEW_HEADER = '[class*="@container/post"]'
const NEW_CARD = '[role="link"][data-href*="/status/"]'

const NEW_AD_ROW = `main ul > li:has(${NEW_CARD} > article ${NEW_HEADER}):not(:has(${NEW_HEADER} a[href*="/status/"]))`
const OLD_AD_ROW = '[data-testid="cellInnerDiv"]:has(article[data-testid="tweet"]):not(:has(time))'

const css = `
${NEW_AD_ROW} {
    height: 1px !important;
    min-height: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    overflow: hidden !important;
    visibility: hidden !important;
}
${NEW_AD_ROW} > * {
    display: none !important;
}
${OLD_AD_ROW} {
    display: none !important;
}
`

function injectStyle() {
    if (document.getElementById('x-cleaner')) return
    const style = document.createElement('style')
    style.id = 'x-cleaner'
    style.textContent = css
    ;(document.head || document.documentElement).appendChild(style)
}

// At document-start even <html> may not exist yet; wait for it if so.
if (document.documentElement) {
    injectStyle()
}
else {
    const observer = new MutationObserver(() => {
        if (!document.documentElement) return
        observer.disconnect()
        injectStyle()
    })
    observer.observe(document, { childList: true })
}
