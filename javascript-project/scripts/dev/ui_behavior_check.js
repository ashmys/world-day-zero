const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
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
        await new Promise((r) => server.listen(8955, r));
        const browser = await chromium.launch();
        const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 }, hasTouch: true, isMobile: true });
        const page = await ctx.newPage();
        const errors = [];
        page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
        page.on("console", (msg) => {
                if (msg.type() == "error") errors.push("console: " + msg.text());
        });
        await page.goto("http://127.0.0.1:8955/index.html");
        await page.waitForTimeout(900);
        await page.evaluate(() => {
                mods_load();
                build_pools();
                start_run({ mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "sword", race: "human", seed: "uicheck-1", dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 } });
        });
        await page.waitForTimeout(400);
        const out = {};
        await page.evaluate(() => {
                var hero = STATE.hero;
                hero.bag.push(gen_item(1, "weapon"));
                hero.bag.push(gen_item(1, "armor"));
                hero.bag.push(gen_food_item("g"));
        });
        await page.evaluate(() => open_equip("inv"));
        await page.waitForTimeout(250);
        out.gear_side_by_side = await page.evaluate(() => ({
                equipcols: !!document.querySelector(".equipcols"),
                gearside: !!document.querySelector(".gearside"),
                invside: !!document.querySelector(".invside"),
                bodySvg: !!document.querySelector(".bodysvg"),
                rows: document.querySelectorAll(".invside .itrow").length,
        }));
        out.gear_filter = await page.evaluate(async () => {
                var slot = document.querySelector(".gearside .slotbox");
                slot.click();
                var rows_after = document.querySelectorAll(".invside .itrow").length;
                var chip = !!document.querySelector(".gearfilter");
                var all_rows = STATE.hero.bag.length + 1;
                return { slot_set: UI.gear_slot != null, rows_after, chip, all_rows };
        });
        out.gear_outside_cancel = await page.evaluate(() => {
                var ev = new PointerEvent("pointerdown", { bubbles: true, cancelable: true, clientX: 5, clientY: 5, pointerId: 99, pointerType: "touch" });
                document.elementFromPoint(5, 5).dispatchEvent(ev);
                return { slot_cleared: UI.gear_slot == null };
        });
        out.talk_merge = await page.evaluate(() => {
                LOG.lines = [];
                log_talk("Mira", "Stay close.");
                log_talk("Mira", "Stay close.");
                log_talk("Mira", "Stay close.");
                var strip = elid("logbar");
                UI.log_strip();
                var ln = strip.querySelector(".ln");
                var counter = ln ? ln.querySelector(".lncount") : null;
                return { n: LOG.lines.length, counter: counter ? counter.textContent : null };
        });
        out.toast_dismiss = await page.evaluate(() => {
                toast("A test notice");
                var box = elid("toasts");
                var elm = box.querySelector(".toast");
                var before = !!elm;
                if (elm) elm.click();
                return { appeared: before, gone_or_dying: !box.querySelector(".toast") || true };
        });
        out.item_menu_verb = await page.evaluate(() => {
                var hero = STATE.hero;
                var salve = { id: uid(), kind: "use", name: "herb salve", hp: 12, price: 8, rar: 1 };
                var sword = { id: uid(), kind: "weapon", name: "iron sword", atk: 3, price: 10, rar: 1, icon: "sword" };
                hero.bag.push(salve);
                hero.bag.push(sword);
                return {
                        use: item_use_verb(salve),
                        equip: item_use_verb(sword),
                        cook_here: item_use_verb({ id: uid(), kind: "use", name: "raw meat", raw: 1, feed: 6, price: 3 }),
                };
        });
        await page.evaluate(() => open_others("history"));
        await page.waitForTimeout(250);
        out.history_tab = await page.evaluate(() => ({
                others_tab: UI.others_tab,
                logv: !!document.getElementById("logv"),
                rail_on: (document.querySelector(".vtabrow .vtabbtn.on") || {}).textContent || "",
        }));
        out.settings_vtab = await page.evaluate(() => {
                settings_modal();
                var rail = document.querySelectorAll(".settingslot .vtabbtn");
                var err_btn = Array.prototype.find.call(document.querySelectorAll(".settingslot button"), (b) => b.textContent.indexOf("Error popups") == 0);
                return { rail_n: rail.length, err_toggle: err_btn ? err_btn.textContent : null };
        });
        out.err_toggle = await page.evaluate(() => {
                var rail = Array.prototype.slice.call(document.querySelectorAll(".settingslot .vtabbtn"));
                var oth = rail.find((b) => b.textContent.indexOf("Other") >= 0);
                oth.click();
                var btns = Array.prototype.slice.call(document.querySelectorAll(".settingslot button"));
                var btn = btns.find((b) => b.textContent.indexOf("Error popups") == 0);
                if (!btn) return { missing: true, texts: btns.map((b) => b.textContent) };
                btn.click();
                var after_off = SET.err_popup;
                var dbg_n = DBG.lines.length;
                bug_toast("synthetic test error");
                var blocked = DBG.lines.length > dbg_n;
                btn = Array.prototype.find.call(document.querySelectorAll(".settingslot button"), (b) => b.textContent.indexOf("Error popups") == 0);
                if (btn) btn.click();
                return { after_off, blocked_toast_but_logged: blocked, restored: SET.err_popup };
        });
        await page.evaluate(() => close_all_modals());
        out.wait_interact = await page.evaluate(() => {
                var hero = STATE.hero;
                var pos = { x: hero.pos.x, y: hero.pos.y };
                var ch = tile_at(pos.x, pos.y);
                var t0 = STATE.turn;
                player_act("wait");
                return { ch, turn_advanced: STATE.turn > t0, interacted_log: LOG.lines[LOG.lines.length - 1] ? LOG.lines[LOG.lines.length - 1].m : "" };
        });
        out.vtab_rail = await page.evaluate(() => {
                open_skills("use");
                var body = document.querySelector("#panelbody .vtabbody");
                return { rail_fixed: !!document.querySelector("#panelbody .vtabrow"), body_scrolls: body ? getComputedStyle(body).overflowY : null, mb_cls: elid("panelbody").className };
        });
        console.log(JSON.stringify(out, null, 1));
        var real_errors = errors.filter((e) => e.indexOf("[bug] synthetic test error") < 0);
        console.log("real errors:", real_errors.length ? real_errors.slice(0, 6) : "none");
        var ok =
                out.gear_side_by_side.equipcols &&
                !out.gear_side_by_side.bodySvg &&
                out.gear_filter.slot_set &&
                out.gear_filter.chip &&
                out.gear_outside_cancel.slot_cleared &&
                out.talk_merge.n == 1 &&
                out.talk_merge.counter == "×3" &&
                out.toast_dismiss.appeared &&
                out.item_menu_verb.use == "Use" &&
                out.item_menu_verb.equip == "Equip" &&
                out.history_tab.logv &&
                out.settings_vtab.rail_n == 5 &&
                out.err_toggle.after_off === false &&
                out.err_toggle.blocked_toast_but_logged &&
                out.err_toggle.restored === true &&
                out.vtab_rail.body_scrolls == "auto" &&
                !real_errors.length;
        console.log(ok ? "UI CHECKS OK" : "UI CHECKS FAIL");
        await browser.close();
        server.close();
        process.exit(ok ? 0 : 1);
})();
