// ==UserScript==
// @name               Bilibili 字幕下載
// @name:zh-CN         Bilibili 字幕下载
// @namespace          pionxzh
// @version            0.2.1
// @author             pionxzh
// @description        一鍵下載 B 站影片字幕，支援 CC 字幕與 AI 字幕
// @description:zh-CN  一键下载 B 站视频字幕，支持 CC 字幕与 AI 字幕
// @license            MIT
// @match              https://www.bilibili.com/video/*
// @match              https://www.bilibili.com/*/video/*
// @match              https://www.bilibili.com/list/*
// @grant              GM_addStyle
// @run-at             document-end
// ==/UserScript==

(function() {
	"use strict";
	var s = new Set();
	var _css = async (t) => {
		if (s.has(t)) return;
		s.add(t);
		((c) => {
			if (typeof GM_addStyle === "function") GM_addStyle(c);
			else (document.head || document.documentElement).appendChild(document.createElement("style")).append(c);
		})(t);
	};
	var S = [
		[
			7,
			12,
			17,
			22
		],
		[
			5,
			9,
			14,
			20
		],
		[
			4,
			11,
			16,
			23
		],
		[
			6,
			10,
			15,
			21
		]
	].flatMap((row) => [
		...row,
		...row,
		...row,
		...row
	]);
	var K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0);
	var rotl = (x, c) => x << c | x >>> 32 - c;
	function md5(input) {
		const bytes = new TextEncoder().encode(input);
		const len = bytes.length;
		const words = new Int32Array(((len + 8 >>> 6) + 1) * 16);
		for (let i = 0; i < len; i++) words[i >> 2] |= bytes[i] << i % 4 * 8;
		words[len >> 2] |= 128 << len % 4 * 8;
		words[words.length - 2] = len * 8;
		words[words.length - 1] = Math.floor(len / 536870912);
		let a0 = 1732584193;
		let b0 = -271733879;
		let c0 = -1732584194;
		let d0 = 271733878;
		for (let blk = 0; blk < words.length; blk += 16) {
			let a = a0;
			let b = b0;
			let c = c0;
			let d = d0;
			for (let i = 0; i < 64; i++) {
				let f;
				let g;
				if (i < 16) {
					f = b & c | ~b & d;
					g = i;
				} else if (i < 32) {
					f = d & b | ~d & c;
					g = (5 * i + 1) % 16;
				} else if (i < 48) {
					f = b ^ c ^ d;
					g = (3 * i + 5) % 16;
				} else {
					f = c ^ (b | ~d);
					g = 7 * i % 16;
				}
				const next = d;
				d = c;
				c = b;
				b = b + rotl(a + f + K[i] + words[blk + g] | 0, S[i]) | 0;
				a = next;
			}
			a0 = a0 + a | 0;
			b0 = b0 + b | 0;
			c0 = c0 + c | 0;
			d0 = d0 + d | 0;
		}
		let hex = "";
		for (const v of [
			a0,
			b0,
			c0,
			d0
		]) for (let i = 0; i < 4; i++) hex += (v >>> i * 8 & 255).toString(16).padStart(2, "0");
		return hex;
	}
	_css(".bsd-ctrl {\n  position: relative;\n  width: 36px;\n  height: 22px;\n  color: rgba(255, 255, 255, 0.8);\n  cursor: pointer;\n}\n.bsd-ctrl:hover {\n  color: #fff;\n}\n\n.bsd-icon {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  width: 100%;\n  height: 100%;\n}\n\n.bsd-panel {\n  position: absolute;\n  bottom: 41px;\n  left: 50%;\n  min-width: 280px;\n  max-width: 420px;\n  max-height: 50vh;\n  overflow-y: auto;\n  padding: 8px 12px;\n  border-radius: 2px;\n  background: rgba(20, 20, 20, 0.9);\n  color: rgba(255, 255, 255, 0.9);\n  font-size: 13px;\n  line-height: 1.5;\n  text-align: left;\n  text-autospace: normal;\n  white-space: normal;\n  transform: translateX(-50%);\n  cursor: default;\n}\n.bsd-panel[hidden] {\n  display: none;\n}\n\n.bsd-title {\n  margin-bottom: 4px;\n  font-weight: 600;\n  word-break: break-all;\n}\n\n.bsd-row {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  padding: 4px 0;\n}\n\n.bsd-lang {\n  flex: 1;\n  white-space: nowrap;\n}\n\n.bsd-note {\n  color: rgba(255, 255, 255, 0.5);\n}\n\n.bsd-action {\n  padding: 1px 8px;\n  border: 1px solid rgba(255, 255, 255, 0.4);\n  border-radius: 2px;\n  background: transparent;\n  color: inherit;\n  font: inherit;\n  line-height: 20px;\n  cursor: pointer;\n}\n.bsd-action:hover:not(:disabled) {\n  border-color: #00aeec;\n  background: #00aeec;\n  color: #fff;\n}\n.bsd-action:disabled {\n  cursor: default;\n  opacity: 0.6;\n}");
	var LOG = "[bili-subtitle]";
	var API = "https://api.bilibili.com";
	async function getJson(url) {
		const res = await fetch(url, { credentials: "include" });
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		const json = await res.json();
		if (json.code !== 0) throw new Error(`${json.message} (${json.code})`);
		return json.data;
	}
	var MIXIN_KEY_ENC_TAB = [
		46,
		47,
		18,
		2,
		53,
		8,
		23,
		32,
		15,
		50,
		10,
		31,
		58,
		3,
		45,
		35,
		27,
		43,
		5,
		49,
		33,
		9,
		42,
		19,
		29,
		28,
		14,
		39,
		12,
		38,
		41,
		13,
		37,
		48,
		7,
		16,
		24,
		55,
		40,
		61,
		26,
		17,
		0,
		1,
		60,
		51,
		30,
		4,
		22,
		25,
		54,
		21,
		56,
		59,
		6,
		63,
		57,
		62,
		11,
		36,
		20,
		34,
		44,
		52
	];
	async function getNav() {
		return (await (await fetch(`${API}/x/web-interface/nav`, { credentials: "include" })).json()).data;
	}
	var keyOf = (url) => url.slice(url.lastIndexOf("/") + 1).split(".")[0];
	function signWbi(params, nav) {
		const raw = keyOf(nav.wbi_img.img_url) + keyOf(nav.wbi_img.sub_url);
		const mixinKey = MIXIN_KEY_ENC_TAB.map((i) => raw[i]).join("").slice(0, 32);
		const all = {
			...params,
			wts: Math.round(Date.now() / 1e3)
		};
		const query = Object.keys(all).sort().map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String(all[k]).replace(/[!'()*]/g, ""))}`).join("&");
		return `${query}&w_rid=${md5(query + mixinKey)}`;
	}
	function currentIds() {
		const url = new URL(location.href);
		const id = url.pathname.match(/\/video\/(BV\w+|av\d+)/i)?.[1] ?? url.searchParams.get("bvid");
		if (!id) return null;
		const p = Number.parseInt(url.searchParams.get("p") ?? "1", 10);
		return {
			id,
			p: Number.isNaN(p) ? 1 : p
		};
	}
	async function getVideo(id) {
		return getJson(`${API}/x/web-interface/view?${/^av/i.test(id) ? `aid=${id.slice(2)}` : `bvid=${id}`}`);
	}
	async function getTracks(aid, cid, nav) {
		return (await getJson(`${API}/x/player/wbi/v2?${signWbi({
			aid,
			cid
		}, nav)}`)).subtitle?.subtitles ?? [];
	}
	async function getSubtitleFile(url) {
		const res = await fetch(url.startsWith("//") ? `https:${url}` : url);
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		return await res.json();
	}
	var getCues = async (url) => (await getSubtitleFile(url)).body;
	var MENU_ITEM = ".bpx-player-ctrl-subtitle-language-item";
	var videoKey = () => {
		const ids = currentIds();
		return ids ? `${ids.id}?p=${ids.p}` : "";
	};
	var playerFiles = [];
	new PerformanceObserver((list) => {
		for (const { name } of list.getEntries()) if (/\/bfs\/(?:ai_)?subtitle\//.test(name) && !playerFiles.some((f) => f.url === name)) playerFiles.push({
			key: videoKey(),
			url: name
		});
	}).observe({
		type: "resource",
		buffered: true
	});
	function getMenuTracks() {
		const tracks = new Map();
		for (const item of Array.from(document.querySelectorAll(`${MENU_ITEM}[data-lan]`))) {
			const lan = item.dataset.lan;
			if (lan && !tracks.has(lan)) tracks.set(lan, {
				lan,
				lan_doc: item.textContent?.trim() || lan
			});
		}
		return [...tracks.values()];
	}
	async function readFromPlayer(lan) {
		const key = videoKey();
		const item = document.querySelector(`${MENU_ITEM}[data-lan="${lan}"]`);
		if (!item) throw new Error(`no ${lan} in the player menu`);
		const previous = document.querySelector(`${MENU_ITEM}.bpx-state-active`) ?? document.querySelector(".bpx-player-ctrl-subtitle-close-switch");
		const checked = new Set();
		if (previous !== item) item.click();
		try {
			for (const deadline = Date.now() + 1e4; Date.now() < deadline;) {
				for (const { url } of playerFiles.filter((f) => f.key === key && !checked.has(f.url))) {
					checked.add(url);
					const file = await getSubtitleFile(url);
					if (file.lang && file.lang === lan.replace(/^ai-/, "")) return file.body;
				}
				await new Promise((r) => setTimeout(r, 200));
			}
			throw new Error(`the player did not load ${lan}`);
		} finally {
			if (previous !== item && videoKey() === key) previous?.click();
		}
	}
	var playerQueue = Promise.resolve();
	function getCuesFromPlayer(lan) {
		const result = playerQueue.then(() => readFromPlayer(lan));
		playerQueue = result.catch(() => {});
		return result;
	}
	function srtTime(sec) {
		const ms = Math.round(sec * 1e3);
		const pad = (n, w = 2) => String(n).padStart(w, "0");
		return `${pad(Math.floor(ms / 36e5))}:${pad(Math.floor(ms / 6e4) % 60)}:${pad(Math.floor(ms / 1e3) % 60)},${pad(ms % 1e3, 3)}`;
	}
	var toSrt = (cues) => cues.map((c, i) => `${i + 1}\n${srtTime(c.from)} --> ${srtTime(c.to)}\n${c.content}\n`).join("\n");
	var toTxt = (cues) => `${cues.map((c) => c.content).join("\n")}\n`;
	function saveFile(name, text) {
		const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
		const a = document.createElement("a");
		a.href = url;
		a.download = name;
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(url), 1e4);
	}
	var safeName = (s) => s.replace(/[\\/:*?"<>|\r\n]+/g, "_").trim();
	function el(tag, cls, text = "") {
		const node = document.createElement(tag);
		node.className = cls;
		node.textContent = text;
		return node;
	}
	function actionButton(label, run) {
		const btn = el("button", "bsd-action", label);
		btn.type = "button";
		btn.addEventListener("click", async () => {
			btn.disabled = true;
			try {
				btn.textContent = await run();
			} catch (e) {
				console.error(LOG, e);
				btn.textContent = "失敗";
			}
			setTimeout(() => {
				btn.textContent = label;
				btn.disabled = false;
			}, 1500);
		});
		return btn;
	}
	function trackRow(track, baseName, fetchCues) {
		const row = el("div", "bsd-row");
		const name = track.ai_type || track.lan.startsWith("ai-") ? `${track.lan_doc}（AI）` : track.lan_doc;
		row.appendChild(el("span", "bsd-lang", name));
		if (!fetchCues) {
			row.appendChild(el("span", "bsd-note", "無下載網址"));
			return row;
		}
		let cues = null;
		const load = () => cues ??= fetchCues().catch((e) => {
			cues = null;
			throw e;
		});
		const file = `${baseName}.${track.lan}`;
		row.append(actionButton("SRT", async () => {
			saveFile(`${file}.srt`, toSrt(await load()));
			return "已下載";
		}), actionButton("TXT", async () => {
			saveFile(`${file}.txt`, toTxt(await load()));
			return "已下載";
		}), actionButton("複製", async () => {
			await navigator.clipboard.writeText(toTxt(await load()));
			return "已複製";
		}));
		return row;
	}
	async function fillPanel(panel) {
		panel.replaceChildren(el("div", "bsd-note", "載入中…"));
		const ids = currentIds();
		if (!ids) {
			panel.replaceChildren(el("div", "bsd-note", "這頁找不到影片 ID"));
			return;
		}
		try {
			const [video, nav] = await Promise.all([getVideo(ids.id), getNav()]);
			const page = video.pages.find((p) => p.page === ids.p) ?? video.pages[0];
			const tracks = await getTracks(video.aid, page.cid, nav);
			const menuTracks = tracks.length === 0 ? getMenuTracks() : [];
			const baseName = safeName(video.pages.length > 1 ? `${video.title} P${page.page} ${page.part}` : video.title);
			const nodes = [el("div", "bsd-title", baseName)];
			if (tracks.length === 0 && menuTracks.length === 0) nodes.push(el("div", "bsd-note", "這支影片沒有字幕"));
			for (const t of tracks) nodes.push(trackRow(t, baseName, t.subtitle_url ? () => getCues(t.subtitle_url) : null));
			for (const t of menuTracks) nodes.push(trackRow(t, baseName, () => getCuesFromPlayer(t.lan)));
			if (!nav.isLogin) nodes.push(el("div", "bsd-note", "未登入：B 站不提供字幕清單，請先登入"));
			panel.replaceChildren(...nodes);
		} catch (e) {
			console.error(LOG, e);
			panel.replaceChildren(el("div", "bsd-note", `讀取失敗：${e.message}`));
		}
	}
	var DOWNLOAD_ICON = "<svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 4v11m-5-5 5 5 5-5M5 20h14\"/></svg>";
	function createControl() {
		const ctrl = el("div", "bpx-player-ctrl-btn bsd-ctrl");
		ctrl.setAttribute("role", "button");
		ctrl.setAttribute("aria-label", "下載字幕");
		ctrl.title = "下載字幕";
		const icon = el("span", "bsd-icon");
		icon.innerHTML = DOWNLOAD_ICON;
		const panel = el("div", "bsd-panel");
		panel.hidden = true;
		icon.addEventListener("click", () => {
			panel.hidden = !panel.hidden;
			if (!panel.hidden) fillPanel(panel);
		});
		panel.addEventListener("click", (e) => e.stopPropagation());
		ctrl.append(icon, panel);
		return ctrl;
	}
	function syncControl() {
		const ctrl = document.querySelector(".bsd-ctrl");
		const subtitle = document.querySelector(".bpx-player-control-bottom-right .bpx-player-ctrl-subtitle");
		if (!subtitle) {
			ctrl?.remove();
			return;
		}
		if (subtitle.nextElementSibling === ctrl) return;
		ctrl?.remove();
		subtitle.after(createControl());
	}
	document.addEventListener("click", (e) => {
		const ctrl = document.querySelector(".bsd-ctrl");
		const panel = ctrl?.querySelector(".bsd-panel");
		if (ctrl && panel && !ctrl.contains(e.target)) panel.hidden = true;
	});
	var queued = false;
	new MutationObserver(() => {
		if (queued) return;
		queued = true;
		requestAnimationFrame(() => {
			queued = false;
			syncControl();
		});
	}).observe(document.documentElement, {
		childList: true,
		subtree: true
	});
	syncControl();
})();
