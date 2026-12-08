'use strict';
const $=id=>document.getElementById(id),hero=$('art'),view=$('view'),video=$('cam'),audio=$('audio');
const sampler=document.createElement('canvas'),sc=sampler.getContext('2d',{willReadFrequently:true});
const g=view.getContext('2d'),hg=hero.getContext('2d');
let images=[],mode='home',stream=null,epoch=0,lastQ=null,lastSeen=0,lastScan=0,begin=performance.now(),raf=0,rec=null,recordUrl='',audioCtx=null,destination=null,previous='',homeFrame=0;
const touch={x:0,y:0};
function loadImage(src){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=rej;im.src=src})}
const ready=Promise.all(Tide.names.map(n=>loadImage('art/'+n+'.png'))).then(x=>images=x);
function size(el){const d=Math.min(devicePixelRatio||1,1.6),w=Math.max(1,Math.round(el.clientWidth*d)),h=Math.max(1,Math.round(el.clientHeight*d));if(el.width!==w||el.height!==h){el.width=w;el.height=h}return [w,h]}
function square(x,y,w,h){return [{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}]}
function flat(ctx,w,h,t,scale=1){const sw=Math.min(w,h*8/7)*scale,sh=sw*7/8;
 const q=square((w-sw)/2,(h-sh)/2,sw,sh);Tide.render(ctx,images,q,t,w,h,false,!audio.paused)}
function homeDraw(ts){if(mode==='home'&&!document.hidden&&ts-homeFrame>45){const [w,h]=size(hero);hg.clearRect(0,0,w,h);flat(hg,w,h,ts/1000);homeFrame=ts}requestAnimationFrame(homeDraw)}
ready.then(()=>requestAnimationFrame(homeDraw)).catch(()=>{$('hint').textContent='插画加载失败，请刷新页面再试。'});
function setStatus(s){if(previous!==s){$('status').textContent=s;previous=s}}
function cover(ctx,source,w,h){const s=Math.max(w/source.videoWidth,h/source.videoHeight);ctx.drawImage(source,(w-source.videoWidth*s)/2,(h-source.videoHeight*s)/2,source.videoWidth*s,source.videoHeight*s)}
function loop(ts){
 if(mode==='home')return;const [w,h]=size(view);const t=(ts-begin)/1000;g.setTransform(1,0,0,1,0,0);
 if(mode==='ar'&&video.readyState>=2){cover(g,video,w,h);
 if(ts-lastScan>85){let ratio=Math.min(355/w,420/h,1);sampler.width=Math.round(w*ratio);sampler.height=Math.round(h*ratio);sc.drawImage(view,0,0,sampler.width,sampler.height);
 let q=Tide.detect(sc.getImageData(0,0,sampler.width,sampler.height).data,sampler.width,sampler.height);
 if(q){q=q.map(p=>({x:p.x*w/sampler.width,y:p.y*h/sampler.height}));const old=lastQ,blend=old&&ts-lastSeen<350?.52:1;lastQ=q.map((p,i)=>old?{x:p.x*blend+old[i].x*(1-blend),y:p.y*blend+old[i].y*(1-blend)}:p);lastSeen=ts}lastScan=ts}
 if(lastQ&&ts-lastSeen<340){Tide.render(g,images,lastQ,t,w,h,true,!audio.paused);setStatus('已识别 · 潮汐来信');$('guide').textContent='轻轻侧移手机，观察鲸与浪花的前后关系。'}else{setStatus('寻找识别卡');$('guide').textContent='让识别卡四周的黑色边框完整入镜。'}}
 else if(mode==='preview'){g.fillStyle='#e9ece0';g.fillRect(0,0,w,h);g.save();g.translate(touch.x*w*.04,touch.y*h*.02);flat(g,w,h,t,.98);g.restore();setStatus('动态预览');$('guide').textContent='拖动画面看插画浮动，轻点听潮开启配乐。'}
 if(rec&&rec.state==='recording'){g.fillStyle='#173b50';g.font='bold '+Math.max(16,Math.floor(w*.028))+'px sans-serif';g.fillText('潮汐来信  /  '+previous,16,42);g.fillText(audio.paused?'配乐已暂停':'♪ 听潮 · 配乐播放中',16,h-24)}
 raf=requestAnimationFrame(loop)}
function cleanup(){epoch++;cancelAnimationFrame(raf);if(rec&&rec.state==='recording')rec.stop();if(stream)stream.getTracks().forEach(tr=>tr.stop());stream=null;video.srcObject=null;audio.pause();audio.currentTime=0;$('music').textContent='▶　听潮';mode='home';$('stage').hidden=true;document.body.style.overflow='';$('start').disabled=false;lastQ=null;previous='';}
async function enter(ar){const token=++epoch;try{$('start').disabled=true;await ready;if(ar){if(!navigator.mediaDevices?.getUserMedia)throw Error('camera');
 let s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});if(token!==epoch){s.getTracks().forEach(x=>x.stop());return}stream=s;video.srcObject=s;await video.play()}
 if(token!==epoch)return;mode=ar?'ar':'preview';$('stage').hidden=false;document.body.style.overflow='hidden';begin=performance.now();$('record').hidden=!(ar&&window.MediaRecorder&&view.captureStream&&window.AudioContext);setStatus(ar?'寻找识别卡':'动态预览');loop(begin)}
 catch(err){if(token!==epoch)return;cleanup();$('hint').textContent=err.name==='NotAllowedError'?'相机权限未开启。请在浏览器中允许相机，或先看动态预览。':'相机未能启动，请使用手机系统浏览器打开，或先看动态预览。'}}
$('start').onclick=()=>enter(true);$('preview').onclick=()=>enter(false);$('exit').onclick=cleanup;
$('music').onclick=async()=>{try{if(audio.paused){if(audioCtx)await audioCtx.resume();await audio.play();$('music').textContent='Ⅱ　暂停'}else{audio.pause();$('music').textContent='▶　听潮'}}catch{$('guide').textContent='声音暂未启动，请再点一次听潮。'}};
view.onpointermove=e=>{if(e.buttons||e.pointerType==='touch'){touch.x=e.clientX/innerWidth-.5;touch.y=e.clientY/innerHeight-.5}};
$('record').onclick=async()=>{if(rec&&rec.state==='recording'){rec.stop();return}try{
 if(!audioCtx){audioCtx=new AudioContext();const source=audioCtx.createMediaElementSource(audio);destination=audioCtx.createMediaStreamDestination();source.connect(destination);source.connect(audioCtx.destination)}
 await audioCtx.resume();const capture=view.captureStream(24);const tracks=[...capture.getVideoTracks(),...destination.stream.getAudioTracks()];const mime=['video/mp4','video/webm;codecs=vp8,opus','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));rec=new MediaRecorder(new MediaStream(tracks),mime?{mimeType:mime}:undefined);const chunks=[];
 rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};rec.onstop=()=>{if(recordUrl)URL.revokeObjectURL(recordUrl);recordUrl=URL.createObjectURL(new Blob(chunks,{type:rec.mimeType}));const a=$('saveRec');a.href=recordUrl;a.download='潮汐来信_实机体验.'+(rec.mimeType.includes('mp4')?'mp4':'webm');a.hidden=false;$('record').textContent='录制体验';capture.getVideoTracks().forEach(x=>x.stop());if(mode==='home')a.click()};$('saveRec').hidden=true;rec.start();$('record').textContent='停止录制';
 }catch{$('guide').textContent='此浏览器不支持录制，可使用手机系统录屏。'}};
window.addEventListener('pagehide',cleanup);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mode!=='home')cleanup()});
