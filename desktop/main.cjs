"use strict";
const { app, BrowserWindow, Menu, protocol, session, shell } = require("electron");
const { readFile, writeFile } = require("node:fs/promises");
const path = require("node:path");
const { BASE, localAsset, isImageRequest, approvedLink } = require("./policy.cjs");

protocol.registerSchemesAsPrivileged([{
  scheme: "material-seeds",
  privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: false },
}]);

const csp = [
  "default-src 'none'", "script-src 'self'", "style-src 'self'",
  "img-src 'self' https://cdn.shopify.com https://mckenzieseeds.com", "connect-src 'self'",
  "worker-src 'self'", "form-action 'none'", "frame-src 'none'", "base-uri 'none'",
].join("; ");
const smoke = process.argv.includes("--smoke-test");
const assets = app.isPackaged ? path.join(process.resourcesPath, "site") : path.join(__dirname, "..", "site");

async function boot() {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  ses.setPermissionCheckHandler(() => false);
  ses.webRequest.onBeforeRequest((details, callback) => callback({
    cancel: !localAsset(details.url) && !isImageRequest(details.url, details.resourceType)
      && !details.url.startsWith("blob:material-seeds://catalog/"),
  }));
  ses.on("will-download", (event, item) => {
    if (!item.getURL().startsWith("blob:material-seeds://catalog/") ||
        item.getFilename() !== "material-seeds-results.csv") event.preventDefault();
  });
  await ses.protocol.handle("material-seeds", async request => {
    const asset = localAsset(request.url);
    if (!asset || request.method !== "GET") return new Response("Not found", { status: 404 });
    try {
      const data = await readFile(path.join(assets, asset.name));
      return new Response(data, { headers: {
        "Content-Type": asset.type + "; charset=utf-8",
        "Content-Security-Policy": csp,
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      } });
    } catch { return new Response("Asset unavailable", { status: 404 }); }
  });
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({
    width: 1200, height: 850, minWidth: 390, minHeight: 550, show: !smoke,
    webPreferences: {
      sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false,
      webSecurity: true, allowRunningInsecureContent: false, devTools: false,
    },
  });
  const contents = win.webContents;
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
  contents.on("will-attach-webview", event => event.preventDefault());
  contents.on("will-navigate", (event, legacyUrl) => {
    const url = event.url ?? legacyUrl;
    const target = localAsset(url);
    if (target && ["index.html", "docs.html"].includes(target.name)) return;
    event.preventDefault();
    if (approvedLink(url)) void shell.openExternal(url).catch(console.error);
  });
  contents.on("will-redirect", event => event.preventDefault());
  await win.loadURL(BASE);
  if (smoke) {
    const result = await contents.executeJavaScript(`(async ()=> {
      const catalog = await (await fetch('./catalog.json')).json();
      const until = Date.now() + 10000;
      while (!document.querySelector('.card') && Date.now() < until)
        await new Promise(resolve => setTimeout(resolve, 100));
      const link = document.querySelector('.card a');
      const guide = await fetch('./docs.html');
      return {records: catalog.products.length, hasMerchantLink: link?.href.startsWith('https://mckenzieseeds.com/products/'),
        guide: guide.ok, nodeFree: typeof process === 'undefined' && typeof require === 'undefined'};
    })()`);
    if (result.records < 400 || !result.hasMerchantLink || !result.guide || !result.nodeFree)
      throw Error("Desktop smoke test did not render the offline catalog and guide: " + JSON.stringify(result));
    if (process.env.MATERIAL_SEEDS_SMOKE_RECEIPT)
      await writeFile(process.env.MATERIAL_SEEDS_SMOKE_RECEIPT, JSON.stringify(result), { flag: "wx" });
    console.log("Desktop smoke test passed: " + JSON.stringify(result));
    app.exit(0);
  }
}
app.whenReady().then(boot).catch(error => { console.error(error); app.exit(1); });
app.on("window-all-closed", () => app.quit());
