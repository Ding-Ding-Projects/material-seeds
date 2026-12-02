import {fitLabels,metricLabels,growLabel,keywords,selectProducts,pageInfo,formatPrice,productURL,csv} from "./catalog-model.js";
const $=id=>document.getElementById(id);
const escape=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const write=(key,v)=>{try{localStorage.setItem(key,JSON.stringify(v));}catch{}};
const safeImage=s=>{try{const u=new URL(s);if(u.protocol!=="https:"||!["cdn.shopify.com","mckenzieseeds.com"].includes(u.hostname))return "";u.searchParams.set("width","440");return u.href;}catch{return "";}};
const tabSeed="material-seeds-";
const defaults={theme:"system",accent:"emerald",perPage:24,compact:false,reduceMotion:false,layout:"grid"};
let settings={...defaults,...read(tabSeed+"settings",{})};
let saved=new Set(read(tabSeed+"saved",[]));
let compare=new Set();
let data=[],byHandle=new Map(),selected=[],page=1,view="browse",scope="seeds",regex=null,regexQuery="",ready=false,toastTimer=0;
const showToast=message=>{clearTimeout(toastTimer);$("toast").textContent=message;$("toast").hidden=false;toastTimer=setTimeout(()=>$("toast").hidden=true,2300);};
const fitHTML=p=>'<span class="chip '+escape(p.cabinet)+'">'+escape(fitLabels[p.cabinet])+'</span>';
const picture=p=>{const img=safeImage(p.image);return img?'<img loading="lazy" decoding="async" width="400" height="400" src="'+escape(img)+'" alt="'+escape(p.name)+'">':'<img class="placeholder" width="58" height="58" src="./sprout.svg" alt="">';};
const basisLabel=p=>({sowing:"After sowing",transplant:"After transplant",unspecified:"Start not specified"}[p.basis]??"Not listed");
const toggled=p=>saved.has(p.handle);
const shortTiming=p=>p.metric ? p.details[p.metric] : "Not listed";
const cards=p=>`<article class="card">
  <div class="image-wrap">${picture(p)}
    <button type="button" class="favorite" data-save="${escape(p.handle)}" aria-pressed="${toggled(p)}" aria-label="${toggled(p)?"Remove ":"Save "}${escape(p.name)}">${toggled(p)?"★":"☆"}</button>
  </div>
  <div class="card-inner">
    <div class="card-label"><span>${escape(p.kind)}</span><span class="stock-label ${p.inStock?"":"out"}">${p.inStock?"In stock":"Out of stock"}</span></div>
    <h3>${escape(p.name)}</h3>
    <div class="card-facts">
      <span><small>${escape(p.metric?metricLabels[p.metric]:"Growing time")}</small><strong>${escape(shortTiming(p))}</strong></span>
      <span><small>Listed height</small><strong>${escape(p.height||"Not listed")}</strong></span>
    </div>
    <div class="card-meta">${p.cabinet==="na"?"":fitHTML(p)}<div class="card-money">${escape(formatPrice(p))} <small>CAD</small></div></div>
    <div class="card-actions">
      <button type="button" class="outline" data-details="${escape(p.handle)}">Details</button>
      <button type="button" class="compare-toggle" aria-pressed="${compare.has(p.handle)}" aria-label="Compare ${escape(p.name)}" data-compare="${escape(p.handle)}">${compare.has(p.handle)?"Added":"Compare"}</button>
      <a class="primary" href="${escape(productURL(p))}">McKenzie</a>
    </div>
  </div></article>`;

function setScope(next){
  scope=next;
  for(const b of document.querySelectorAll("[data-scope]"))b.setAttribute("aria-pressed",String(b.dataset.scope===scope));
}

function updateActiveFilterCount(){
  const badge=$("activeFilterCount");
  if(!badge)return;
  let active=0;
  for(const id of ["kind","cabinet","sun","window","basis","height","budget"]) if($(id).value.trim()) active++;
  if(!$("stock").checked) active++;
  if(regex) active++;
  badge.textContent=String(active);
  badge.hidden=active===0;
}

function showCompareDock(){
  const list=[...compare].map(h=>byHandle.get(h)).filter(Boolean);
  $("compareDock").hidden=list.length===0;
  $("compareCount").textContent=list.length+" of 4 selected";
  $("compareNames").textContent=list.map(p=>p.name).join(" · ");
  $("openCompare").disabled=list.length<2;
}

