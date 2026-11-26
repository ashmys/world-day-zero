const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = "/home/z/my-project/work/unknown-world";
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".ttf": "font/ttf" };
const server = http.createServer((req, res) => {
  var url = req.url.split("?")[0];
  if (url == "/") url = "/index.html";
  fs.readFile(path.join(ROOT, decodeURIComponent(url)), (err, data) => {
    if (err) { console.log("[404] " + url); res.writeHead(404); res.end("nope"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(url)] || "application/octet-stream" });
    res.end(data);
  });
});

(async () => {
  await new Promise((res) => server.listen(8954, res));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on("pageerror", (ev) => console.log("PAGEERROR: " + ev.message));
  page.on("console", (msg) => { if (msg.type() == "error" || msg.type() == "warning") console.log("CONSOLE: " + msg.text().slice(0, 200)); });
  page.on("requestfailed", (req) => console.log("REQFAIL: " + req.url()));
  await page.goto("http://127.0.0.1:8954/index.html");
  await page.waitForTimeout(2500);
  var state = await page.evaluate(() => ({
    has_icons: typeof ICON_LIST != "undefined",
    has_state: typeof STATE != "undefined",
    scripts: document.querySelectorAll("script").length,
  })).catch((e) => console.log("EVAL FAIL: " + e.message.split("\n")[0]));
  console.log("[state] " + JSON.stringify(state));
  await browser.close();
  server.close();
  process.exit(0);
})();
