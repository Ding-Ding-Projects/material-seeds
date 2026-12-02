#!/usr/bin/env python3
"""Refresh the independent index using McKenzie's public Canadian storefront."""
import argparse
import concurrent.futures
from datetime import datetime, timezone
import gzip
import html
import json
from pathlib import Path
import re
import time
from urllib.parse import quote, urlparse
from urllib.request import Request, urlopen
from urllib.error import HTTPError

BASE = "https://mckenzieseeds.com"
ROOT = Path(__file__).resolve().parents[1]
HEAD = re.compile(r'<h6\b[^>]*>(.*?)</h6>', re.I | re.S)
RICH = re.compile(r'<div\s+data-block-type="rich-text"[^>]*>\s*<div[^>]*>(.*?)</div>', re.I | re.S)
FIELDS = {
    "days to maturity": "maturity", "days to harvest": "harvest",
    "days to bloom": "bloom", "days to flower": "bloom",
    "days to flowering": "bloom", "days to germination": "germination",
    "days to sprout": "germination", "planting depth": "depth",
    "plant spacing": "spacing", "days to seed": "seed",
    "growing height": "growingHeight", "plant height": "growingHeight", "mature height": "growingHeight",
}
KNOWN_TYPES = {"Vegetable Seeds": "Vegetables", "Herb Seeds": "Herbs",
    "Flower Seeds": "Flowers", "Flower Seeds - Wildflower Bag": "Flowers",
    "Seed Starting": "Seed starting", "Plant Nutrients": "Plant care",
    "Tools & Accessories": "Tools & accessories", "Apparel & Accessories": "Apparel & accessories",
    "Gift Card": "Gift cards"}

def get(path):
    req = Request(BASE + path, headers={"User-Agent": "Material-seeds/1.0 (public catalog index; read only)",
                                       "Accept-Encoding": "gzip"})
    for i in range(3):
        try:
            with urlopen(req, timeout=24) as resp:
                data = resp.read()
                return (gzip.decompress(data) if resp.headers.get("Content-Encoding") == "gzip" else data).decode()
        except HTTPError as err:
            if err.code not in (429, 500, 502, 503, 504) or i == 2:
                raise
            try:
                delay = int(err.headers.get("Retry-After", 0))
            except ValueError:
                delay = 0
            time.sleep(min(90, max(delay, 2 ** (i + 1))))
        except OSError:
            if i == 2:
                raise
            time.sleep(2 ** (i + 1))

def text(s):
    return " ".join(html.unescape(re.sub(r"<[^>]*>", " ", s)).split())

def details(markup):
    data = {}
    matches = list(HEAD.finditer(markup))
    for i, match in enumerate(matches):
        name = text(match[1]).lower().rstrip(":").strip()
        if name not in FIELDS:
            continue
        end = matches[i + 1].start() if i + 1 < len(matches) else len(markup)
        value = RICH.search(markup, match.end(), min(end, match.end() + 1500))
        if value:
            literal = text(value[1])
            if literal and len(literal) <= 100:
                data.setdefault(FIELDS[name], literal)
    return data

def timeline(value):
    if not value:
        return None
    cleaned = re.sub(r"\s*\(?\s*(?:after|from)\s+(?:(?:an? |the )?(?:outdoor )?transplant\w*|direct sow\w*|sow\w*|planting|seeding)\b.*$", "", value, flags=re.I)
    m = re.fullmatch(r'(?:about |approx\.? |approximately )?(\d{1,3})(?:\s*(?:[-–—]|to)\s*(\d{1,3}))?\s*(\+)?\s*(?:days?)?\.?', cleaned.strip(), re.I)
    if not m:
        return None
    low = int(m[1])
    high = int(m[2]) if m[2] else low
    return [low, high if not m[3] else None] if 0 < low <= high else None

def timing_basis(value):
    if not value:
        return None
    if re.search(r"\b(?:after|from)\s+[^.]{0,18}\btransplant",value,re.I):
        return "transplant"
    if re.search(r"\b(?:after|from)\s+(?:direct )?(?:sow|seed)",value,re.I):
        return "sowing"
    return "unspecified"