function showComparison(){
  const list=[...compare].map(h=>byHandle.get(h)).filter(Boolean);
  if(list.length<2)return;
  const rows=[
    ["Price (CAD)",p=>formatPrice(p)],
    ["Availability",p=>p.inStock?"In stock":"Out of stock"],
    ["Published milestone",growLabel],
    ["Timing basis",basisLabel],
    ["Germination",p=>p.details.germination||"Not listed"],
    ["Mature height",p=>p.height||"Not listed"],
    ["Sun requirement",p=>p.sun.join(", ")||"Not listed"],
    ["Cabinet estimate",p=>fitLabels[p.cabinet]],
    ["Cabinet notes",p=>p.why],
  ];
  const head=list.map(p=>'<th scope="col">'+escape(p.name)+'</th>').join("");
  const body=rows.map(([label,v])=>'<tr><th scope="row">'+escape(label)+'</th>'+list.map(p=>'<td>'+escape(v(p))+'</td>').join("")+'</tr>').join("");
  const links='<tr><th scope="row">Official listing</th>'+list.map(p=>'<td><a href="'+escape(productURL(p))+'">View at McKenzie</a></td>').join("")+'</tr>';
  $("compareBody").innerHTML='<p>Official growing milestones are not indoor guarantees. The cabinet column is a separate estimate.</p><div class="compare-scroll" tabindex="0" aria-label="Scrollable comparison"><table class="compare-grid"><thead><tr><th scope="col">Specification</th>'+head+'</tr></thead><tbody>'+body+links+'</tbody></table></div>';
  $("compareDialog").showModal();
}

function updateCount(){
  const budget=$("budget").value;
  const h=$("height").value.trim();
  selected=selectProducts(data,{scope:view==="saved"?"all":scope,q:$("search").value,kind:$("kind").value,fit:$("cabinet").value,sun:$("sun").value,window:$("window").value,basis:$("basis").value,height:h?Number(h):null,budget:budget.trim()&&Number.isFinite(Number(budget))?Math.max(0,Math.round(Number(budget)*100)):null,stock:$("stock").checked,sort:$("sort").value,regex,saved:view==="saved"?saved:null});
  const info=pageInfo(selected.length,page,settings.perPage);page=info.page;
  $("savedCount").textContent=saved.size;
  $("count").textContent=selected.length?((info.start+1)+"–"+info.end+" of "+selected.length+" products"):"No matching products";
  $("export").disabled=!selected.length;
  updateActiveFilterCount();
  showCompareDock();
  $("cards").innerHTML=selected.length?selected.slice(info.start,info.end).map(cards).join(""):'<div class="empty"><h3>'+ (view==="saved"&&!saved.size?"No saved products yet":"No matches for these filters") +'</h3><p>'+ (view==="saved"&&!saved.size?"Tap the star on any product to keep it here.":"Try a wider search, a higher price cap, or turn off In stock only.") +'</p><button type="button" class="outline" data-clear>Clear filters</button></div>';
  $("pages").innerHTML=info.pages>1?'<button type="button" class="outline" data-page="'+(page-1)+'" '+(page===1?"disabled":"")+'>Previous</button><span>Page '+page+' of '+info.pages+'</span><button type="button" class="outline" data-page="'+(page+1)+'" '+(page===info.pages?"disabled":"")+'>Next</button>':"";
}

function refresh(){page=1;if(ready)updateCount();}
function reset(){
  for(const id of ["search","kind","cabinet","sun","window","basis","height","budget"]) $(id).value="";
  $("sort").value="recommended";$("stock").checked=view!=="saved";clearRegex();refresh();
}
function clearRegex(){regex=null;regexQuery="";$("regexActive").hidden=true;refresh();}
function showView(next){
  view=next;$("catalogTitle").textContent=view==="saved"?"Saved products":"Browse the catalog";
  for(const id of ["browseNav","savedNav"]) $(id).toggleAttribute("aria-current",id.startsWith(view));
  $(view+"Nav").setAttribute("aria-current","page");
  setScope(view==="saved"?"all":"seeds");
  reset();
  $("catalog").scrollIntoView({block:"start"});
}

