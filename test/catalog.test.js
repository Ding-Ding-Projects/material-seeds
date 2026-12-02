import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {selectProducts,formatPrice,productURL,pageInfo,csv} from "../site/catalog-model.js";
const values=JSON.parse(readFileSync(new URL("../site/catalog.json",import.meta.url))).products;
const handle=h=>values.find(x=>x.handle===h);
test("snapshot contains deduplicated seed, tool and stock data",()=>{
 assert.ok(values.length>=400);
 assert.equal(new Set(values.map(x=>x.handle)).size,values.length);
 assert.ok(values.some(x=>x.kind==="Flowers"));
 assert.ok(values.some(x=>x.kind==="Seed starting"));
 assert.ok(values.some(x=>!x.inStock));
 assert.ok(values.filter(x=>x.days).length>=100);
 for(const p of values){
   assert.match(productURL(p),/^https:\/\/mckenzieseeds\.com\/products\/(?:[a-z0-9_-]|%[0-9A-F]{2})+$/);
   assert.ok(p.price===null||Number.isInteger(p.price)&&p.price>=0);
   if(p.days) assert.ok(Number.isInteger(p.days[0])&&(p.days[1]===null||p.days[1]>=p.days[0]));
   if(p.image) assert.match(p.image,/^https:\/\/(cdn\.shopify\.com|mckenzieseeds\.com)\//);
 }
});
test("official Radish German Giant product timing and cabinet classification",()=>{
 const p=handle("radish-german-giant");
 assert.equal(p.metric,"maturity");assert.deepEqual(p.days,[29,29]);
 assert.match(p.details.germination,/4\s*-\s*7/);
 assert.equal(p.cabinet,"possible");
 assert.ok(p.image);assert.ok(p.price>0);
});
test("search, in-stock, cabinet and spending filters combine",()=>{
 const found=selectProducts(values,{q:"lettuce",kind:"Vegetables",fit:"good",stock:true,budget:600});
 assert.ok(found.length>=1);assert.ok(found.every(p=>p.price<=600&&p.inStock&&p.cabinet==="good"&&p.kind==="Vegetables"));
 assert.deepEqual(selectProducts(values,{saved:new Set(["radish-german-giant"])}).map(x=>x.handle),["radish-german-giant"]);
});
test("sorted timing and price preserve unknowns at end",()=>{
 const times=selectProducts(values,{sort:"fast"});
 assert.ok(times[0].days);assert.equal(times.at(-1).days,null);
 for(let i=1;i<times.length;i++) if(times[i].days&&(times[i-1].basis==="transplant")===(times[i].basis==="transplant"))assert.ok(times[i-1].days[0]<=times[i].days[0]);
 const capped=selectProducts(values,{window:"30"});assert.ok(capped.length>0&&capped.every(p=>p.days?.[1]<=30));
 const prices=selectProducts(values,{sort:"cheap"});
 for(let i=1;i<prices.length;i++)if(prices[i].price!=null)assert.ok(prices[i-1].price<=prices[i].price);
});
test("CSV, variants, pagination and export safety",()=>{
 assert.match(formatPrice({price:399,maxPrice:699}),/3\.99.*6\.99/);
 assert.deepEqual(pageInfo(51,9,24),{pages:3,page:3,start:48,end:51});
 const out=csv([{...handle("radish-german-giant"),name:"=2+2"}]);
 assert.match(out,/"'=2\+2"/);assert.match(out,/https:\/\/mckenzieseeds\.com\/products\/radish-german-giant/);
});
test("default seed scope excludes merchandise without hiding it from the full store",()=>{
 const seed=selectProducts(values,{scope:"seeds",sort:"recommended",stock:true});
 const merch=selectProducts(values,{scope:"supplies",stock:true});
 const all=selectProducts(values,{scope:"all",stock:true});
 assert.ok(seed.length>=300 && merch.length>0);
 assert.equal(seed.length+merch.length,all.length);
 assert.ok(seed.every(p=>p.cabinet!=="na"));
 assert.ok(merch.some(p=>p.kind==="Apparel & accessories"));
 assert.ok(seed[0].inStock && seed[0].cabinet==="good");
});

test("the default seed scope hides merchandise without removing the full store",()=>{
 assert.ok(selectProducts(values,{scope:"supplies"}).some(p=>p.kind==="Apparel & accessories"));
 const recommended=selectProducts(values,{scope:"seeds",sort:"recommended",stock:true});
 assert.ok(recommended.length>300&&recommended.every(p=>p.kind!=="Apparel & accessories"));
});
test("the official Tiny Tim height and transplant clock are retained",()=>{
 const p=handle("tomato-tiny-tim");
 assert.equal(p.heightMaxCm,40);
 assert.deepEqual(p.days,[45,55]);
 assert.equal(p.basis,"transplant");
 assert.ok(!selectProducts(values,{window:"60"}).includes(p));
 assert.ok(selectProducts(values,{window:"60",basis:"transplant",height:40}).includes(p));
 assert.ok(!selectProducts(values,{window:"60",basis:"transplant",height:39}).includes(p));
});
