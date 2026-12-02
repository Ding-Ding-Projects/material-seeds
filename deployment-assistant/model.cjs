"use strict";
function config(value) {
  const { name, port, lan } = value || {};
  if (typeof name !== "string" || !/^[a-z][a-z0-9-]{0,35}$/.test(name) || name.endsWith("-") || name.includes("--") || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(name))
    throw Error("Use 1–36 lowercase letters and numbers, with optional single hyphens, starting with a letter.");
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error("Use a port from 1024 to 65535.");
  if (typeof lan !== "boolean") throw Error("Choose a network binding.");
  return { name, port, lan };
}
function compose(row) {
  const {port,lan} = config(row);
  return JSON.stringify({services:{catalog:{build:{context:"./source",dockerfile:"Dockerfile"},
    ports:[{target:8080,published:String(port),host_ip:lan?"0.0.0.0":"127.0.0.1",protocol:"tcp"}],
    restart:"unless-stopped",security_opt:["no-new-privileges:true"]}}},null,2)+"\n";
}
function dockerArgs(row, action) {
  const {name}=config(row);
  if(!/^[0-9a-f]{24}$/.test(row.id))throw Error("Invalid managed project identity.");
  const opts={start:["up","-d"],deploy:["up","-d","--build"],stop:["stop"],restart:["restart"],logs:["logs","--no-color","--tail","125"],status:["ps","-q"]};
  if (!Object.hasOwn(opts,action)) throw Error("Unknown instance action.");
  return ["compose","-p","material-seeds-"+name+"-"+row.id,"-f","compose.json",...opts[action]];
}
function manifest(value) {
  if(!value || !/^[0-9a-f]{40}$/.test(value.commit) ||
    !/^[0-9a-f]{64}$/.test(value.sourceSha256) || !/^[0-9a-f]{64}$/.test(value.catalogSha256))
    throw Error("Bundled source manifest is incomplete.");
  return value;
}
module.exports={config,compose,dockerArgs,manifest};
