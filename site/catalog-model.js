export const fitLabels = {good:"Good candidate",possible:"Possible with care",stretch:"Usually a stretch",unknown:"Not enough info",na:"Not a crop"};
export const metricLabels = {harvest:"Harvest",maturity:"Maturity",bloom:"Bloom",germination:"Germination",growingHeight:"Growing height",depth:"Planting depth",spacing:"Plant spacing",seed:"Seed"};
const fit={good:0,possible:1,stretch:2,unknown:3,na:4};
const collator=new Intl.Collator("en-CA",{numeric:true, sensitivity:"base"});
const cropKinds=new Set(["Vegetables","Herbs","Flowers","Seeds & growing kits"]);
const isCrop=p=>cropKinds.has(p.kind);
const recommended=(a,b)=>(Number(!isCrop(a))-Number(!isCrop(b)))||(Number(!a.inStock)-Number(!b.inStock))||((fit[a.cabinet]??4)-(fit[b.cabinet]??4))||(Number(!a.days)-Number(!b.days));
const orderName=(a,b)=>collator.compare(a.name,b.name);
const maybeNum=(a,b,desc=false)=>a==null ? b==null?0:1 : b==null?-1:desc?b-a:a-b;
export const growLabel=p=>p.metric && p.details?.[p.metric] ? metricLabels[p.metric]+": "+p.details[p.metric] : "Timing not listed";
export const keywords=p=>[p.name,p.kind,p.type,...p.plantType,...p.sun,...p.planting,...p.color].join(" ");
export const normalize=s=>s.toLocaleLowerCase("en-CA").normalize("NFKD").replace(/\p{M}/gu,"");
export function listedHeightLimit(p){
  if(Object.hasOwn(p,"heightMaxCm")) return p.heightMaxCm;
  if(!p.height || p.height.includes("+")) return null;
  const values=p.height.match(/\d+/g);
  return values?.length ? Math.max(...values.map(Number)) : null;
}
export function selectProducts(products,f={}) {
  const words=normalize(f.q??"").trim().split(/\s+/).filter(Boolean);
  const items=products.filter(p=> {
    if((f.saved && !f.saved.has(p.handle)) || (f.stock && !p.inStock) || (f.kind && p.kind!==f.kind) || (f.fit && p.cabinet!==f.fit) || (f.sun && !p.sun.includes(f.sun))) return false;
    if(f.scope && ((f.scope==="seeds" && !isCrop(p)) || (f.scope==="supplies" && isCrop(p)) || (!["all","seeds","supplies"].includes(f.scope) && p.kind!==f.scope))) return false;
    const height=listedHeightLimit(p);
    if(f.height!=null && (height==null || height>f.height)) return false;
    if(f.budget!==null && f.budget!==undefined && (p.price==null || p.price>f.budget)) return false;
    const basis=p.basis??(p.metric?"unspecified":null);
    if(f.basis && basis!==f.basis) return false;
    if((f.window==="known" && !p.days) || (f.window==="missing" && p.days)) return false;
    if(/^\d+$/.test(f.window??"") && (p.days?.[1]==null || p.days[1]>Number(f.window) || (basis==="transplant"&&!f.basis))) return false;
    if(f.regex && !f.regex.has(p.handle)) return false;
    const joined=normalize(keywords(p));
    return words.every(w=>joined.includes(w));
  });
  const timeOrder=(a,b,desc)=>(((a.basis==="transplant")-(b.basis==="transplant"))&&a.days&&b.days)?Number(a.basis==="transplant")-Number(b.basis==="transplant"):maybeNum(desc?(a.days?.[1]??a.days?.[0]):a.days?.[0],desc?(b.days?.[1]??b.days?.[0]):b.days?.[0],desc);
  const sorters={recommended,name:orderName,reverse:(a,b)=>orderName(b,a),fast:(a,b)=>timeOrder(a,b,false),slow:(a,b)=>timeOrder(a,b,true),cheap:(a,b)=>maybeNum(a.price,b.price),premium:(a,b)=>maybeNum(a.price,b.price,true),fit:(a,b)=>fit[a.cabinet]-fit[b.cabinet]};
  return items.sort((a,b)=>(sorters[f.sort]??orderName)(a,b)||orderName(a,b));
}
export function pageInfo(length,requested,size){
  const pages=Math.max(1,Math.ceil(length/size)), page=Math.max(1,Math.min(requested,pages));
  return {pages,page,start:(page-1)*size,end:Math.min(page*size,length)};
}
const money=new Intl.NumberFormat("en-CA",{style:"currency",currency:"CAD",currencyDisplay:"narrowSymbol"});
export const formatPrice=p=>p.price==null?"Price not listed":money.format(p.price/100)+(p.maxPrice!==p.price&&p.maxPrice!=null?"–"+money.format(p.maxPrice/100):"");
export const productURL=p=>"https://mckenzieseeds.com/products/"+encodeURIComponent(p.handle);
export function csv(list){
  const cell=s=>{s=String(s??"");return '"'+(/^[=@+\-\t\r]/.test(s)?"'":"")+s.replaceAll('"','""')+'"'};
  const rows=[["Name","Category","CAD min","CAD max","Availability","Growing time","Germination","Cabinet","McKenzie URL"],...list.map(p=>[p.name,p.kind,p.price==null?"":(p.price/100).toFixed(2),p.maxPrice==null?"":(p.maxPrice/100).toFixed(2),p.inStock?"In stock":"Not listed in stock",growLabel(p),p.details.germination,fitLabels[p.cabinet],productURL(p)])];
  return rows.map(row=>row.map(cell).join(",")).join("\r\n")+"\r\n";
}
