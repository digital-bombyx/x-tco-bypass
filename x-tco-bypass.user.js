// ==UserScript==
// @name         Bypass t.co on X
// @namespace    https://github.com/digital-bombyx/x-tco-bypass
// @version      1.4
// @description  Opens links on X.com directly, skipping the t.co redirect
// @author       digital-bombyx
// @license      MIT
// @homepageURL  https://github.com/digital-bombyx/x-tco-bypass
// @supportURL   https://github.com/digital-bombyx/x-tco-bypass/issues
// @updateURL    https://raw.githubusercontent.com/digital-bombyx/x-tco-bypass/main/x-tco-bypass.user.js
// @downloadURL  https://raw.githubusercontent.com/digital-bombyx/x-tco-bypass/main/x-tco-bypass.user.js
// @match        *://x.com/*
// @match        *://twitter.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=x.com
// @grant        GM_openInTab
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    const TCO = /^https?:\/\/t\.co\//i;

    function toUrl(text) {
        text = (text || '').trim();
        if (!text || /\s/.test(text) || !text.includes('.') || text.includes('…')) return null;
        if (!/^https?:\/\//i.test(text)) text = 'https://' + text;
        try {
            return new URL(text).href;
        } catch {
            return null;
        }
    }

    // Link text without the decorative "…" span. X splits the URL into a hidden
    // "https://" span, the visible part, a hidden span with the rest of the URL
    // and a separate "…" span. The "…" only marks a full URL when the hidden
    // span with the rest of the URL comes right before it; otherwise the text
    // is really truncated and null is returned.
    function textWithoutEllipsis(link) {
        const text = link.textContent.trim();
        if (!text.endsWith('…')) return text;

        const spans = link.querySelectorAll('span');
        const ellipsis = spans[spans.length - 1];
        if (!ellipsis || ellipsis.textContent.trim() !== '…') return null;

        const tail = ellipsis.previousSibling;
        if (!tail || tail.nodeType !== Node.ELEMENT_NODE
            || tail.getAttribute('aria-hidden') !== 'true' || !tail.textContent.trim()) return null;

        return text.slice(0, -1).trim();
    }

    // Full URL: from the title attribute (older X markup), then from the link text
    function extractRealUrl(link) {
        const fromTitle = toUrl(link.getAttribute('title'));
        if (fromTitle) return fromTitle;
        return toUrl(textWithoutEllipsis(link));
    }

    function processLink(link) {
        if (!TCO.test(link.href)) return;
        const realUrl = extractRealUrl(link);
        if (!realUrl) return;
        link.dataset.realUrl = realUrl;
        link.href = realUrl;
    }

    function processAll() {
        document.querySelectorAll('a[href^="https://t.co/"]').forEach(processLink);
    }

    function getRealUrl(link) {
        if (TCO.test(link.href)) processLink(link);
        const url = link.dataset.realUrl;
        return url && link.href === url ? url : null;
    }

    // Process links added while scrolling, at most once per frame
    let scheduled = false;
    new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
            scheduled = false;
            processAll();
        });
    }).observe(document.body, { childList: true, subtree: true });
    processAll();

    // Fix href again on hover in case X re-rendered the link back to t.co
    document.addEventListener('mouseover', (e) => {
        const link = e.target.closest?.('a[href]');
        if (link) processLink(link);
    }, true);

    // Open the link ourselves so X's own click handler cannot swap the URL.
    // Middle click and Ctrl/Cmd+click open the tab in the background.
    function onClick(e) {
        if (e.button !== 0 && e.button !== 1) return;
        const link = e.target.closest?.('a[href]');
        if (!link) return;
        const url = getRealUrl(link);
        if (!url) return;

        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        const background = e.button === 1 || e.ctrlKey || e.metaKey;
        GM_openInTab(url, { active: !background, insert: true, setParent: true });
    }

    window.addEventListener('click', onClick, true);
    window.addEventListener('auxclick', onClick, true);
})();
