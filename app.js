import {fitLabels,metricLabels,growLabel,keywords,selectProducts,pageInfo,formatPrice,productURL,csv} from "./catalog-model.js";
const $=id=>document.getElementById(id);
const escape=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const write=(key,v)=>{try{localStorage.setItem(key,JSON.stringify(v));}catch{}};
const safeImage=s=>{try{const u=new URL(s);if(u.protocol!=="https:"||!["cdn.shopify.com","mckenzieseeds.com"].includes(u.hostname))return "";u.searchParams.set("width","440");return u.href;}catch{return "";}};
const tabSeed="material-seeds-";
const defaults={theme:"system",perPage:24,compact:false};
let settings={...defaults,...read(tabSeed+"settings",{})};
let saved=new Set(read(tabSeed+"saved",[]));
let data=[],byHandle=new Map(),selected=[],page=1,view="browse",regex=null,regexQuery="",ready=false,toastTimer=0;
const showToast=message=>{clearTimeout(toastTimer);$("toast").textContent=message;$("toast").hidden=false;toastTimer=setTimeout(()=>$("toast").hidden=true,2300);};
const fitHTML=p=>'<span class="chip '+escape(p.cabinet)+'">'+escape(fitLabels[p.cabinet])+'</span>';
const picture=p=>{const img=safeImage(p.image);return img?'<img loading="lazy" decoding="async" width="400" height="400" src="'+escape(img)+'" alt="'+escape(p.name)+'">':'<img class="placeholder" width="53" height="53" src="./sprout.svg" alt="">';};
const toggled=p=>saved.has(p.handle);
const cards=p=>'<article class="card"><div class="image-wrap">'+picture(p)+'<button type="button" class="favorite" data-save="'+escape(p.handle)+'" aria-pressed="'+toggled(p)+'" aria-label="'+(toggled(p)?"Remove ":"Save ")+escape(p.name)+'">'+(toggled(p)?"★":"☆")+'</button></div><div class="card-inner"><div class="card-label"><span>'+escape(p.kind)+'</span><span>'+(p.inStock?"In stock":"Out of stock")+'</span></div><h3>'+escape(p.name)+'</h3><div class="card-meta">'+fitHTML(p)+(p.metric?'<span class="chip">'+escape(growLabel(p))+'</span>':'')+'</div><div class="card-money">'+escape(formatPrice(p))+' <small>CAD</small></div><div class="card-actions"><button type="button" class="outline" data-details="'+escape(p.handle)+'">Details</button><a class="primary" href="'+escape(productURL(p))+'">View at McKenzie</a></div></div></article>';
function updateCount(){
  const budget=$("budget").value;
  const h=$("height").value.trim();
  selected=selectProducts(data,{q:$("search").value,kind:$("kind").value,fit:$("cabinet").value,sun:$("sun").value,window:$("window").value,height:h?Number(h):null,budget:budget.trim()&&Number.isFinite(Number(budget))?Math.max(0,Math.round(Number(budget)*100)):null,stock:$("stock").checked,sort:$("sort").value,regex,saved:view==="saved"?saved:null});
  const info=pageInfo(selected.length,page,settings.perPage);page=info.page;
  $("savedCount").textContent=saved.size;
  $("count").textContent=selected.length?((info.start+1)+"–"+info.end+" of "+selected.length+" products"):"No matching products";
  $("export").disabled=!selected.length;
  $("cards").innerHTML=selected.length?selected.slice(info.start,info.end).map(cards).join(""):'<div class="empty"><h3>'+ (view==="saved"&&!saved.size?"No saved products yet":"No matches for these filters") +'</h3><p>'+ (view==="saved"&&!saved.size?"Tap the star on any product to keep it here.":"Try a wider search, a higher price cap, or turn off In stock only.") +'</p><button type="button" class="outline" data-clear>Clear filters</button></div>';
  $("pages").innerHTML=info.pages>1?'<button type="button" class="outline" data-page="'+(page-1)+'" '+(page===1?"disabled":"")+'>Previous</button><span>Page '+page+' of '+info.pages+'</span><button type="button" class="outline" data-page="'+(page+1)+'" '+(page===info.pages?"disabled":"")+'>Next</button>':"";
}
function refresh(){page=1;if(ready)updateCount();}
function reset(){
  for(const id of ["search","kind","cabinet","sun","window","height","budget"]) $(id).value="";
  $("sort").value="name";$("stock").checked=view!=="saved";clearRegex();refresh();
}
function clearRegex(){regex=null;regexQuery="";$("regexActive").hidden=true;refresh();}
function showView(next){
  view=next;$("catalogTitle").textContent=view==="saved"?"Saved products":"Browse the catalog";
  for(const id of ["browseNav","savedNav"]) $(id).toggleAttribute("aria-current",id.startsWith(view));
  $(view+"Nav").setAttribute("aria-current","page");
  reset();
  $("catalog").scrollIntoView({block:"start"});
}
function updateSettings(){
  if(settings.theme==="system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme=settings.theme;
  document.body.classList.toggle("compact",settings.compact);
  $("theme").value=settings.theme;$("perPage").value=settings.perPage;$("compact").checked=settings.compact;
  write(tabSeed+"settings",settings);refresh();
}
function showProduct(p){
  const pairs=[["Price",formatPrice(p)+" CAD"],["Availability",p.inStock?"In stock in catalog":"Out of stock in catalog"],
    ...Object.entries(p.details).map(([k,v])=>[metricLabels[k]||k,v]),
    ["Listed height",p.height],["Sun",p.sun.join(", ")],["Water",p.water.join(", ")],["Planting",p.planting.join(", ")],["Plant type",p.plantType.join(", ")],["Color",p.color.join(", ")]].filter(([,v])=>v);
  const img=safeImage(p.image);
  $("detailTitle").textContent=p.name;
  const variantText=p.variants.length?'<h3>Variants</h3><ul>'+p.variants.map(v=>"<li>"+escape(v.name)+": "+escape(formatPrice({price:v.cents}))+" CAD · "+(v.available?"In stock":"Out of stock")+"</li>").join("")+'</ul>':"";
  const sourceTime=p.specStatus==="retained"?"Growing specifications are from a prior snapshot.":p.specStatus==="unavailable"?"The product’s growing specifications could not be read in the latest refresh.":"Growing times are the merchant’s published milestones, not cabinet guarantees.";
  $("detailBody").innerHTML=(img?'<img class="detail-figure" src="'+escape(img)+'" alt="'+escape(p.name)+'">':"")+'<dl class="detail-grid">'+pairs.map(([k,v])=>"<div><dt>"+escape(k)+"</dt><dd>"+escape(v)+"</dd></div>").join("")+'</dl><h3>Indoor cabinet</h3><p><strong>'+escape(fitLabels[p.cabinet])+'</strong> · '+escape(p.why)+'</p>'+variantText+'<p>'+sourceTime+'</p><a class="primary" href="'+escape(productURL(p))+'">View at McKenzie</a>';
  $("detailsDialog").showModal();
}
let currentWorker=null;
function runRegex(apply){
  if(!ready) return;
  const pattern=$("pattern").value,flags=$("flags").value.trim();
  if(currentWorker){currentWorker.terminate();currentWorker=null;}
  if(!pattern){$("regexMessage").textContent="Enter a pattern.";return;}
  if(pattern.length>220||!/^[imsu]*$/.test(flags)||new Set(flags).size!==flags.length){$("regexMessage").textContent="Use up to 220 characters and unique flags from i, m, s and u.";return;}
  $("regexMessage").textContent="Checking the catalog…";
  const worker=new Worker("./regex-worker.js");currentWorker=worker;
  const settle=()=>{
    clearTimeout(timer);worker.terminate();
    if(currentWorker!==worker)return false;
    currentWorker=null;return true;
  };
  const timer=setTimeout(()=>{if(settle())$("regexMessage").textContent="That expression took too long. Try a simpler pattern.";},700);
  worker.onerror=()=>{if(settle())$("regexMessage").textContent="Regex could not run in this browser.";};
  worker.onmessage=({data:res})=>{
    if(!settle())return;
    if(res.error){$("regexMessage").textContent=res.error;return;}
    $("regexMessage").textContent=res.ids.length+" catalog matches";
    if(apply){regex=new Set(res.ids);regexQuery="/"+pattern+"/"+flags;$("regexActive").querySelector("span").textContent="Regex filter: "+regexQuery;$("regexActive").hidden=false;$("regexDialog").close();refresh();}
  };
  worker.postMessage({pattern,flags,rows:data.map(p=>[p.handle,keywords(p).slice(0,500)])});
}
const guide=[
 ["Find a crop", "Search by variety or category, or open the adjacent Regex builder to test a custom match.", "Try radish",()=>{$("search").value="radish";refresh();}],
 ["Make cabinet room", "Start with crops rated Good candidate. Use listed height for pot and lamp clearance, and remember that a pea needs far more vertical room for pods than for shoots.", "Show cabinet picks",()=>{$("cabinet").value="good";refresh();}],
 ["Check the source before buying", "Open Details to see published milestones and choose View at McKenzie for current stock, pricing, and checkout.", "Sort by growing time",()=>{$("sort").value="fast";refresh();}]];
let guideIndex=Math.max(0,Math.min(2,Number(read(tabSeed+"guide",0))||0));
function showGuideStep(){
  const [title,desc,action]=guide[guideIndex];
  $("guideStep").innerHTML='<p>Step '+(guideIndex+1)+' of '+guide.length+'</p><h3>'+title+'</h3><p>'+desc+'</p><button type="button" class="outline" id="guideApply">'+action+'</button>';
  $("guideApply").onclick=()=>{guide[guideIndex][3]();$("guideDialog").close();$("catalog").scrollIntoView({block:"start"});};
  $("guideBack").disabled=guideIndex===0;$("guideNext").textContent=guideIndex===guide.length-1?"Done":"Next";
  write(tabSeed+"guide",guideIndex);
}
for(const id of ["search","kind","cabinet","sun","window","height","budget","stock","sort"])$(id).addEventListener(["search","budget","height"].includes(id)?"input":"change",refresh);
$("reset").onclick=reset;
for(const b of document.querySelectorAll("[data-quick]")) b.onclick=()=>{
  if(view==="saved")showView("browse");else reset();
  const k=b.dataset.quick;
  if(k==="cabinet")$("cabinet").value="good";else if(k==="30")$("window").value="30";else $("search").value=k;
  refresh();
};
$("clearRegex").onclick=clearRegex;
$("browseNav").onclick=()=>showView("browse");$("savedNav").onclick=()=>showView("saved");
$("settingsButton").onclick=()=>$("settingsDialog").showModal();
$("helpButton").onclick=()=>{showGuideStep();$("guideDialog").showModal();};
$("guideNext").onclick=()=>{if(guideIndex===guide.length-1){$("guideDialog").close();return;}guideIndex++;showGuideStep();};
$("guideBack").onclick=()=>{guideIndex=Math.max(0,guideIndex-1);showGuideStep();};
$("regexButton").onclick=()=>$("regexDialog").showModal();
$("testRegex").onclick=()=>runRegex(false);$("applyRegex").onclick=()=>runRegex(true);
$("pattern").addEventListener("keydown",e=>{if(e.key==="Enter")runRegex(true);});
$("theme").onchange=e=>{settings.theme=e.target.value;updateSettings();};
$("perPage").onchange=e=>{settings.perPage=Number(e.target.value);updateSettings();};
$("compact").onchange=e=>{settings.compact=e.target.checked;updateSettings();};
$("resetSettings").onclick=()=>{settings={...defaults};updateSettings();showToast("Settings restored.");};
$("cards").onclick=e=>{const btn=e.target.closest("button");if(!btn)return;
  if(btn.hasAttribute("data-clear")){reset();return;}
  if(btn.dataset.details){showProduct(byHandle.get(btn.dataset.details));return;}
  if(btn.dataset.save){const id=btn.dataset.save;if(saved.has(id)){saved.delete(id);showToast("Removed from saved products.");}else{saved.add(id);showToast("Saved in this browser.");}write(tabSeed+"saved",[...saved]);updateCount();const ref=[...$("cards").querySelectorAll("[data-save]")].find(b=>b.dataset.save===id);(ref||$("savedNav")).focus({preventScroll:true});}
};
$("pages").onclick=e=>{const b=e.target.closest("button");if(!b)return;page=Number(b.dataset.page);updateCount();$("count").scrollIntoView({block:"center"});};
$("export").onclick=()=>{
  const url=URL.createObjectURL(new Blob(["\ufeff",csv(selected)],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="material-seeds-results.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
updateSettings();
async function load(){
  try{
    const res=await fetch("./catalog.json",{cache:"no-cache"});if(!res.ok)throw Error("Catalog unavailable");
    const shot=await res.json();if(!Array.isArray(shot.products)||!shot.products.length)throw Error("Empty catalog");
    data=shot.products;byHandle=new Map(data.map(p=>[p.handle,p]));
    const populate=(id,values)=>{for(const v of [...new Set(values)].sort()){const option=document.createElement("option");option.value=v;option.textContent=v;$(id).append(option);}};
    populate("kind",data.map(p=>p.kind));populate("sun",data.flatMap(p=>p.sun));
    $("listingStat").textContent=data.length;$("stockStat").textContent=data.filter(p=>p.inStock).length;$("timeStat").textContent=data.filter(p=>p.days).length;$("fitStat").textContent=data.filter(p=>p.cabinet==="good").length;
    const stamp=new Intl.DateTimeFormat("en-CA",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Toronto"}).format(new Date(shot.retrievedAt));
    $("snapshot").textContent="McKenzie snapshot: "+stamp+" Toronto time · CAD pricing";
    ready=true;refresh();
  }catch{
    $("count").textContent="The catalog didn’t load.";
    $("snapshot").textContent="Catalog unavailable. The official store still works independently.";
    const b=document.createElement("button");b.type="button";b.className="outline";b.textContent="Retry catalog";b.onclick=()=>window.location.reload();$("cards").replaceChildren(b);$("export").disabled=true;
  }
}
load();