function updateSettings(){
  if(settings.theme==="system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme=settings.theme;
  if(settings.accent && settings.accent!=="emerald") document.documentElement.dataset.accent=settings.accent;
  else delete document.documentElement.dataset.accent;
  if(settings.reduceMotion) document.documentElement.dataset.motion="reduced";
  else delete document.documentElement.dataset.motion;
  document.body.classList.toggle("compact",settings.compact);
  $("cards").classList.toggle("list-view",settings.layout==="list");
  $("gridView").setAttribute("aria-pressed",String(settings.layout!=="list"));
  $("tableView").setAttribute("aria-pressed",String(settings.layout==="list"));
  $("theme").value=settings.theme;
  if($("accent")) $("accent").value=settings.accent||"emerald";
  if($("reduceMotion")) $("reduceMotion").checked=Boolean(settings.reduceMotion);
  if($("themeQuick")) $("themeQuick").textContent="Theme: "+({system:"Auto",light:"Light",dark:"Dark"}[settings.theme]||"Auto");
  $("perPage").value=settings.perPage;$("compact").checked=settings.compact;
  write(tabSeed+"settings",settings);refresh();
}

function showProduct(p){
  const pairs=[["Price",formatPrice(p)+" CAD"],["Availability",p.inStock?"In stock in catalog":"Out of stock in catalog"],
    ...Object.entries(p.details).map(([k,v])=>[metricLabels[k]||k,v]),
    ["Timing basis",p.metric?basisLabel(p):null],["Listed height",p.details.growingHeight?null:p.height],["Height source",p.heightSource==="product"?"Merchant’s cultivar specification":p.heightSource==="tag"?"Merchant’s catalog height band":null],["Sun",p.sun.join(", ")],["Water",p.water.join(", ")],["Planting",p.planting.join(", ")],["Plant type",p.plantType.join(", ")],["Color",p.color.join(", ")]].filter(([,v])=>v);
  const img=safeImage(p.image);
  $("detailTitle").textContent=p.name;
  const variantText=p.variants.length?'<h3>Variants</h3><ul>'+p.variants.map(v=>"<li>"+escape(v.name)+": "+escape(formatPrice({price:v.cents}))+" CAD · "+(v.available?"In stock":"Out of stock")+"</li>").join("")+'</ul>':"";
  const sourceTime=p.specStatus==="retained"?"Growing specifications are from a prior snapshot.":p.specStatus==="unavailable"?"The product’s growing specifications could not be read in the latest refresh.":"Growing times are the merchant’s published milestones, not cabinet guarantees.";
  $("detailBody").innerHTML=(img?'<img class="detail-figure" src="'+escape(img)+'" alt="'+escape(p.name)+'">':"")+'<dl class="detail-grid">'+pairs.map(([k,v])=>"<div><dt>"+escape(k)+"</dt><dd>"+escape(v)+"</dd></div>").join("")+'</dl><h3>Indoor cabinet</h3><p><strong>'+escape(fitLabels[p.cabinet])+'</strong> · '+escape(p.why)+'</p>'+variantText+'<p>'+sourceTime+'</p><div class="dialog-actions"><a class="primary" href="'+escape(productURL(p))+'">View at McKenzie</a></div>';
  $("detailsDialog").showModal();
}

function syncFlagPills(){
  const current=new Set($("flags").value.trim().split(""));
  for(const b of document.querySelectorAll("#regexFlagPills [data-flag]")){
    b.setAttribute("aria-pressed",String(current.has(b.dataset.flag)));
  }
}

let currentWorker=null;
function runRegex(apply){
  if(!ready) return;
  const pattern=$("pattern").value,flags=$("flags").value.trim();
  if(currentWorker){currentWorker.terminate();currentWorker=null;}
  if($("regexPreview")) $("regexPreview").hidden=true;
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
    if($("regexPreview")){
      const sample=res.ids.slice(0,4).map(h=>byHandle.get(h)?.name).filter(Boolean);
      if(sample.length){$("regexPreview").textContent="Sample matches: "+sample.join(" · ");$("regexPreview").hidden=false;}
    }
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
  $("guideStep").innerHTML='<p class="eyebrow">Step '+(guideIndex+1)+' of '+guide.length+'</p><h3>'+title+'</h3><p>'+desc+'</p><div class="dialog-actions"><button type="button" class="outline" id="guideApply">'+action+'</button></div>';
  $("guideApply").onclick=()=>{guide[guideIndex][3]();$("guideDialog").close();$("catalog").scrollIntoView({block:"start"});};
  if($("guideProgress")){
    [...$("guideProgress").children].forEach((bar,idx)=>bar.classList.toggle("active",idx<=guideIndex));
  }
  $("guideBack").disabled=guideIndex===0;$("guideNext").textContent=guideIndex===guide.length-1?"Done":"Next";
  write(tabSeed+"guide",guideIndex);
}

for(const id of ["search","kind","cabinet","sun","window","basis","height","budget","stock","sort"])$(id).addEventListener(["search","budget","height"].includes(id)?"input":"change",refresh);
$("reset").onclick=reset;
for(const b of document.querySelectorAll("[data-scope]")) b.onclick=()=>{
  if(view==="saved")showView("browse");
  setScope(b.dataset.scope);$("kind").value="";refresh();
};
$("filterToggle").onclick=()=>{
  const open=$("filterPanel").classList.toggle("open");
  $("filterToggle").setAttribute("aria-expanded",String(open));
  $("filterToggle").firstChild.textContent=open?"Hide filters ":"Filters ";
};
$("heroCabinet").onclick=()=>{if(view==="saved")showView("browse");setScope("seeds");reset();$("cabinet").value="good";refresh();$("catalog").scrollIntoView({block:"start"});};
$("gridView").onclick=()=>{settings.layout="grid";updateSettings();};
$("tableView").onclick=()=>{settings.layout="list";updateSettings();};
$("openCompare").onclick=showComparison;
$("clearCompare").onclick=()=>{compare.clear();updateCount();$("count").setAttribute("tabindex","-1");$("count").focus({preventScroll:true});};
for(const b of document.querySelectorAll("[data-quick]")) b.onclick=()=>{
  if(view==="saved")showView("browse");else reset();
  setScope("seeds");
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
$("regexButton").onclick=()=>{syncFlagPills();$("regexDialog").showModal();};
$("testRegex").onclick=()=>runRegex(false);$("applyRegex").onclick=()=>runRegex(true);
$("pattern").addEventListener("keydown",e=>{if(e.key==="Enter")runRegex(true);});
$("flags").addEventListener("input",syncFlagPills);
for(const b of document.querySelectorAll("[data-preset]")) b.onclick=()=>{$("pattern").value=b.dataset.preset;runRegex(false);};
for(const b of document.querySelectorAll("[data-flag]")) b.onclick=()=>{
  const order=["i","m","s","u"];
  const set=new Set($("flags").value.trim().split("").filter(x=>order.includes(x)));
  if(set.has(b.dataset.flag)) set.delete(b.dataset.flag); else set.add(b.dataset.flag);
  $("flags").value=order.filter(f=>set.has(f)).join("");
  syncFlagPills();
};
if($("themeQuick")) $("themeQuick").onclick=()=>{
  const order=["system","light","dark"];
  settings.theme=order[(order.indexOf(settings.theme)+1)%order.length];
  updateSettings();
};
$("theme").onchange=e=>{settings.theme=e.target.value;updateSettings();};
if($("accent")) $("accent").onchange=e=>{settings.accent=e.target.value;updateSettings();};
if($("reduceMotion")) $("reduceMotion").onchange=e=>{settings.reduceMotion=e.target.checked;updateSettings();};
$("perPage").onchange=e=>{settings.perPage=Number(e.target.value);updateSettings();};
$("compact").onchange=e=>{settings.compact=e.target.checked;updateSettings();};
$("resetSettings").onclick=()=>{settings={...defaults};updateSettings();showToast("Settings restored.");};
$("cards").onclick=e=>{const btn=e.target.closest("button");if(!btn)return;
  if(btn.hasAttribute("data-clear")){reset();return;}
  if(btn.dataset.details){showProduct(byHandle.get(btn.dataset.details));return;}
  if(btn.dataset.compare){
    const id=btn.dataset.compare;
    if(compare.has(id))compare.delete(id);
    else if(compare.size>=4){showToast("You can compare up to four products.");return;}
    else compare.add(id);
    updateCount();
    [...$("cards").querySelectorAll("[data-compare]")].find(b=>b.dataset.compare===id)?.focus({preventScroll:true});
    return;
  }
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
    const featured=byHandle.get("radish-german-giant");
    if(featured){
      const img=safeImage(featured.image);
      if(img){const u=new URL(img);u.searchParams.set("width","960");$("featureImage").src=u.href;$("featureImage").alt=featured.name;}
      $("featureName").textContent=featured.name;
      $("featureTime").textContent=growLabel(featured)+" · "+formatPrice(featured)+" CAD";
      $("featureDetails").disabled=false;
      $("featureDetails").onclick=()=>showProduct(featured);
    }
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
