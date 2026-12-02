"use strict";
const {app,BrowserWindow,ipcMain,session,shell,protocol,Menu}=require("electron");
const path=require("node:path");
const fs=require("node:fs/promises");
const {spawn}=require("node:child_process");
const {createHash,randomUUID,randomBytes}=require("node:crypto");
const {request}=require("node:http");
const {networkInterfaces}=require("node:os");
const {config,compose,dockerArgs,manifest}=require("./model.cjs");
const uiOrigin="material-setup://assistant";
const smoke=process.argv.includes("--smoke-test");
let base,bundle,meta,win;
const jobs=new Set();
const approvals=new Map();
const sha=b=>createHash("sha256").update(b).digest("hex");
async function source(){const raw=await fs.readFile(path.join(bundle,"source.zip"));if(sha(raw)!==meta.sourceSha256)throw Error("Bundled source checksum failed.");return raw;}
function run(file,args,cwd,timeout=120000) {
  if(process.platform!=="win32")return Promise.reject(Error("Deployment actions require Windows and Docker Desktop."));
  const docker=file==="docker";
  const program=docker?path.join(process.env.ProgramFiles||"C:\\Program Files","Docker","Docker","resources","bin","docker.exe"):
    path.join(process.env.SystemRoot||"C:\\Windows","System32","WindowsPowerShell","v1.0","powershell.exe");
  const childEnv={...process.env};
  delete childEnv.DOCKER_HOST;delete childEnv.DOCKER_CONTEXT;
  const params=docker?["--host","npipe:////./pipe/dockerDesktopLinuxEngine",...args]:args;
  return new Promise((resolve,reject)=>{
    const child=spawn(program,params,{cwd,env:childEnv,windowsHide:true,shell:false,stdio:["ignore","pipe","pipe"]});
    let output="";
    for (const stream of [child.stdout, child.stderr]) stream.on("data", data=>{output=(output+data.toString()).slice(-25000);});
    const timer=setTimeout(()=>{child.kill();reject(Error(file+" timed out."+output));},timeout);
    child.once("error",e=>{clearTimeout(timer);reject(Error(file+" couldn’t start: "+e.message));});
    child.once("close",code=>{clearTimeout(timer);if(code===0)resolve(output);else reject(Error(output.trim()||file+" exited with code "+code));});
  });
}
const dirFor=row=>path.join(base,config(row).name);
async function saved(name){
  const row=JSON.parse(await fs.readFile(path.join(dirFor({name,port:1024,lan:false}),"instance.json"),"utf8"));
  if(config(row).name!==name || row.owner!=="material-seeds-assistant-v1" || (!/^[0-9a-f]{64}$/.test(row.catalogSha256) || !/^[0-9a-f]{24}$/.test(row.id)))throw Error("Not an instance created by this assistant.");
  return row;
}
async function lock(name,fn){if(jobs.has(name))throw Error("An operation is already running for this instance.");jobs.add(name);try{return await fn();}finally{jobs.delete(name);}}
function addresses(row){
  const local="http://127.0.0.1:"+row.port+"/";
  const remote=row.lan?Object.values(networkInterfaces()).flat().filter(x=>x?.family==="IPv4"&&!x.internal).map(x=>"http://"+x.address+":"+row.port+"/"):[];
  return {local,lan:[...new Set(remote)]};
}
function healthyOnce(row){
  return new Promise((resolve,reject)=>{
    const req=request({hostname:"127.0.0.1",port:row.port,path:"/catalog.json",method:"GET",timeout:1900},res=>{
      if(res.statusCode!==200){res.resume();reject(Error("Catalog HTTP "+res.statusCode));return;}
      let size=0;const chunks=[];
      res.on("data",b=>{size+=b.length;if(size>5000000)req.destroy(Error("Catalog response too large."));else chunks.push(b);});
      res.on("error",reject);
      res.on("end",()=>{try{const body=Buffer.concat(chunks);const parsed=JSON.parse(body);if(!Array.isArray(parsed.products)||parsed.products.length<400||sha(body)!==row.catalogSha256)throw Error("HTTP endpoint does not match this deployment’s catalog SHA-256.");resolve(parsed.products.length);}catch(e){reject(e);}});
    });
    req.on("timeout",()=>req.destroy(Error("HTTP request timed out.")));req.on("error",reject);req.end();
  });
}
async function health(row,attempts=12){
  let last;
  for(let i=0;i<attempts;i++){try{return {products:await healthyOnce(row),...addresses(row)};}catch(e){last=e;if(i+1<attempts)await new Promise(r=>setTimeout(r,800));}}
  throw Error("Docker did not serve the expected catalog: "+last.message);
}
const api={
  info:async()=>({commit:meta.commit,platform:process.platform}),
  instances:async()=>{
    const dirs=await fs.readdir(base,{withFileTypes:true});
    const rows=await Promise.all(dirs.filter(d=>d.isDirectory()).map(d=>saved(d.name).catch(()=>null)));
    return rows.filter(Boolean).map(({name,port,lan,commit})=>({name,port,lan,commit}));
  },
  preview:async input=>{
    const row=config(input);
    await source();
    try{await fs.stat(dirFor(row));throw Error("An instance or unrecognized directory already uses this name.");}catch(e){if(e.code!=="ENOENT")throw e;}
    await run("docker",["compose","version"],base,10000);
    await run("docker",["info","--format","{{.ServerVersion}}"],base,16000);
    const all=await api.instances();
    if(all.some(x=>x.port===row.port))throw Error("A managed instance already uses this port.");
    approvals.clear();const token=randomUUID();approvals.set(token,{row,expires:Date.now()+300000});
    return {token,row,commit:meta.commit,sha256:meta.sourceSha256,
      binding:(row.lan?"All IPv4 interfaces (including LAN)":"This PC only")+" · TCP "+row.port};
  },
  deploy:async token=>{
    const a=approvals.get(token);approvals.delete(token);
    if(!a||Date.now()>a.expires)throw Error("The plan expired. Preview it again.");
    const row={...a.row,id:randomBytes(12).toString("hex")};
    return lock(row.name,async()=>{
      const cwd=dirFor(row);
      if((await api.instances()).some(x=>x.port===row.port))throw Error("A managed instance already uses this port.");
      const bytes=await source();
      await fs.mkdir(cwd);
      try{
        await fs.writeFile(path.join(cwd,"source.zip"),bytes,{flag:"wx"});
        await run("powershell.exe",["-NoLogo","-NoProfile","-NonInteractive","-Command",
          "$ErrorActionPreference='Stop'; Expand-Archive -LiteralPath 'source.zip' -DestinationPath 'source'"],cwd);
        if(sha(await fs.readFile(path.join(cwd,"source","site","catalog.json")))!==meta.catalogSha256)
          throw Error("Extracted catalog checksum failed.");
        await fs.writeFile(path.join(cwd,"compose.json"),compose(row),{flag:"wx"});
        await fs.writeFile(path.join(cwd,"instance.json"),JSON.stringify({...row,owner:"material-seeds-assistant-v1",commit:meta.commit,catalogSha256:meta.catalogSha256}),{flag:"wx"});
        await run("docker",dockerArgs(row,"deploy"),cwd,240000);
        return await health(await saved(row.name));
      }catch(e){throw Error(e.message+" The assistant left its work directory intact for inspection; it did not remove anything.");}
    });
  },
  action:async (name,action)=>{
    if(!["start","stop","restart","open","logs","status"].includes(action))throw Error("Unrecognized action.");
    const row=await saved(name);
    return lock(row.name,async()=>{
      if(action==="open"){const result=await health(row,1);await shell.openExternal(result.local);return result;}
      const cwd=dirFor(row);
      if(await fs.readFile(path.join(cwd,"compose.json"),"utf8")!==compose(row))throw Error("Instance configuration was modified; no Docker action was taken.");
      const output=await run("docker",dockerArgs(row,action),cwd);
      return ["start","restart"].includes(action)?await health(row):{output};
    });
  },
};
protocol.registerSchemesAsPrivileged([{scheme:"material-setup",privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
function allowed(url){
  try{const u=new URL(url);return u.protocol==="material-setup:"&&u.hostname==="assistant"&&!u.port&&!u.username&&!u.password&&!u.search&&["/","/index.html","/ui.js","/style.css"].includes(u.pathname);}catch{return false;}
}
async function main(){
  bundle=app.isPackaged?path.join(process.resourcesPath,"bundle"):path.join(__dirname,"bundle");
  meta=manifest(JSON.parse(await fs.readFile(path.join(bundle,"manifest.json"),"utf8")));
  if(smoke)await source();
  base=path.join(app.getPath("userData"),"instances");
  if(!smoke)await fs.mkdir(base,{recursive:true,mode:0o700});
  const s=session.defaultSession;
  s.webRequest.onBeforeRequest((d,cb)=>cb({cancel:!allowed(d.url)}));
  s.setPermissionRequestHandler((_c,_p,cb)=>cb(false));s.setPermissionCheckHandler(()=>false);
  s.protocol.handle("material-setup",async req=>{
    if(!allowed(req.url)||req.method!=="GET")return new Response("Not found",{status:404});
    const n=new URL(req.url).pathname.slice(1)||"index.html";
    const types={"index.html":"text/html","ui.js":"text/javascript","style.css":"text/css"};
    return new Response(await fs.readFile(path.join(__dirname,"ui",n)),{headers:{"Content-Type":types[n]+"; charset=utf-8",
      "Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'",
      "X-Content-Type-Options":"nosniff"}});
  });
  Menu.setApplicationMenu(null);
  win=new BrowserWindow({width:1000,height:800,minWidth:610,minHeight:520,show:!smoke,
    webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,devTools:false,webviewTag:false,preload:path.join(__dirname,"preload.cjs")}});
  win.webContents.setWindowOpenHandler(()=>({action:"deny"}));
  win.webContents.on("will-navigate",e=>e.preventDefault());win.webContents.on("will-redirect",e=>e.preventDefault());
  for(const [key,fn] of Object.entries(api))ipcMain.handle("deployment:"+key,(event,...args)=>{
    if(event.sender!==win.webContents||event.senderFrame?.url!==uiOrigin+"/")throw Error("Untrusted request.");
    if(smoke&&key!=="info")return key==="instances"?[]:Promise.reject(Error("Actions unavailable in smoke mode."));
    return fn(...args);
  });
  await win.loadURL(uiOrigin+"/");
  if(smoke){
    const result=await win.webContents.executeJavaScript("(async()=>({ info:await window.deploy.info(), title:document.querySelector('h1').textContent, nodeFree: typeof require==='undefined' }))()");
    if(result.info.commit!==meta.commit||!result.nodeFree||!result.title.includes("Deployment"))throw Error("Deployment assistant renderer smoke failed.");
    if(process.env.MATERIAL_DEPLOY_SMOKE_RECEIPT)await fs.writeFile(process.env.MATERIAL_DEPLOY_SMOKE_RECEIPT,JSON.stringify(result),{flag:"wx"});
    console.log("Deployment assistant smoke passed.");
    app.exit(0);
  }
}
app.whenReady().then(main).catch(e=>{console.error(e);app.exit(1);});
app.on("window-all-closed",()=>app.quit());
