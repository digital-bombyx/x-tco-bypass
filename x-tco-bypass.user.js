// ==UserScript==
// @name         Bypass t.co on X
// @namespace    https://github.com/digital-bombyx/x-tco-bypass
// @version      1.5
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
// @grant        GM_xmlhttpRequest
// @connect      t.co
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    const TCO = /^https?:\/\/t\.co\//i;
    const ELLIPSIS = '…';

    function toUrl(text) {
        text = (text || '').trim();
        if (!text || /\s/.test(text) || !text.includes('.') || text.includes(ELLIPSIS)) return null;
        if (!/^https?:\/\//i.test(text)) text = 'https://' + text;
        try {
            const url = new URL(text);
            return /^https?:$/.test(url.protocol) ? url.href : null;
        } catch {
            return null;
        }
    }

    function isEllipsis(node) {
        return !!node && node.nodeType === Node.ELEMENT_NODE && node.textContent.trim() === ELLIPSIS;
    }

    // A hidden span that carries the part of the URL cut from the visible text
    function isHiddenPart(node) {
        return !!node && node.nodeType === Node.ELEMENT_NODE
            && node.getAttribute('aria-hidden') === 'true' && !!node.textContent.trim();
    }

    // Link text without the decorative "…" spans. X splits a long URL into a
    // hidden part, the visible part and a separate "…" span, either at the end
    // ("https://" hidden, visible, rest hidden, "…") or at the start ("…",
    // beginning hidden, visible end). The "…" only marks a full URL when the
    // hidden part sits right next to it; otherwise the text is really
    // truncated and null is returned.
    function textWithoutEllipsis(link) {
        let text = link.textContent.trim();
        const spans = link.querySelectorAll('span');

        if (text.endsWith(ELLIPSIS)) {
            const last = spans[spans.length - 1];
            if (!isEllipsis(last) || !isHiddenPart(last.previousSibling)) return null;
            text = text.slice(0, -ELLIPSIS.length);
        }
        if (text.startsWith(ELLIPSIS)) {
            const first = spans[0];
            if (!isEllipsis(first) || !isHiddenPart(first.nextSibling)) return null;
            text = text.slice(ELLIPSIS.length);
        }
        return text.trim();
    }

    // Full URL: from the title attribute (older X markup), then from the link text
    function extractRealUrl(link) {
        const fromTitle = toUrl(link.getAttribute('title'));
        if (fromTitle) return fromTitle;
        return toUrl(textWithoutEllipsis(link));
    }

    function setRealUrl(link, realUrl) {
        link.dataset.realUrl = realUrl;
        link.href = realUrl;
    }

    function processLink(link) {
        if (!TCO.test(link.href)) return;
        const realUrl = extractRealUrl(link) || resolved.get(link.href);
        if (realUrl) setRealUrl(link, realUrl);
    }

    function processAll() {
        document.querySelectorAll('a[href^="https://t.co/"]').forEach(processLink);
    }

    // Links whose text is really truncated keep no full URL in the page. t.co
    // answers a browser with a page that has the target URL in a meta refresh
    // and in its <title> (or with a plain redirect), so ask t.co itself,
    // without cookies. Results and requests in flight are cached by t.co URL.
    const resolved = new Map();
    const pending = new Map();

    function parseTcoPage(html) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const refresh = doc.querySelector('meta[http-equiv="refresh" i]')?.getAttribute('content') || '';
        const match = refresh.match(/url=(.+)$/i);
        return toUrl(match && match[1]) || toUrl(doc.title);
    }

    function resolveTco(tco) {
        if (resolved.has(tco)) return Promise.resolve(resolved.get(tco));
        if (pending.has(tco)) return pending.get(tco);
        const promise = new Promise((resolve) => {
            GM_xmlhttpRequest({
                method: 'GET',
                url: tco,
                anonymous: true,
                redirect: 'manual',
                timeout: 10000,
                onload: (r) => {
                    let url = null;
                    const location = (r.responseHeaders || '').match(/^location:\s*(\S+)/im);
                    if (location) url = toUrl(location[1]);
                    if (!url && r.finalUrl && !TCO.test(r.finalUrl)) url = toUrl(r.finalUrl);
                    if (!url && r.responseText) url = parseTcoPage(r.responseText);
                    resolve(url);
                },
                onerror: () => resolve(null),
                ontimeout: () => resolve(null),
            });
        }).then((url) => {
            pending.delete(tco);
            if (url) resolved.set(tco, url);
            return url;
        });
        pending.set(tco, promise);
        return promise;
    }

    async function resolveLink(link) {
        const tco = link.href;
        const url = await resolveTco(tco);
        if (url && link.href === tco) setRealUrl(link, url);
        return url;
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

    // On hover fix href again in case X re-rendered the link back to t.co,
    // and ask t.co about links whose text is really truncated
    document.addEventListener('mouseover', (e) => {
        const link = e.target.closest?.('a[href]');
        if (!link) return;
        processLink(link);
        if (TCO.test(link.href)) resolveLink(link);
    }, true);

    // Open the link ourselves so X's own click handler cannot swap the URL.
    // Middle click and Ctrl/Cmd+click open the tab in the background.
    function onClick(e) {
        if (e.button !== 0 && e.button !== 1) return;
        const link = e.target.closest?.('a[href]');
        if (!link) return;
        processLink(link);
        const known = !!link.dataset.realUrl && link.href === link.dataset.realUrl;
        if (!known && !TCO.test(link.href)) return;

        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        const background = e.button === 1 || e.ctrlKey || e.metaKey;
        const open = (url) => GM_openInTab(url, { active: !background, insert: true, setParent: true });
        if (known) {
            open(link.href);
        } else {
            // Not resolved yet: ask t.co, fall back to the t.co link itself
            const tco = link.href;
            resolveLink(link).then((url) => open(url || tco));
        }
    }

    window.addEventListener('click', onClick, true);
    window.addEventListener('auxclick', onClick, true);
})();
