// ==UserScript==
// @name         Telegram Enhancer
// @namespace    pionxzh
// @version      0.1.0
// @author       pionxzh
// @description  Telegram Web K: full-width chat, hide sponsored messages, fold Taobao spam
// @license      MIT
// @match        https://web.telegram.org/k/*
// @require      https://cdnjs.cloudflare.com/ajax/libs/sentinel-js/0.0.7/sentinel.min.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=telegram.org
// @grant        none
// ==/UserScript==

/**
 * [Archived 2026-11-30] Not maintained, not built, not released. Kept for reference only.
 *
 * What it did on Telegram Web K (web.telegram.org/k/):
 * - Widen the chat column to full width on large screens (>= 1276px), cap bubbles at 480px
 * - Hide sponsored messages (.bubbles-group-sponsored, [data-mid="-1"])
 * - Fold spam messages matching blockKeywords (Taobao affiliate / coupon posts):
 *   clamp to 120px, hide attachments and reactions, overlay a "ban" icon.
 *   The message is focusable, so clicking it (focus) reveals the full content.
 *
 * Selectors target Telegram Web K at the time of writing and may be outdated.
 */

/* global sentinel */

(() => {
    'use strict'

    const blockKeywords = [
        '优惠总结',
        '淘宝红包',
        '淘宝app搜',
        's.click.taobao.com',
        /打開\$/,
    ]

    const banSvg = '<svg xmlns="http://www.w3.org/2000/svg" fill="#7c7c7c" height="1em" viewBox="0 0 512 512"><path d="M367.2 412.5L99.5 144.8C77.1 176.1 64 214.5 64 256c0 106 86 192 192 192c41.5 0 79.9-13.1 111.2-35.5zm45.3-45.3C434.9 335.9 448 297.5 448 256c0-106-86-192-192-192c-41.5 0-79.9 13.1-111.2 35.5L412.5 367.2zM0 256a256 256 0 1 1 512 0A256 256 0 1 1 0 256z"/></svg>'
    const banSvgBase64 = btoa(banSvg)

    sentinel.on('.bubbles-group', (el) => {
        const messageEl = el.querySelector('.message')
        if (!messageEl) return
        const fullMessage = messageEl.textContent
        const reactionsElement = el.querySelector('reactions-element')
        const textFromReaction = reactionsElement ? reactionsElement.textContent : ''
        const message = fullMessage.substring(0, fullMessage.length - textFromReaction.length)

        const shouldBlock = blockKeywords.some((keyword) => {
            if (keyword instanceof RegExp) return keyword.test(message)
            return message.includes(keyword)
        })
        if (shouldBlock) {
            el.classList.add('__BLOCKED__')
            el.tabIndex = '-1'
        }
    })

    const style = document.createElement('style')
    style.textContent = `
    @media only screen and (min-width: 1276px) {
        .bubbles-inner, .chat-input-main {
            width: 100% !important;
        }
    }

    :root {
        --messages-container-width: 100% !important;
    }

    .bubble .message {
        max-width: 480px;
    }

    .bubbles-group-sponsored,
    [data-mid="-1"] {
        display: none;
    }

    .__BLOCKED__:not(:focus) .message {
        max-height: 120px;
        overflow: hidden;
    }

    .__BLOCKED__:not(:focus) .attachment,
    .__BLOCKED__:not(:focus) reactions-element {
        display: none;
    }

    .__BLOCKED__:not(:focus) .message:after {
        content: ' ';
        font-size: 20px;
        display: flex;
        justify-content: center;
        align-items: center;
        position: absolute;
        left: 0;
        top: 0;
        right: 0;
        bottom: 0;
        background-size: 24px;
        backdrop-filter: blur(5px);
        background: url("data:image/svg+xml;base64,${banSvgBase64}") no-repeat center center;
    }
`
    document.head.appendChild(style)
})()
