const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = require("path").join(__dirname, "..", "..");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };
const server = http.createServer((req, res) => {
        let url_p = req.url.split("?")[0];
        if (url_p == "/") url_p = "/index.html";
        fs.readFile(path.join(ROOT, decodeURIComponent(url_p)), (err2, d) => {
                if (err2) { res.writeHead(404); res.end("nope"); return; }
                res.writeHead(200, { "Content-Type": MIME[path.extname(url_p)] || "text/plain" });
                res.end(d);
        });
});

(async () => {
        await new Promise((r) => server.listen(8953, r));
        const browser = await chromium.launch();
        const ctx = await browser.newContext({
                viewport: { width: 900, height: 760 },
                hasTouch: true,
                isMobile: true,
        });
        const page = await ctx.newPage();
        const errors = [];
        page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
        page.on("console", (msg) => {
                if (msg.type() == "error") errors.push("console: " + msg.text());
        });
        await page.goto("http://127.0.0.1:8953/index.html");
        await page.waitForTimeout(900);
        await page.evaluate(() => {
                mods_load();
                build_pools();
                start_run({ mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "sword", race: "human", seed: "qmap-touch-1", dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 } });
        });
        await page.waitForTimeout(500);
        const cdp = await ctx.newCDPSession(page);
        const touch = async (type, points) => {
                await cdp.send("Input.dispatchTouchEvent", {
                        type,
                        touchPoints: points.map((tp, i) => ({ x: tp[0], y: tp[1], id: tp[2] == null ? i : tp[2] })),
                });
        };
        const mapv = () => page.evaluate(() => ({ x: REN.mapv.x, y: REN.mapv.y, sc: REN.mapv.sc }));
        await page.evaluate(() => panel_sheet("quests"));
        await page.waitForTimeout(400);
        const box = await page.evaluate(() => {
                var cv = MAP_TAB.cv;
                var box = cv.getBoundingClientRect();
                return { x: box.left, y: box.top, w: box.width, h: box.height, connected: cv.isConnected };
        });
        console.log("quest map box:", JSON.stringify(box));
        if (!box.connected) { console.log("MAPTAB FAIL: canvas not connected"); process.exit(1); }
        const v0 = await mapv();
        const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
        await touch("touchStart", [[cx - 30, cy, 11], [cx + 30, cy, 12]]);
        await touch("touchMove", [[cx - 50, cy - 25, 11], [cx + 10, cy - 25, 12]]);
        await touch("touchMove", [[cx - 70, cy - 50, 11], [cx - 10, cy - 50, 12]]);
        await touch("touchEnd", [[cx - 70, cy - 50, 11], [cx - 10, cy - 50, 12]]);
        await page.waitForTimeout(250);
        const v1 = await mapv();
        const dx = v1.x - v0.x, dy = v1.y - v0.y;
        console.log("two-finger pan:", JSON.stringify({ dx: Math.round(dx * 10) / 10, dy: Math.round(dy * 10) / 10, dsc: Math.round((v1.sc - v0.sc) * 100) / 100 }));
        const pan_ok = (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) && Math.abs(v1.sc - v0.sc) < 0.35;
        const pinch0 = await page.evaluate(() => {
                REN.mapv.sc = 1.2;
                return REN.mapv.sc;
        });
        await touch("touchStart", [[cx - 40, cy, 21], [cx + 40, cy, 22]]);
        await touch("touchMove", [[cx - 30, cy, 21], [cx + 30, cy, 22]]);
        await touch("touchMove", [[cx - 18, cy, 21], [cx + 18, cy, 22]]);
        await touch("touchEnd", [[cx - 18, cy, 21], [cx + 18, cy, 22]]);
        await page.waitForTimeout(250);
        const v2 = await mapv();
        console.log("pinch zoom:", JSON.stringify({ from: pinch0, to: v2.sc }));
        const zoom_ok = v2.sc < pinch0 - 0.02;
        const pick = await page.evaluate(() => {
                var row = document.querySelector(".qmaprow");
                if (!row) return null;
                row.click();
                return { picked: !!UI.qmap_pick, mx: REN.mapv.x, my: REN.mapv.y, follow: REN.mapv.follow };
        });
        await page.waitForTimeout(200);
        console.log("objective pick:", JSON.stringify(pick));
        const pick_ok = pick && pick.picked && pick.follow === false;
        await touch("touchStart", [[cx - 30, cy, 31], [cx + 30, cy, 32]]);
        await touch("touchMove", [[cx - 30, cy + 40, 31], [cx + 30, cy + 40, 32]]);
        await touch("touchEnd", [[cx - 30, cy + 40, 31], [cx + 30, cy + 40, 32]]);
        await page.waitForTimeout(250);
        const v3 = await mapv();
        const pan2_ok = Math.abs(v3.y - v2.y) > 0.5;
        console.log("two-finger pan after pick:", JSON.stringify({ dy: Math.round((v3.y - v2.y) * 10) / 10 }));
        console.log("errors:", errors.length ? errors.slice(0, 5) : "none");
        const ok_all = pan_ok && zoom_ok && pick_ok && pan2_ok && !errors.length;
        console.log(ok_all ? "QMAP TOUCH OK" : "QMAP TOUCH FAIL " + JSON.stringify({ pan_ok, zoom_ok, pick_ok, pan2_ok }));
        await browser.close();
        server.close();
        process.exit(ok_all ? 0 : 1);
})();
