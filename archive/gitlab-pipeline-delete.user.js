// ==UserScript==
// @name         GitLab Pipeline Delete
// @namespace    pionxzh
// @version      0.1.0
// @author       pionxzh
// @description  Add a delete button to each pipeline row, plus "Delete All" for the current page
// @license      MIT
// @match        https://gitlab.com/*/-/pipelines*
// @require      https://cdnjs.cloudflare.com/ajax/libs/sentinel-js/0.0.7/sentinel.min.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=gitlab.com
// @grant        none
// ==/UserScript==

/**
 * [Archived 2026-11-30] Not maintained, not built, not released. Kept for reference only.
 *
 * What it did on a GitLab project's Pipelines page:
 * - A trash button next to each pipeline's actions dropdown → delete that pipeline
 * - A "Delete All" button next to "Run pipeline" → delete every pipeline listed on the page
 * Deletion goes through GitLab's own GraphQL `pipelineDestroy` mutation with the page's CSRF token.
 *
 * For a self-hosted GitLab, add its URL under Tampermonkey → script Settings → User matches.
 * Selectors were written against GitLab 16.x and may be outdated.
 */

/* global sentinel */
/* eslint-disable no-alert -- native confirm/alert is the whole UI here */

(function () {
    'use strict'

    const btnClass = 'btn js-pipelines-cancel-button gl-ml-1 btn-danger btn-md gl-button btn-icon'

    const svg = `
<svg viewBox="0 0 24 24" width="16" height="16" xmlns="http://www.w3.org/2000/svg" fill="currentColor">
  <path d="M3 6h18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  <path d="M8 6V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="2" fill="none"/>
  <rect x="5" y="6" width="14" height="14" rx="2" stroke="currentColor" stroke-width="2" fill="none"/>
  <line x1="10" y1="11" x2="10" y2="17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  <line x1="14" y1="11" x2="14" y2="17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
</svg>`

    const csrf = () => document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? ''

    // Works on gitlab.com and self-hosted instances (incl. ones served under a sub-path)
    const graphqlUrl = () => `${location.origin}${window.gon?.relative_url_root ?? ''}/api/graphql`

    async function deletePipeline(pipelineId) {
        const res = await fetch(graphqlUrl(), {
            method: 'POST',
            credentials: 'include',
            headers: {
                'content-type': 'application/json',
                'x-csrf-token': csrf(),
            },
            body: JSON.stringify({
                operationName: 'deletePipeline',
                variables: { id: `gid://gitlab/Ci::Pipeline/${pipelineId}` },
                query: `mutation deletePipeline($id: CiPipelineID!) {
                    pipelineDestroy(input: {id: $id}) { errors }
                }`,
            }),
        })
        // GraphQL reports failures in the body with HTTP 200, so check both
        const json = await res.json()
        const errors = [
            ...(json.errors ?? []).map(e => e.message),
            ...(json.data?.pipelineDestroy?.errors ?? []),
        ]
        if (!res.ok || errors.length) throw new Error(errors.join('; ') || `HTTP ${res.status}`)
    }

    function extractPipelineIdFromRow(tr) {
        const href = tr.querySelector('[data-testid="ci-icon"]')?.getAttribute('href') ?? ''
        return href.match(/\/pipelines\/(\d+)/)?.[1]
    }

    function createDeleteBtn(el) {
        const tr = el.closest('tr')
        const pipelineId = tr && extractPipelineIdFromRow(tr)
        if (!pipelineId) return null

        const btn = document.createElement('button')
        btn.className = btnClass
        btn.title = `Delete pipeline ${pipelineId}`
        btn.innerHTML = svg

        btn.onclick = async (e) => {
            e.stopPropagation()
            if (!confirm(`Delete pipeline #${pipelineId}?`)) return
            btn.disabled = true
            try {
                await deletePipeline(pipelineId)
                tr.remove()
            }
            catch (err) {
                console.error(err)
                alert(`Delete failed: ${err.message}`)
                btn.disabled = false
            }
        }
        return btn
    }

    function injectDeleteAllAfterRun() {
        if (document.querySelector('#delete-all-pipelines-btn')) return

        const runBtn = document.querySelector('[data-testid="run-pipeline-button"]')
        if (!runBtn) return

        const btn = document.createElement('button')
        btn.id = 'delete-all-pipelines-btn'
        btn.className = `${btnClass} gl-ml-3`
        btn.textContent = 'Delete All'
        btn.title = 'Delete all pipelines on page'

        btn.onclick = async () => {
            const ids = [...document.querySelectorAll('tr')]
                .map(extractPipelineIdFromRow)
                .filter(Boolean)

            if (ids.length === 0) {
                alert('No pipelines found on this page.')
                return
            }

            if (!confirm(`Delete ALL ${ids.length} pipelines on this page?`)) return

            const results = await Promise.allSettled(ids.map(id => deletePipeline(id)))
            const failed = results.filter(r => r.status === 'rejected').length
            if (failed) alert(`${failed} of ${ids.length} deletions failed. See console for details.`)
            results.forEach(r => r.status === 'rejected' && console.error(r.reason))

            location.reload()
        }

        runBtn.after(btn)
    }

    sentinel.on('[data-testid="pipeline-multi-actions-dropdown"]', (el) => {
        const btn = createDeleteBtn(el)
        if (btn) el.after(btn)
        injectDeleteAllAfterRun()
    })

    setTimeout(injectDeleteAllAfterRun, 1000)
})()
