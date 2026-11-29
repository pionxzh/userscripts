// ==UserScript==
// @name         AI Chat TOC
// @namespace    pionxzh
// @version      1.3.0
// @author       pionxzh
// @description  Floating Table of Contents for ChatGPT and Gemini
// @license      MIT
// @match        https://chatgpt.com/*
// @match        https://gemini.google.com/*
// @require      https://cdnjs.cloudflare.com/ajax/libs/sentinel-js/0.0.7/sentinel.min.js
// @run-at       document-idle
// ==/UserScript==

(function(sentinel_js) {
	"use strict";
	var __create = Object.create;
	var __defProp = Object.defineProperty;
	var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
	var __getOwnPropNames = Object.getOwnPropertyNames;
	var __getProtoOf = Object.getPrototypeOf;
	var __hasOwnProp = Object.prototype.hasOwnProperty;
	var __copyProps = (to, from, except, desc) => {
		if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
			key = keys[i];
			if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
				get: ((k) => from[k]).bind(null, key),
				enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
			});
		}
		return to;
	};
	var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
		value: mod,
		enumerable: true
	}) : target, mod));
	sentinel_js = __toESM(sentinel_js);
	var s = new Set();
	var _css = async (t) => {
		if (s.has(t)) return;
		s.add(t);
		((css) => {
			const style = document.createElement("style");
			style.id = "ai-toc-styles";
			style.textContent = css;
			document.head.appendChild(style);
		})(t);
	};
	_css("@charset \"UTF-8\";\n#ai-toc-root {\n  position: fixed;\n  right: 0;\n  top: 50%;\n  transform: translateY(-50%);\n  z-index: 9999;\n  display: flex;\n  flex-direction: row;\n  align-items: center;\n  font-family: -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif;\n}\n\n/* ── Panel ──────────────────────────────────────────── */\n.ai-toc-panel {\n  position: absolute;\n  right: 100%;\n  top: 50%;\n  transform: translateY(-50%) translateX(8px);\n  opacity: 0;\n  pointer-events: none;\n  transition: opacity 0.15s ease, transform 0.15s ease;\n  background: #ffffff;\n  border-radius: 10px;\n  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.12), 0 1px 4px rgba(0, 0, 0, 0.08);\n  padding: 6px 4px;\n  max-width: 260px;\n  min-width: 160px;\n  max-height: 60vh;\n  overflow-y: auto;\n  overflow-x: hidden;\n  scrollbar-width: thin;\n  scrollbar-color: rgba(0, 0, 0, 0.15) transparent;\n}\n.ai-toc-panel::-webkit-scrollbar {\n  width: 4px;\n}\n.ai-toc-panel::-webkit-scrollbar-thumb {\n  background: rgba(0, 0, 0, 0.15);\n  border-radius: 2px;\n}\n.ai-toc-panel.open {\n  opacity: 1;\n  pointer-events: auto;\n  transform: translateY(-50%) translateX(0);\n}\n\n/* ── Track (dashes) ─────────────────────────────────── */\n.ai-toc-track {\n  display: flex;\n  flex-direction: column;\n  align-items: flex-end;\n  gap: 10px;\n  padding: 10px 6px 10px 4px;\n  cursor: pointer;\n}\n\n.ai-toc-dash {\n  width: 20px;\n  height: 3px;\n  border-radius: 2px;\n  background: rgba(0, 0, 0, 0.18);\n  transition: background 0.2s, width 0.2s;\n  flex-shrink: 0;\n}\n.ai-toc-dash.active {\n  background: #2563eb;\n  width: 24px;\n}\n\n/* ── Items ──────────────────────────────────────────── */\n.ai-toc-item {\n  display: flex;\n  align-items: center;\n  padding: 5px 12px;\n  border-radius: 6px;\n  cursor: pointer;\n  min-height: 28px;\n  transition: background 0.1s;\n}\n.ai-toc-item:hover {\n  background: rgba(0, 0, 0, 0.05);\n}\n\n.ai-toc-text {\n  font-size: 13px;\n  color: #374151;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  max-width: 220px;\n  line-height: 1.4;\n  transition: color 0.2s;\n}\n\n.ai-toc-item.active .ai-toc-text {\n  color: #2563eb;\n  font-weight: 500;\n}\n\n.ai-toc-item:hover .ai-toc-text {\n  color: #111827;\n}\n\n/* ── Dark mode ──────────────────────────────────────── */\n#ai-toc-root.ai-toc-dark .ai-toc-panel {\n  background: #1e1e1e;\n  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4), 0 1px 4px rgba(0, 0, 0, 0.3);\n}\n#ai-toc-root.ai-toc-dark .ai-toc-panel::-webkit-scrollbar-thumb {\n  background: rgba(255, 255, 255, 0.15);\n}\n#ai-toc-root.ai-toc-dark .ai-toc-dash {\n  background: rgba(255, 255, 255, 0.25);\n}\n#ai-toc-root.ai-toc-dark .ai-toc-dash.active {\n  background: #3b82f6;\n}\n#ai-toc-root.ai-toc-dark .ai-toc-text {\n  color: #d1d5db;\n}\n#ai-toc-root.ai-toc-dark .ai-toc-item.active .ai-toc-text {\n  color: #3b82f6;\n}\n#ai-toc-root.ai-toc-dark .ai-toc-item:hover {\n  background: rgba(255, 255, 255, 0.07);\n}\n#ai-toc-root.ai-toc-dark .ai-toc-item:hover .ai-toc-text {\n  color: #f3f4f6;\n}");
	var SITE_CONFIGS = {
		"chatgpt.com": {
			userMessageSelector: "[data-message-author-role=\"user\"]",
			textExtractor: (el) => {
				return (el.querySelector(".whitespace-pre-wrap") || el).textContent?.trim() ?? "";
			},
			darkModeDetector: () => document.documentElement.classList.contains("dark"),
			darkModeObserveTarget: () => document.documentElement
		},
		"gemini.google.com": {
			userMessageSelector: "user-query",
			textExtractor: (el) => {
				const line = el.querySelector(".query-text-line");
				if (line) return line.textContent?.trim() ?? "";
				const qt = el.querySelector(".query-text");
				if (qt) {
					const hidden = qt.querySelector(".cdk-visually-hidden");
					return (qt.textContent ?? "").replace(hidden?.textContent ?? "", "").trim();
				}
				return el.textContent?.trim() ?? "";
			},
			darkModeDetector: () => document.body.classList.contains("dark-theme"),
			darkModeObserveTarget: () => document.body
		}
	};
	var AIChatTOC = class {
		config;
		items = [];
		activeIndex = -1;
		root;
		track;
		panel;
		darkModeObserver = null;
		scrollObserver = null;
		guardObserver = null;
		scanTimer;
		hideTimer;
		constructor(config) {
			this.config = config;
			this.createUI();
			this.setupDarkModeObserver();
			this.setupSentinel();
		}
		setupSentinel() {
			sentinel_js.default.on(this.config.userMessageSelector, () => {
				clearTimeout(this.scanTimer);
				this.scanTimer = setTimeout(() => this.scanMessages(), 200);
			});
		}
		setupHover() {
			const show = () => {
				clearTimeout(this.hideTimer);
				this.panel.classList.add("open");
			};
			const hide = () => {
				this.hideTimer = setTimeout(() => this.panel.classList.remove("open"), 120);
			};
			this.track.addEventListener("mouseenter", show);
			this.track.addEventListener("mouseleave", hide);
			this.panel.addEventListener("mouseenter", show);
			this.panel.addEventListener("mouseleave", hide);
		}
		createUI() {
			const root = document.createElement("div");
			root.id = "ai-toc-root";
			this.panel = document.createElement("div");
			this.panel.className = "ai-toc-panel";
			this.track = document.createElement("div");
			this.track.className = "ai-toc-track";
			root.appendChild(this.panel);
			root.appendChild(this.track);
			document.body.appendChild(root);
			let healCount = 0;
			this.guardObserver = new MutationObserver((mutations) => {
				for (const m of mutations) if (Array.from(m.removedNodes).includes(root) && healCount < 5) {
					healCount++;
					document.body.appendChild(root);
					this.renderTOC();
					this.setupScrollObserver();
				}
			});
			this.guardObserver.observe(document.body, { childList: true });
			this.root = root;
			this.updateDarkMode();
			this.setupHover();
		}
		scanMessages() {
			const els = Array.from(document.querySelectorAll(this.config.userMessageSelector));
			if (els.length === 0) return;
			this.items = els.map((el) => ({
				el,
				text: this.config.textExtractor(el)
			}));
			this.renderTOC();
			this.setupScrollObserver();
		}
		renderTOC() {
			const panelScrollTop = this.panel.scrollTop;
			this.track.replaceChildren();
			this.panel.replaceChildren();
			this.items.forEach((item, i) => {
				const dash = document.createElement("div");
				dash.className = `ai-toc-dash${i === this.activeIndex ? " active" : ""}`;
				dash.addEventListener("click", () => this.scrollToItem(i));
				this.track.appendChild(dash);
				const panelItem = document.createElement("div");
				panelItem.className = `ai-toc-item${i === this.activeIndex ? " active" : ""}`;
				panelItem.addEventListener("click", () => this.scrollToItem(i));
				const text = document.createElement("span");
				text.className = "ai-toc-text";
				text.textContent = item.text || `Message ${i + 1}`;
				text.title = item.text.length > 200 ? `${item.text.slice(0, 200)}…` : item.text;
				panelItem.appendChild(text);
				this.panel.appendChild(panelItem);
			});
			this.panel.scrollTop = panelScrollTop;
		}
		setActive(index) {
			if (index === this.activeIndex) return;
			this.activeIndex = index;
			const dashes = this.track.querySelectorAll(".ai-toc-dash");
			const panelItems = this.panel.querySelectorAll(".ai-toc-item");
			dashes.forEach((el, i) => el.classList.toggle("active", i === index));
			panelItems.forEach((el, i) => el.classList.toggle("active", i === index));
			panelItems[index]?.scrollIntoView({ block: "nearest" });
		}
		scrollToItem(index) {
			this.items[index]?.el.scrollIntoView({
				behavior: "smooth",
				block: "start"
			});
		}
		setupScrollObserver() {
			this.scrollObserver?.disconnect();
			const visibilityMap = new Map();
			this.scrollObserver = new IntersectionObserver((entries) => {
				entries.forEach((entry) => visibilityMap.set(entry.target, entry));
				let activeIdx = -1;
				this.items.forEach((item, i) => {
					const entry = visibilityMap.get(item.el);
					if (!entry) return;
					if (entry.boundingClientRect.top <= 80) activeIdx = i;
				});
				if (activeIdx >= 0) this.setActive(activeIdx);
				else if (this.items.length > 0) this.setActive(0);
			}, {
				root: null,
				threshold: [
					0,
					.1,
					.5,
					1
				],
				rootMargin: "0px 0px -20% 0px"
			});
			this.items.forEach((item) => this.scrollObserver.observe(item.el));
		}
		updateDarkMode() {
			this.root.classList.toggle("ai-toc-dark", this.config.darkModeDetector());
		}
		setupDarkModeObserver() {
			const target = this.config.darkModeObserveTarget();
			if (!target) return;
			this.darkModeObserver = new MutationObserver(() => this.updateDarkMode());
			this.darkModeObserver.observe(target, {
				attributes: true,
				attributeFilter: ["class"]
			});
		}
		destroy() {
			sentinel_js.default.off(this.config.userMessageSelector);
			this.guardObserver?.disconnect();
			this.darkModeObserver?.disconnect();
			this.scrollObserver?.disconnect();
			clearTimeout(this.scanTimer);
			clearTimeout(this.hideTimer);
			this.root.remove();
		}
	};
	var tocInstance = null;
	function startOrReset() {
		tocInstance?.destroy();
		tocInstance = null;
		document.getElementById("ai-toc-root")?.remove();
		const hostname = location.hostname;
		const configKey = Object.keys(SITE_CONFIGS).find((key) => hostname.includes(key));
		if (!configKey) return;
		tocInstance = new AIChatTOC(SITE_CONFIGS[configKey]);
	}
	if (!window.__aiTocRunning) {
		window.__aiTocRunning = true;
		let navTimer;
		const scheduleReset = () => {
			clearTimeout(navTimer);
			navTimer = setTimeout(startOrReset, 800);
		};
		if (!history.__aiTocPatched) {
			history.__aiTocPatched = true;
			const origPush = history.pushState.bind(history);
			history.pushState = (...args) => {
				origPush(...args);
				scheduleReset();
			};
			window.addEventListener("popstate", scheduleReset);
		}
		startOrReset();
	}
})(sentinel);
