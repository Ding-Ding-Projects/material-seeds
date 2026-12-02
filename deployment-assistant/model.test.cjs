"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const {config,compose,dockerArgs,manifest}=require("./model.cjs");
test("only bounded plain names and numeric ports pass",()=>{
  assert.deepEqual(config({name:"garden-2",port:8080,lan:false}),{name:"garden-2",port:8080,lan:false});
  for(const name of ["-x","../x","a;x","a ","a-","x--a","CON","con","lpt1","a".repeat(37)])assert.throws(()=>config({name,port:8080,lan:false}));
  for(const port of [80,65536,"8080",1.1])assert.throws(()=>config({name:"garden",port,lan:false}));
});
test("loopback default and explicit LAN bind",()=>{
  for(const lan of [true,false]){
    const row={name:"garden",port:8144,lan,id:"a".repeat(24)};
    assert.deepEqual(JSON.parse(compose(row)).services.catalog.ports[0],{target:8080,published:"8144",host_ip:lan?"0.0.0.0":"127.0.0.1",protocol:"tcp"});
    assert.deepEqual(dockerArgs(row,"deploy"),["compose","-p","material-seeds-garden-"+"a".repeat(24),"-f","compose.json","up","-d","--build"]);
    assert.throws(()=>dockerArgs(row,"delete"));
  }
});
test("checksum receipt validates algorithm lengths",()=>{
  const f={commit:"f".repeat(40),sourceSha256:"a".repeat(64),catalogSha256:"b".repeat(64)};
  assert.equal(manifest(f),f);assert.throws(()=>manifest({...f,catalogSha256:"no"}));
});
