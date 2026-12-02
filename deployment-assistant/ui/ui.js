"use strict";
const $=id=>document.getElementById(id);
const say=(value)=>{$("status").textContent=value;};
let token,revision=0,busy=false;
function buttons(disabled){ for(const item of document.querySelectorAll("button"))item.disabled=disabled; }
async function work(label,action){if(busy)return;busy=true;buttons(true);say(label);
  try{await action();}catch(e){say(String(e.message||e));}finally{busy=false;buttons(false);}}
function invalidate(){revision++;token=undefined;$("plan").hidden=true;}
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
    const title=document.createElement("strong");title.textContent=row.name+" · Port "+row.port+" · "+(row.lan?"LAN":"This PC only");item.append(title,document.createElement("br"));
    for(const cmd of ["start","stop","restart","open","logs","status"]){
      const b=document.createElement("button");b.type="button";b.textContent=cmd[0].toUpperCase()+cmd.slice(1);
      b.onclick=()=>work("Running "+cmd+"…",async()=>{
        $("links").replaceChildren();
        $("logs").hidden=true;
        const result=await window.deploy.action(row.name,cmd);
        if(result.local){showLinks(result);say("Catalog verified.");}
        else if(cmd==="logs"){$("logs").textContent=result.output||"No logs returned.";$("logs").hidden=false;say("Logs loaded.");}
        else if(cmd==="status")say(result.output.trim()?"Docker reports a running container.":"No running container found.");
        else say("Instance stopped.");
      });item.append(b);
    }
    $("instances").append(item);
  }
  if(!$("instances").children.length)$("instances").textContent="No assistant-created instances yet.";
}
$("setup").addEventListener("input",invalidate);
$("setup").addEventListener("submit",event=>{event.preventDefault();work("Checking Docker and verifying the bundled source…",async()=>{
  const version=revision;
  const plan=await window.deploy.preview({name:$("name").value,port:Number($("port").value),lan:$("lan").checked});
  if(version!==revision){say("Settings changed. Preview again.");return;}
  token=plan.token;
  $("preview-data").textContent="Instance: "+plan.row.name+"\nBinding: "+plan.binding+"\nSource commit: "+plan.commit+"\nArchive SHA-256: "+plan.sha256;
  $("plan").hidden=false;say("Plan ready. No deployment changes have been made.");
});});
$("deploy").onclick=()=>work("Building and starting Docker, then verifying the catalog…",async()=>{
  const approved=token;invalidate();$("links").replaceChildren();
  try{const result=await window.deploy.deploy(approved);showLinks(result);say("Deployment verified. Use Open below, or copy the address.");}
  finally{await list();}
});
$("refresh").onclick=()=>work("Reading instances…",async()=>{await list();say("List refreshed.");});
window.deploy.info().then(x=>{$("provenance").textContent="Bundled source commit: "+x.commit;return list();}).catch(e=>say(e.message));
