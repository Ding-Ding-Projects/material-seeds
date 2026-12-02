"use strict";
const {contextBridge,ipcRenderer}=require("electron");
contextBridge.exposeInMainWorld("deploy",Object.freeze({
  info:()=>ipcRenderer.invoke("deployment:info"),
  instances:()=>ipcRenderer.invoke("deployment:instances"),
  preview:row=>ipcRenderer.invoke("deployment:preview",row),
  deploy:token=>ipcRenderer.invoke("deployment:deploy",token),
  action:(name,action)=>ipcRenderer.invoke("deployment:action",name,action),
}));
