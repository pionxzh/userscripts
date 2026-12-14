// ==UserScript==
// @name               X Cleaner
// @name:zh-TW         X Cleaner
// @name:zh-CN         X Cleaner
// @namespace          pionxzh
// @version            0.3.1
// @author             pionxzh
// @description        Remove ads from the X (Twitter) timeline, including promoted posts without an "Ad" label
// @description:zh-TW  移除 X (Twitter) 時間軸廣告，包含沒有標示「廣告」的推廣貼文
// @description:zh-CN  移除 X (Twitter) 时间轴广告，包含没有标示「广告」的推广贴文
// @license            MIT
// @match              https://x.com/*
// @match              https://twitter.com/*
// @run-at             document-start
// ==/UserScript==

(function() {
	"use strict";
	var NEW_HEADER = "[class*=\"@container/post\"]";
	var NEW_AD_ROW = `main ul > li:has([role="link"][data-href*="/status/"] > article ${NEW_HEADER}):not(:has(${NEW_HEADER} a[href*="/status/"]))`;
	var css = `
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
[data-testid="cellInnerDiv"]:has(article[data-testid="tweet"]):not(:has(time)) {
    display: none !important;
}
`;
	function injectStyle() {
		if (document.getElementById("x-cleaner")) return;
		const style = document.createElement("style");
		style.id = "x-cleaner";
		style.textContent = css;
		(document.head || document.documentElement).appendChild(style);
	}
	if (document.documentElement) injectStyle();
	else {
		const observer = new MutationObserver(() => {
			if (!document.documentElement) return;
			observer.disconnect();
			injectStyle();
		});
		observer.observe(document, { childList: true });
	}
})();
