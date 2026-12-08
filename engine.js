(function(root){
'use strict';
const tiles=['0000000','0110100','0100110','0011010','0111000','0100010','0000000'];
const names=['moon','stars','mist','birds','swell','whale','wave','foam'];
const depths=[.025,.05,.085,.13,.18,.26,.30,.35];
function homography(q){
 const [a,b,c,d]=q;const dx1=b.x-c.x,dx2=d.x-c.x,dy1=b.y-c.y,dy2=d.y-c.y;
 const sx=a.x-b.x+c.x-d.x,sy=a.y-b.y+c.y-d.y,det=dx1*dy2-dx2*dy1;
 if(Math.abs(det)<1)return null;
 const g=(sx*dy2-dx2*sy)/det,h=(dx1*sy-sx*dy1)/det;
 return [b.x-a.x+g*b.x,d.x-a.x+h*d.x,a.x,b.y-a.y+g*b.y,d.y-a.y+h*d.y,a.y,g,h];
}
function point(m,u,v){const z=m[6]*u+m[7]*v+1;return {x:(m[0]*u+m[1]*v+m[2])/z,y:(m[3]*u+m[4]*v+m[5])/z}}
function detect(rgba,w,h){
 const luma=new Uint8Array(w*h),seen=new Uint8Array(w*h),queue=new Int32Array(w*h);
 const hist=new Uint32Array(256);
 for(let i=0;i<luma.length;i++){let k=i*4;let y=(rgba[k]*77+rgba[k+1]*150+rgba[k+2]*29)>>8;luma[i]=y;hist[y]++;}
 let total=0;for(let i=0;i<256;i++)total+=hist[i]*i;
 let sum=0,num=0,best=0,threshold=110;
 for(let i=0;i<255;i++){num+=hist[i];sum+=hist[i]*i;if(!num||num===luma.length)continue;
 const diff=sum/num-(total-sum)/(luma.length-num),score=num*(luma.length-num)*diff*diff;if(score>best){best=score;threshold=i}}
 for(const cut of [Math.min(185,threshold+1),Math.min(170,Math.max(45,threshold*.72))]){
 seen.fill(0);
 for(let start=0;start<luma.length;start++){
 if(seen[start]||luma[start]>=cut)continue;
 let n=1,head=0;queue[0]=start;seen[start]=1;
 let lo=1e8,hi=-1e8,mn=1e8,mx=-1e8,q=new Array(4);
 while(head<n){let i=queue[head++],x=i%w,y=(i/w)|0,sl=x+y,di=x-y;
 if(sl<lo){lo=sl;q[0]={x,y}}if(di>mx){mx=di;q[1]={x,y}}if(sl>hi){hi=sl;q[2]={x,y}}if(di<mn){mn=di;q[3]={x,y}}
 if(x>0&&!seen[i-1]&&luma[i-1]<cut){seen[i-1]=1;queue[n++]=i-1}if(x<w-1&&!seen[i+1]&&luma[i+1]<cut){seen[i+1]=1;queue[n++]=i+1}
 if(y>0&&!seen[i-w]&&luma[i-w]<cut){seen[i-w]=1;queue[n++]=i-w}if(y<h-1&&!seen[i+w]&&luma[i+w]<cut){seen[i+w]=1;queue[n++]=i+w}}
 if(n<130||n>w*h*.82)continue;
 const area=Math.abs(q.reduce((s,p,j)=>{let z=q[(j+1)%4];return s+p.x*z.y-z.x*p.y},0))/2;
 if(area<225||n/area<.36||n/area>1.08)continue;
 const m=homography(q);if(!m)continue;
 const cells=Array.from({length:7},(_,y)=>Array.from({length:7},(_,x)=>{let p=point(m,(x+1.5)/9,(y+1.5)/9),v=0,n=0;for(let dy=-2;dy<=2;dy+=2)for(let dx=-2;dx<=2;dx+=2){let xx=Math.round(p.x+dx),yy=Math.round(p.y+dy);if(xx>=0&&xx<w&&yy>=0&&yy<h){v+=luma[yy*w+xx];n++}}return v/n}));
 const min=Math.min(...cells.flat()),max=Math.max(...cells.flat());if(max-min<45)continue;
 let grid=cells.map(row=>row.map(c=>+(c>(max+min)/2)));
 for(let rot=0;rot<4;rot++){let miss=0;for(let i=0;i<7;i++)for(let j=0;j<7;j++)miss+=grid[i][j]!==Number(tiles[i][j]);if(miss<=1)return q.slice((4-rot)%4).concat(q.slice(0,(4-rot)%4));grid=grid[0].map((_,x)=>grid.map(row=>row[x]).reverse())}
 }}
 return null;
}
function raised(m,p,z,w,h){
 const f=Math.max(w,h)*.95,cx=w/2,cy=h/2;
 const a=[(m[0]-cx*m[6])/f,(m[3]-cy*m[6])/f,m[6]],b=[(m[1]-cx*m[7])/f,(m[4]-cy*m[7])/f,m[7]];
 const scale=(Math.hypot(...a)+Math.hypot(...b))/2;
 const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=Math.hypot(...n)||1;
 const nz=-z*scale/len;const den=1+m[6]*p.x+m[7]*p.y+nz*n[2];
 return {x:(m[0]*p.x+m[1]*p.y+m[2]+nz*(f*n[0]+cx*n[2]))/den,y:(m[3]*p.x+m[4]*p.y+m[5]+nz*(f*n[1]+cy*n[2]))/den};
}
function motion(i,t,playing){const s=Math.sin;const p=[ [0,s(t*.29)*3], [s(t*.22)*3,0],[s(t*.24)*10,0],[s(t*.4)*13,s(t*.9)*3],[s(t*.67)*6,s(t*.83)*2],[s(t*.47)*10,s(t*.88)*7],[s(t*.75+1)*9,s(t*.76)*3],[s(t*.65)*9,s(t*.88)*3] ][i];return p}
function render(g,images,q,t,w,h,ar,playing){
 let m=homography(q);if(!m)return;
 function pt(u,v,z){return ar?raised(m,{x:u,y:v},z,w,h):point(m,u,v)}
 if(ar){g.save();const corners=[[-.17,-.08],[1.17,-.08],[1.17,1.08],[-.17,1.08]].map(([x,y])=>pt(x,y,0));g.beginPath();corners.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fillStyle='#f4f1e4';g.fill();g.restore()}
 names.forEach((name,i)=>{let img=images[i];if(!img)return;
 const [dx,dy]=motion(i,t,playing),z=depths[i],u=ar?-.20:0,v=ar?-.12:0,sw=ar?1.4:1,sh=ar?1.23:1;
 const a=pt(u+dx/800*sw,v+dy/700*sh,z),b=pt(u+sw+dx/800*sw,v+dy/700*sh,z),c=pt(u+dx/800*sw,v+sh+dy/700*sh,z),d=pt(u+sw+dx/800*sw,v+sh+dy/700*sh,z);
 g.save();if(!ar){g.transform((b.x-a.x)/800,(b.y-a.y)/800,(c.x-a.x)/700,(c.y-a.y)/700,a.x,a.y);g.drawImage(img,0,0,800,700)}
 else{const triangles=[[a,b,c,false],[d,c,b,true]];for(const [o,x,y,flip] of triangles){g.save();g.beginPath();g.moveTo(o.x,o.y);g.lineTo(x.x,x.y);g.lineTo(y.x,y.y);g.closePath();g.clip();g.transform((x.x-o.x)/800,(x.y-o.y)/800,(y.x-o.x)/700,(y.y-o.y)/700,o.x,o.y);if(flip){g.translate(800,700);g.scale(-1,-1)}g.drawImage(img,0,0,800,700);g.restore()}}
 g.restore()});
}
const engine={tiles,names,detect,homography,point,render};if(typeof module!=='undefined')module.exports=engine;else root.Tide=engine;
})(this);
