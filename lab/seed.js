const L=require('./lib'),fs=require('fs'),path=require('path');(async()=>{const {chromium}=require('playwright');const O=path.join(__dirname,'out');fs.mkdirSync(O+'/w0',{recursive:true});
const S=await L.boot(path.join(__dirname,'..'),{dir:O+'/w0'}),b=await chromium.launch(),p=await L.enter(b,S,'Admin',L.PW);
await p.waitForFunction(()=>!window._worldHold&&gameMaps.vila_real&&gameMaps.vila_real.c12&&gameMaps.base_guilda&&gameMaps.bairro_guildas,null,{timeout:120000});await L.sleep(3000);await p.evaluate(()=>saveDataLogic(true,true));await L.sleep(3000);
const w=await p.evaluate(()=>JSON.stringify({maps:gameMaps,npcDB,itemDB}));fs.writeFileSync(O+'/w0.json',w);console.log(w.length,p.errs);
await b.close();S.srv.kill('SIGTERM');await L.sleep(2500);process.exit()})().catch((e)=>{console.error(e);process.exit(1)});
