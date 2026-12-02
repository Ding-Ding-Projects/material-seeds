"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { localAsset, approvedLink, isImageRequest } = require("./policy.cjs");
test("local assets are fixed, not filesystem paths", () => {
  assert.deepEqual(localAsset("material-seeds://catalog/"), {name:"index.html",type:"text/html"});
  for (const bad of ["material-seeds://catalog/%2Fetc/passwd","material-seeds://other/index.html","material-seeds://catalog/.env","file:///etc/passwd","material-seeds://bad@catalog/index.html"]) assert.equal(localAsset(bad), null);
});
test("external actions are limited to official product and help links", () => {
  for (const url of ["https://mckenzieseeds.com/", "https://mckenzieseeds.com/products/radish-german-giant", "https://mckenzieseeds.com/products/corn-honey-select-triplesweet%C2%A9", "https://mckenzieseeds.com/pages/growing-gardening-tips"]) assert.equal(approvedLink(url), true);
  for (const url of ["https://mckenzieseeds.com.evil.test/products/item", "https://mckenzieseeds.com:8080/products/item", "https://user@mckenzieseeds.com/products/item", "file:///etc/passwd", "https://mckenzieseeds.com/products/a%2fb", "https://mckenzieseeds.com/products/a?redirect=elsewhere", "https://mckenzieseeds.com/account"]) assert.equal(approvedLink(url), false);
});
test("CDN hosts are allowed for image loads only", () => {
  assert.equal(isImageRequest("https://cdn.shopify.com/file.png", "image"), true);
  assert.equal(isImageRequest("https://cdn.shopify.com/script", "script"), false);
  assert.equal(isImageRequest("https://cdn.shopify.com.evil.test/file.png", "image"), false);
});