def max_height_cm(value):
    if not value or re.search(r"\+|more than|at least",value,re.I):
        return None
    cm_match=re.search(r"(?:\d+(?:[.,]\d+)?\s*(?:-|–|to)\s*)?(\d+(?:[.,]\d+)?)\s*cm\b",value,re.I)
    if cm_match:
        return round(float(cm_match[1].replace(",", ".")),1)
    match=re.search(r'(?:\d+(?:[.,]\d+)?\s*(?:-|–|to)\s*)?(\d+(?:[.,]\d+)?)\s*(cm|inches|in\.|in\b|")',value,re.I)
    if not match:
        return None
    return round(float(match[1].replace(",", ".")) * (1 if match[2].lower()=="cm" else 2.54),1)

def tags(product, prefix):
    return list(dict.fromkeys(t.split("_", 1)[1] for t in product["tags"] if t.startswith(prefix + "_")))

def classify(product, group, height, planting):
    name = product["title"].lower()
    typ = " ".join(tags(product, "Product Type")).lower()
    if "microgreen" in name or "microgreen" in typ or "sprouting seeds" in name:
        return "good", "Good cabinet candidate as microgreens or sprouts, not as a mature crop. Use appropriate seed and clean equipment."
    if group not in {"Vegetables","Flowers","Herbs","Seeds & growing kits"}:
        return "na", "Not a crop; cabinet suitability does not apply."
    if re.match(r"^(lettuce|arugula|spinach|cress|mâche|mache|pak choi|bok choy|mustard greens)\b", name):
        return "good", "Good candidate as leafy greens under a close grow light. Harvest young if vertical space is tight."
    if group == "Herbs" and re.match(r"^(basil|chives|cilantro|coriander|parsley|mint|oregano|thyme)\b", name):
        return "good", "Likely workable in a small pot under a bright grow light; harvest regularly and check listed height."
    if re.match(r"^radish\b", name):
        return "possible", "Possible for roots with adequate light, cool conditions and room between seedlings. A weak USB light may produce leaves without a good bulb."
    if re.match(r"^(pea|peas)\b", name):
        if re.search(r"\b(dwarf|little marvel|tom thumb)\b", name):
            return "possible", "Compact pea may fit with a short trellis and good light. Pod production is harder than growing shoots."
        return "stretch", "Pea vines may outgrow a short shelf; use a tall cabinet and trellis for pods, or grow shoots instead."
    if re.match(r"^(pole bean|corn|winter squash|pumpkin|watermelon|melon|gourd|sunflower)\b", name) and not re.search(r"\b(dwarf|dwarfs|miniature|compact)\b", name):
        return "stretch", "Usually too large or light-hungry for a small cabinet at maturity."
    if re.match(r"^(tomato|pepper|eggplant|cucumber|squash|bean|beans)\b", name):
        if re.search(r"\b(dwarf|patio|bush|miniature|compact|container|tiny tim)\b", name) or (height and re.match(r"^(?:0|1|16|31)[ -]", height)):
            return "possible", "Compact variety may work with a bright light, enough root space and pollination support if needed."
        return "stretch", "A small cabinet is usually better for starting seedlings than getting a full crop from this plant."
    h = re.search(r"(\d+)\s*(?:\+|cm)", height or "")
    if h and int(h[1]) >= 61:
        return "stretch", "Listed mature size suggests a tight fit once pot and lamp clearance are included."
    if any("container" in t.lower() for t in planting) or (h and int(h[1]) <= 45):
        return "possible", "Container or height information suggests a possible fit. Check the plant’s light and root-space needs."
    return "unknown", "Not enough cultivar-specific information to rate this for a small cabinet."

