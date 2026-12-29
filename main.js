// Aplicația „Drum de munte”: o fereastră doar pentru joc, pe placa video cea mai bună din laptop, cu prioritate mai mare
const {app,BrowserWindow,Menu,protocol,net,powerSaveBlocker,shell}=require('electron'),path=require('path'),os=require('os'),fs=require('fs'),{pathToFileURL}=require('url');
const NET='https://andrei1000z.github.io/drum-de-munte/',proba=process.argv.find(a=>a.startsWith('--proba=')),sw=app.commandLine;
sw.appendSwitch('force_high_performance_gpu');            // placa dedicată, nu cea integrată
sw.appendSwitch('ignore-gpu-blocklist');sw.appendSwitch('enable-gpu-rasterization');sw.appendSwitch('enable-zero-copy');
sw.appendSwitch('disable-renderer-backgrounding');sw.appendSwitch('disable-background-timer-throttling');
sw.appendSwitch('autoplay-policy','no-user-gesture-required');sw.appendSwitch('disable-features','CalculateNativeWinOcclusion,WebRtcHideLocalIpsWithMdns');
if(proba)sw.appendSwitch('enable-unsafe-swiftshader');
if(!app.requestSingleInstanceLock())app.quit();
protocol.registerSchemesAsPrivileged([{scheme:'joc',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
let win;
app.whenReady().then(()=>{
 Menu.setApplicationMenu(null);app.setAppUserModelId('ro.drumdemunte.joc');
 // copia din aplicație, folosită doar fără internet
 const base=path.join(__dirname,'joc');protocol.handle('joc',r=>{const f=path.normalize(path.join(base,decodeURIComponent(new URL(r.url).pathname)));return f.startsWith(base)?net.fetch(pathToFileURL(f.endsWith(path.sep)?f+'index.html':f).toString()):new Response('',{status:403})});
 win=new BrowserWindow({width:1600,height:900,fullscreen:!proba,show:false,backgroundColor:'#24343f',title:'Drum de munte',icon:path.join(__dirname,'icon.png'),webPreferences:{backgroundThrottling:false,sandbox:true,contextIsolation:true}});
 const w=win.webContents;w.setUserAgent(w.getUserAgent()+' DrumDeMunte/1');win.once('ready-to-show',()=>win.show());
 let local=false;const off=()=>{if(!local){local=true;win.loadURL('joc://local/index.html')}};
 w.on('did-fail-load',(e,c,d,u,main)=>{if(main&&c!==-3)off()});w.on('did-navigate',(e,u,code)=>{if(code>=400)off()});
 w.setWindowOpenHandler(({url})=>{if(/^https:/.test(url))shell.openExternal(url);return{action:'deny'}});
 w.on('will-navigate',(e,u)=>{if(!u.startsWith(NET)&&!u.startsWith('joc://'))e.preventDefault()});
 // F11 sau Alt+Enter: fereastră / tot ecranul; Ctrl+R: reîncarcă
 w.on('before-input-event',(e,k)=>{if(k.type!=='keyDown')return;if(k.key==='F11'||k.alt&&k.key==='Enter'){win.setFullScreen(!win.isFullScreen());e.preventDefault()}else if(k.control&&k.key.toLowerCase()==='r'){w.reload();e.preventDefault()}});
 w.on('render-process-gone',(e,d)=>{if(d.reason!=='clean-exit'&&!proba)setTimeout(()=>w.reload(),800)});
 win.loadURL(NET).catch(()=>{});powerSaveBlocker.start('prevent-display-sleep');
 setTimeout(()=>{for(const p of app.getAppMetrics())if(p.type==='GPU'||p.type==='Tab'||p.type==='Browser')try{os.setPriority(p.pid,os.constants.priority.PRIORITY_ABOVE_NORMAL)}catch(e){}},6000);
 if(proba){const out=proba.slice(8),t0=Date.now(),log=[];w.on('console-message',(e,l,m)=>{if(l>1&&log.length<20)log.push(m)});const it=setInterval(async()=>{const go=await w.executeJavaScript("document.getElementById('go')?.textContent||''").catch(()=>'');if(go!=='Începe'&&Date.now()-t0<240000)return;clearInterval(it);
   await w.executeJavaScript("document.getElementById('go').click()").catch(()=>0);await new Promise(r=>setTimeout(r,20000));const st=await w.executeJavaScript("({go:document.getElementById('go').textContent,info:document.getElementById('info').textContent,net:document.getElementById('net').textContent,fps:document.getElementById('fps').textContent,url:location.href,ua:navigator.userAgent})").catch(e=>String(e));
   fs.writeFileSync(out+'.png',(await w.capturePage()).toPNG());fs.writeFileSync(out+'.json',JSON.stringify({st,s:(Date.now()-t0)/1000,gpu:app.getGPUFeatureStatus(),info:await app.getGPUInfo('basic').catch(e=>String(e)),log},null,1));app.quit()},1500)}});
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});app.on('window-all-closed',()=>app.quit());
