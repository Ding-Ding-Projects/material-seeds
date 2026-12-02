"use strict";
const $=id=>document.getElementById(id);
const say=(value)=>{$("status").textContent=value;};
let token,revision=0,busy=false;

const prefKey="material-seeds-da-prefs";
let prefs={theme:"system",motion:true};
try{prefs={...prefs,...JSON.parse(localStorage.getItem(prefKey)||"{}")};}catch{}

function applyPrefs(){
  if(prefs.theme==="system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme=prefs.theme;
  if(prefs.motion) delete document.documentElement.dataset.motion;
  else document.documentElement.dataset.motion="reduced";
  if($("daTheme")) $("daTheme").textContent="Theme: "+({system:"Auto",light:"Light",dark:"Dark"}[prefs.theme]||"Auto");
  if($("daMotion")) $("daMotion").textContent="Motion: "+(prefs.motion?"On":"Off");
  try{localStorage.setItem(prefKey,JSON.stringify(prefs));}catch{}
}

function setStepper(stage){
  const s1=$("step1"),s2=$("step2"),s3=$("step3");
  if(!s1||!s2||!s3)return;
  s1.className="step done";
  s2.className=stage==="configure"?"step active":"step done";
  s3.className=stage==="review"?"step active":stage==="deployed"?"step done":"step";
}

function syncLanHint(){
  if($("lanWarning")) $("lanWarning").classList.toggle("warn-active",$("lan").checked);
}

function buttons(disabled){ for(const item of document.querySelectorAll("button"))item.disabled=disabled; }
async function work(label,action){if(busy)return;busy=true;buttons(true);if($("activityDot"))$("activityDot").classList.add("busy");say(label);
  try{await action();}catch(e){say(String(e.message||e));}finally{busy=false;buttons(false);if($("activityDot"))$("activityDot").classList.remove("busy");}}
function invalidate(){revision++;token=undefined;$("plan").hidden=true;setStepper("configure");}
function showLinks(result){
  $("links").replaceChildren();
  if(!result?.local)return;
  const labels=document.createElement("p");
  labels.textContent="Verified "+result.products+" listings at "+result.local+
    (result.lan.length?"; LAN addresses (reachability depends on firewall): "+result.lan.join(", "):"");
  $("links").append(labels);
}
async function list(){
  $("instances").replaceChildren();
  for(const row of await window.deploy.instances()){
    const item=document.createElement("div");item.className="instance";
    const meta=document.createElement("div");meta.className="instance-meta";
    const title=document.createElement("strong");title.textContent=row.name+" · Port "+row.port;
    const badge=document.createElement("span");badge.className="status-pill "+(row.lan?"warn":"ok");badge.textContent=row.lan?"LAN exposed":"This PC only";
    meta.append(title,badge);
    const actions=document.createElement("div");actions.className="instance-actions";
    for(const cmd of ["open","start","stop","restart","logs","status"]){
      const b=document.createElement("button");b.type="button";b.textContent=cmd[0].toUpperCase()+cmd.slice(1);
      if(cmd==="open") b.className="primary-action";
      b.onclick=()=>work("Running "+cmd+"…",async()=>{
        $("links").replaceChildren();
        $("logs").hidden=true;
        const result=await window.deploy.action(row.name,cmd);
        if(result.local){showLinks(result);say("Catalog verified.");}
        else if(cmd==="logs"){$("logs").textContent=result.output||"No logs returned.";$("logs").hidden=false;say("Logs loaded.");}
        else if(cmd==="status")say(result.output.trim()?"Docker reports a running container.":"No running container found.");
        else say("Instance stopped.");
      });
      actions.append(b);
    }
    item.append(meta,actions);
    $("instances").append(item);
  }
  if(!$("instances").children.length){
    const empty=document.createElement("div");empty.className="instance-empty";empty.textContent="No assistant-created instances yet.";
    $("instances").append(empty);
  }
}
if($("daTheme")) $("daTheme").onclick=()=>{const o=["system","light","dark"];prefs.theme=o[(o.indexOf(prefs.theme)+1)%o.length];applyPrefs();};
if($("daMotion")) $("daMotion").onclick=()=>{prefs.motion=!prefs.motion;applyPrefs();};
$("lan").addEventListener("change",syncLanHint);
$("setup").addEventListener("input",invalidate);
$("setup").addEventListener("submit",event=>{event.preventDefault();work("Checking Docker and verifying the bundled source…",async()=>{
  const version=revision;
  const plan=await window.deploy.preview({name:$("name").value,port:Number($("port").value),lan:$("lan").checked});
  if(version!==revision){say("Settings changed. Preview again.");return;}
  token=plan.token;
  $("preview-data").textContent="Instance: "+plan.row.name+"\nBinding: "+plan.binding+"\nSource commit: "+plan.commit+"\nArchive SHA-256: "+plan.sha256;
  $("plan").hidden=false;setStepper("review");say("Plan ready. No deployment changes have been made.");
});});
$("deploy").onclick=()=>work("Building and starting Docker, then verifying the catalog…",async()=>{
  const approved=token;invalidate();$("links").replaceChildren();
  try{const result=await window.deploy.deploy(approved);showLinks(result);setStepper("deployed");say("Deployment verified. Use Open below, or copy the address.");}
  finally{await list();}
});
$("refresh").onclick=()=>work("Reading instances…",async()=>{await list();say("List refreshed.");});
applyPrefs();
syncLanHint();
setStepper("configure");
window.deploy.info().then(x=>{$("provenance").textContent="Bundled commit: "+x.commit.slice(0,10);return list();}).catch(e=>say(e.message));
