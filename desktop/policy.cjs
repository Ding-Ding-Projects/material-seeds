"use strict";
const BASE = "material-seeds://catalog/";
const files = new Map([
  ["index.html", "text/html"], ["docs.html", "text/html"], ["style.css", "text/css"],
  ["app.js", "text/javascript"], ["catalog-model.js", "text/javascript"], ["regex-worker.js", "text/javascript"],
  ["catalog.json", "application/json"], ["sprout.svg", "image/svg+xml"], ["botanical.svg", "image/svg+xml"],
]);
function localAsset(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol !== "material-seeds:" || u.hostname !== "catalog" ||
        u.port || u.username || u.password || u.search) return null;
    const name = u.pathname === "/" ? "index.html" : u.pathname.slice(1);
    return files.has(name) ? { name, type: files.get(name) } : null;
  } catch { return null; }
}
function isImageRequest(raw, type) {
  try {
    const u = new URL(raw);
    return type === "image" && u.protocol === "https:" && !u.port && !u.username && !u.password &&
      ["cdn.shopify.com", "mckenzieseeds.com"].includes(u.hostname);
  } catch { return false; }
}
function approvedLink(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.hostname !== "mckenzieseeds.com" ||
        u.port || u.username || u.password || u.search || u.hash) return false;
    return u.pathname === "/" || u.pathname === "/pages/growing-gardening-tips" ||
      /^\/products\/(?:[a-z0-9_-]|%[0-9A-Fa-f]{2})+$/.test(u.pathname) &&
      !/%(?:2f|5c|00|25)/i.test(u.pathname);
  } catch { return false; }
}
module.exports = { BASE, localAsset, isImageRequest, approvedLink };