def make(product, data, state):
    name = product["title"]
    handle = product["handle"]
    if not re.fullmatch(r"[\w©®™]+(?:-[\w©®™]+)*", handle):
        raise ValueError("Unexpected product handle")
    group = KNOWN_TYPES.get(product["product_type"])
    if group is None:
        tt = (product["product_type"] + " " + name).lower()
        group = "Seeds & growing kits" if any(t in tt for t in ("seed","sprout","microgreen","grow kit")) else "Other"
    planting = tags(product, "Planting")
    height_tag = next(iter(tags(product, "Height")), None)
    height = data.get("growingHeight") or height_tag
    suitability, why = classify(product, group, height, planting)
    variants = sorted(({"name": v["title"], "available": v["available"], "cents": round(float(v["price"])*100)}
                       for v in product["variants"]), key=lambda v: v["cents"])
    available = [v["cents"] for v in variants if v["available"]]
    all_prices = available or [v["cents"] for v in variants]
    time_key = next((key for key in ("harvest", "maturity", "bloom") if key in data), None)
    source_image = next((im["src"] for im in product["images"] if urlparse(im.get("src","")).hostname in {"cdn.shopify.com","mckenzieseeds.com"} and urlparse(im["src"]).scheme=="https"), None)
    return {"name": name, "handle": handle, "kind":group, "type":product["product_type"], "image":source_image,
            "inStock":bool(available), "price":min(all_prices, default=None), "maxPrice":max(all_prices, default=None),
            "variants":variants if len(variants)>1 else [], "metric":time_key, "days":timeline(data.get(time_key)),
            "details":data, "specStatus":state, "height":height, "heightMaxCm":max_height_cm(height),"heightSource":"product" if data.get("growingHeight") else "tag" if height_tag else None,"basis":timing_basis(data.get(time_key)), "sun":tags(product,"Sun Requirement"),
            "water":tags(product,"Water Needs"), "planting":planting, "color":tags(product,"Color"),
            "plantType":tags(product,"Plant Type"), "cabinet":suitability, "why":why}

def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("--feed-cache", type=Path)
    cli.add_argument("--cache-specs", type=Path)
    cli.add_argument("--workers", type=int, default=4)
    cli.add_argument("--cache-only", action="store_true", help="Build a local preview from already checked pages")
    cli.add_argument("--output", type=Path, default=ROOT/"site"/"catalog.json")
    args = cli.parse_args()
    if args.cache_specs:
        args.cache_specs.mkdir(parents=True, exist_ok=True)
    seen = {}
    for page in range(1, 101):
        cached = args.feed_cache / f"products-{page}.json" if args.feed_cache else None
        raw = cached.read_text() if cached and cached.exists() else get(f"/products.json?limit=250&page={page}")
        ps = json.loads(raw)["products"]
        for p in ps:
            seen[p["handle"]] = p
        print(f"Catalog page {page}: {len(ps)} listings", flush=True)
        if len(ps)<250:
            break
    else:
        raise RuntimeError("Catalog pagination did not terminate")
    if not seen:
        raise RuntimeError("Empty storefront catalog; refusing to overwrite")
    prev = {}
    if args.output.exists():
        prev = {p["handle"]:p for p in json.loads(args.output.read_text())["products"]}
        if len(seen) < 0.75*len(prev):
            raise RuntimeError("Catalog unexpectedly shrank; refusing to overwrite")
    def one(p):
        if not re.fullmatch(r"[\w©®™]+(?:-[\w©®™]+)*", p["handle"]):
            raise ValueError("Unexpected product handle")
        if not any("seed" in t.lower() or "microgreen" in t.lower() or "sprout" in t.lower() for t in [p["title"],p["product_type"]]) or p["product_type"]=="Seed Starting" and not any(t.startswith("Plant Type_") for t in p["tags"]):
            return make(p,{},"not-applicable")
        fn = args.cache_specs / (p["handle"]+".json") if args.cache_specs else None
        try:
            if fn and fn.exists():
                data = json.loads(fn.read_text())
            elif args.cache_only:
                return make(p,{},"unavailable")
            else:
                data = details(get("/products/"+quote(p["handle"],safe="")))
                time.sleep(.3)
                if fn:
                    fn.write_text(json.dumps(data))
            return make(p,data,"read")
        except (OSError, ValueError):
            if p["handle"] in prev and prev[p["handle"]]["specStatus"] in ("read","retained"):
                return make(p, prev[p["handle"]]["details"],"retained")
            return make(p,{},"unavailable")
    out=[]
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1,min(args.workers,5))) as pool:
        for i, row in enumerate(pool.map(one, seen.values()),1):
            out.append(row)
            if i%50==0:
                print(f"Enriched {i}/{len(seen)}", flush=True)
    out.sort(key=lambda p:p["name"].casefold())
    result = {"retrievedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),"source": BASE,"currency":"CAD","products":out}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    tmp = args.output.with_suffix(".tmp")
    tmp.write_text(json.dumps(result, ensure_ascii=False, separators=(",",":")),encoding="utf-8")
    tmp.replace(args.output)
    print(f"{len(out)} listings · {sum(p['inStock'] for p in out)} available · {sum(bool(p['days']) for p in out)} sortable crop timings · {sum(p['specStatus']=='unavailable' for p in out)} unavailable spec pages",flush=True)

if __name__=="__main__":
    main()
