// Autopilot: ține banda după un traseu calculat înainte, își alege viteza după curbe și asfalt ud, păstrează distanța, oprește la oameni și animale, depășește doar când are loc
import {road,RN,RT,XA,XB,PAD,HWY,along,roadAt,heightAt,clamp,lerp,VREME} from './terrain.js';
const sm=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},wrap=a=>((a+Math.PI)%6.28318+6.28318)%6.28318-Math.PI;
export function makeAuto({me,cars,hash,life,say,beep}){
 let on=false,R=[],s=0,st=null,off=0,ov=0,ot=0,off0=0,plan=0,lim=20,acc=0,af=0,v0=0,thr=0,dmg=0,wait=0,stuck=0,rv=0,horn=0,why='',tc=null;
 // ---------- traseul: puncte la 2,5 m pe mijlocul benzii din dreapta
 const push=(x,z,o)=>{const l=R[R.length-1];if(l&&Math.hypot(x-l.x,z-l.z)<.6)return;R.push({x,z,...o})};
 // pe drumul rapid mergem pe banda de la margine, dar pe lângă rampe trecem pe interior
 const lat=(i)=>i<RN?2.05:5.7-3.5*sm(RN+925,RN+965,i)*(1-sm(RN+1700,RN+1740,i));
 const P=(i,d)=>{const r=road[i],l=lat(i)*d;return[r.x-r.tz*l,r.z+r.tx*l]};
 const bez=(a,c,b,o)=>{const n=Math.max(4,Math.round((Math.hypot(a[0]-c[0],a[1]-c[1])+Math.hypot(b[0]-c[0],b[1]-c[1]))/2.7));for(let k=1;k<=n;k++){const t=k/n,u=1-t;push(u*u*a[0]+2*u*t*c[0]+t*t*b[0],u*u*a[1]+2*u*t*c[1]+t*t*b[1],o)}};
 function grow(){// mai adaugă o bucată de traseu
  let {i,d}=st;
  if(i<RN){push(...P(i,d),{i,d,w:4.2,o:4.1,v:25});st.i=along(i,d);return}
  if(d>0&&i>=RT-3){// platoul de la capăt: ocolit pe dreapta, apoi înapoi
   const q=44,a=2.36,A=k=>[PAD.x+Math.cos(k)*q,PAD.z+Math.sin(k)*q],o={i:RT-1,d:0,w:9,o:0,v:14};const E=A(a),B=A(-a),p=P(RT-3,1),z=P(RT-3,-1);
   bez(p,[E[0]-E[1]*1+p[1],p[1]],E,o);for(let k=a-.06;k>-a;k-=.057)push(...A(k),o);bez(B,[B[0]+B[1]-z[1],z[1]],z,o);st={i:RT-4,d:-1};return}
  if(d<0&&i<=RN+7){// intersecția: la dreapta, pe buclă
   const e=road[0].tz<0?1:-1,j=along(0,e*7),a=P(RN+7,-1),b=P(j,e),r=road[j],k=(a[1]-b[1])/(r.tz||1e-3);bez(a,[b[0]+r.tx*k,a[1]],b,{i:0,d:0,w:4.2,o:0,v:9});st={i:along(j,e),d:e};return}
  push(...P(i,d),{i,d,w:HWY,o:d*0+3.6,v:36});st.i=i+d}
 function finish(a){// direcția și curbura fiecărui punct, netezite
  for(let k=Math.max(1,a);k<R.length-1;k++){const p=R[k-1],n=R[k+1],l=Math.hypot(n.x-p.x,n.z-p.z)||1;R[k].tx=(n.x-p.x)/l;R[k].tz=(n.z-p.z)/l;R[k].ds=Math.hypot(n.x-R[k].x,n.z-R[k].z)}
  if(R[0].tx==null){R[0].tx=R[1].tx;R[0].tz=R[1].tz;R[0].ds=2.5}
  for(let k=Math.max(3,a);k<R.length-4;k++){const p=R[k-2],n=R[k+2];let D=0;for(let j=-2;j<2;j++)D+=R[k+j].ds;R[k].k=(p.tz*n.tx-p.tx*n.tz)/D}for(let k=0;k<3;k++)R[k].k??=0}
 const more=n=>{while(R.length<n){const a=R.length;for(let k=0;k<30;k++)grow();finish(a-6)}};
 function route(){// de unde e mașina acum
  const p=me.p,r=roadAt(p.x,p.z);if(r.i<0||r.l>16)return'Ești prea departe de drum pentru autopilot';let i=r.i;R=[];s=0;ov=0;ot=0;
  if(Math.hypot(p.x-PAD.x,p.z-PAD.z)<PAD.r){st={i:RT-3,d:1};more(140);let b=1e9;for(let k=0;k<R.length&&R[k].i==RT-1;k++){const q=R[k],e=Math.hypot(q.x-p.x,q.z-p.z)*(1.6-(q.tx*me.fw.x+q.tz*me.fw.z));if(e<b){b=e;s=k}}}
  else{if(i>=RN&&i<RN+9)i=RN+9;const q=road[i],d=q.tx*me.fw.x+q.tz*me.fw.z>=0?1:-1;st={i:i<RN?along(i,-d*2):clamp(i-d*2,RN+8,RT-4),d};more(180)}
  const q=R[s];off=off0=clamp((p.x-q.x)*-q.tz+(p.z-q.z)*q.tx,-q.w-2,3);return''}
 function set(v,m){if(v==on)return;if(v){if(me.dmg>=.6||me.wh.some(w=>w.off)||me.up.y<.6){say('Mașina e prea lovită pentru autopilot. Repar-o întâi.',3);return}const e=route();if(e){say(e,3);return}on=true;acc=0;af=0;v0=me.sp;thr=me.thr||0;dmg=me.dmg;wait=stuck=rv=0;plan=0;say('Autopilot pornit',1.6);beep(1)}else{on=false;horn=0;say(m||'Autopilot oprit. Conduci tu.',2.4);beep(0)}}
 // cel mai apropiat punct de traseu, căutat lângă cel vechi
 const near=(x,z,a,b,step=1)=>{let k=a,m=1e9;for(let j=a;j<=b&&j<R.length;j+=step){const q=R[j],e=(q.x-x)**2+(q.z-z)**2;if(e<m){m=e;k=j}}return k};
 const TR={s:0,l:0,v:0,u:0};const tr=(x,z,v,N)=>{const k=near(x,z,Math.max(0,s-14),s+N,2),q=R[k],dx=x-q.x,dz=z-q.z;TR.l=dx*-q.tz+dz*q.tx;const f=dx*q.tx+dz*q.tz;if(Math.abs(f)>6||Math.abs(TR.l)>14)return null;TR.s=(k-s)*2.5+f-me0;TR.v=v?v.x*q.tx+v.z*q.tz:0;TR.u=v?-v.x*q.tz+v.z*q.tx:0;return TR};let me0=0;
 function think(){// de 20 de ori pe secundă: viteza permisă și ce e în față
  const v=Math.max(0,me.sp),ud=VREME.w.value,ay=5.2*(1-.4*ud),N=Math.min(170,Math.round((v*v/5+45)/2.5));more(s+N+40);
  // curbe: încetinește din timp, nu în curbă
  let L=99;for(let k=0,D=0;k<N;k++){const q=R[s+k],c=Math.abs(q.k||0),m=Math.min(q.v*(1-.18*ud),c>.002?Math.sqrt(ay/c):99);L=Math.min(L,Math.sqrt(m*m+2*2.9*Math.max(0,D-v*.35)));D+=2.5}
  const q0=R[s],lt=(me.p.x-q0.x)*-q0.tz+(me.p.z-q0.z)*q0.tx;if(Math.abs(lt-off)>2.6)L=Math.min(L,9);why=L<q0.v*.8?'curbă':'';lim=L;
  let a=9,lead=null,ls=1e9,back=true,on1=1e9,onv=0,al=false;
  const idm=(gap,vl,hard)=>{const T=1.35+.5*ud,dv=v-vl,ss=3.2+Math.max(0,v*T+v*dv/(2*Math.sqrt(2.6*3.2)));let x=2.6*(1-(v/Math.max(1,L))**4-(ss/Math.max(.4,gap))**2);if(gap<2.2&&vl<1)x=-9;return Math.max(x,hard?-16:-12)};
  const inl=(l,u,w,sd)=>{const t=clamp(sd/Math.max(6,v),0,1.2),p=l+clamp(u*t,-2.4,2.4);return Math.min(Math.abs(l-off),Math.abs(p-off),Math.abs(p-ov))<w&&(Math.abs(l-off)<w||Math.abs(p-ov)<w)};
  for(const c of cars){if(c===me||c.g.visible===false||(c.p.x-me.p.x)**2+(c.p.z-me.p.z)**2>9e4||Math.abs(c.p.y-me.p.y)>9)continue;const t=tr(c.p.x,c.p.z,c.v,N);if(!t)continue;const g=t.s>0?t.s-4.7:t.s+4.7;
   if(t.v<-2&&t.s>0&&t.l<-1.2&&t.s<on1){on1=t.s;onv=-t.v}else if(t.s>0&&t.v>=-2&&t.l<-2.2&&t.s<on1){on1=t.s;onv=Math.max(0,-t.v)}
   if(ov&&Math.abs(t.l)<2.2&&t.s>-9&&t.s<(c===tc?75:14+v*.8))back=false;
   if(t.s>0&&inl(t.l,t.u,2.05,g)){const x=idm(g,t.v,true);if(x<a)a=x;if(t.s<ls&&Math.abs(t.l)<2.3){ls=t.s;lead={g,v:t.v,c}}}}
  const viu=(p,vv,w)=>{if((p.x-me.p.x)**2+(p.z-me.p.z)**2>1.6e4)return;const t=tr(p.x,p.z,vv,Math.min(N,56));if(!t||t.s<1)return;if(inl(t.l,t.u,w+(v<3?.5:0),t.s-2.6)){const x=idm(t.s-3.4,Math.max(0,t.v),true);if(x<a){a=x;al=true;if(t.s<ls){ls=t.s;lead={g:t.s-3.4,v:0,c:{p}}}}}};
  const lf=life();if(lf){for(const p of lf.people)if(!p.fall)viu(p.p,p.vel,1.75);for(const o of lf.herd)if(!o.dead)viu(o.p,o.vel||null,1.9)}
  // obiecte fixe rămase pe asfalt
  for(let k=2;k<Math.min(N,44);k+=2){const q=R[s+k];let h=false;hash.near(q.x,q.z,o=>{if(!(o.r>0)||h)return;const l=(o.x-q.x)*-q.tz+(o.z-q.z)*q.tx,f=(o.x-q.x)*q.tx+(o.z-q.z)*q.tz;if(Math.abs(f)<2.6&&Math.abs(l-off)<o.r+1.05&&Math.abs(l)<q.w)h=true});if(h){const g=k*2.5-3.4,x=idm(g,0,true);if(x<a)a=x;if(k*2.5<ls){ls=k*2.5;lead={g,v:0,c:{p:{x:q.x,z:q.z}}}}break}}
  if(ov&&tc&&!cars.includes(tc)){const t=tr(tc.p.x,tc.p.z,null,N);if(t&&t.s>-7&&t.s<75)back=false}
  // depășire: doar dacă banda cealaltă e liberă destul și drumul se vede
  const free=(vp,vl,g)=>{const T=(g+16)/Math.max(2,vp-vl),D=vp*T;if(on1<D+onv*T+25)return false;if(vl>1)for(let k=0;k*2.5<Math.min(D+40,400)&&s+k<R.length;k++){const q=R[s+k];if(!q.o||Math.abs(q.k||0)>.007)return false}return!!R[s].o&&!!R[Math.min(R.length-1,s+12)].o};
  if(!ov){if(lead&&lead.g<18+v*1.5&&lead.v<Math.max(4,R[s].v)*.72&&lead.v>=-.5&&!al){wait+=.05;if(wait>(lead.v<1?1.2:1.6)&&free(lead.v<1?9:Math.min(R[s].v+3,lead.v+9),lead.v,lead.g)){ov=-R[s].o;ot=0;wait=0;tc=lead.c}}else wait=Math.max(0,wait-.1)}
  else{ot+=.05;if(!R[s+8].o||back&&ot>.8||tc&&!back&&on1<(v+onv)*2.6+12&&off>ov*.6){ov=0;wait=-1;tc=null}}
  if(ov&&lead&&lead.v<1)L=lim=Math.min(L,9);
  // cineva vine peste noi: ne lipim de marginea din dreapta
  off1=!ov&&on1<(v+onv)*2.2&&R[s].i<RN?.45:0;
  a=Math.min(a,(L-v)*(L>v?.9:1.5));if(L>v)a=Math.min(a,3.6);acc=a;
  if(v<.6&&a<.8&&(al||lead)){stuck+=.05;if(al&&stuck>2.5&&stuck%6<.45)horn=1;else horn=0}else{horn=0;if(v>1.5)stuck=0}}
 let off1=0;
 function drive(dt,g){if(!on)return false;dt=Math.min(dt,.05);if(me.dmg>dmg+.10||me.up.y<.45){set(false,'Autopilot oprit: te-ai lovit. Conduci tu.');return false}dmg=Math.min(dmg,me.dmg);
  s=near(me.p.x,me.p.z,Math.max(0,s-4),s+14);let q=R[s];if((q.x-me.p.x)**2+(q.z-me.p.z)**2>400){const e=route();if(e){set(false,e);return false}q=R[s]}
  if(s>400){R.splice(0,s-20);s=20;q=R[s]}
  const v=Math.max(0,me.sp);me0=(me.p.x-q.x)*q.tx+(me.p.z-q.z)*q.tz;if((plan-=dt)<=0){plan=.05;think();if(!on)return false}
  // schimbarea de bandă: lină, cu accelerație laterală mică
  const tg=ov+off1,vm=clamp(v*.14,.5,2.7),want=clamp((tg-off)*1.5,-vm,vm);off0+=clamp(want-off0,-3.2*dt,3.2*dt);if(Math.abs(off0)>vm)off0=Math.sign(off0)*vm;off+=off0*dt;
  // volanul: curbura drumului din fața roților plus corecția de poziție și direcție
  const vv=Math.max(v,2),lk=me0+v*.10+.6,n=clamp(s+Math.round(lk/2.5),0,R.length-1),Q=R[n];let kf=Q.k||0;const m=R[Math.min(R.length-1,n+1)];kf=(kf+(m.k||0))/2;
  const e=(me.p.x-q.x)*-q.tz+(me.p.z-q.z)*q.tx-off,La=clamp(3.2+v*.5,4,24);
  // încotro merge mașina de fapt, nu doar încotro arată
  let hx=me.fw.x,hz=me.fw.z;if(v>6){hx=lerp(hx,me.v.x/v,.5);hz=lerp(hz,me.v.z/v,.5)}const f0=clamp(me0/2.5,0,1),nx=R[s+1]||q,tx=lerp(q.tx,nx.tx,f0),tz=lerp(q.tz,nx.tz,f0);
  // unghi pozitiv = traseul e la stânga mașinii
  const psi=wrap(Math.atan2(tx,tz)-Math.atan2(hx,hz)),app=clamp(e/(La*1.1),-.75,.75)-off0/vv,kc=kf+2*clamp(psi+app,-1.2,1.2)/La;
  const hy=me.hy?1:0,mx=Math.min(.70,2.88*(hy?27:15.5)/Math.max(9,v*v)+lerp(.20,.026,sm(18,100,v)));let str=clamp(Math.atan(2.88*kc*(1+.0014*v*v))/mx,-1,1);
  v0+=(me.sp-v0)*1;const am=me.ac?me.ac.dot(me.fw):0;af+=(am-af)*Math.min(1,dt*8);
  if(rv>0){rv-=dt;me.thr=-.5;me.brk=0;me.str=-str;return true}
  let a=acc;if(g>0)a=Math.max(a,g*6);// apeși gazul: merge mai tare, apoi revine
  if(v<.4&&a<.15){thr=0;me.thr=0;me.brk=.6}
  else if(a<-.7||a<0&&v>lim+1.5){thr=0;me.thr=0;me.brk=clamp((-a-.4)/(15+v*.95),.015,1)}
  else{thr=clamp(thr+(a-af)*dt*.35,0,1);me.thr=g>0?Math.max(g,thr):clamp(thr+(a-af)*.05,0,a>2?1:.7);me.brk=0;if(v<.5&&me.thr>.35){if((wedge+=dt)>2.2){wedge=0;rv=1.3}}else wedge=0}
  me.str+=clamp(str-me.str,-dt*7,dt*7);me.hb=0;return true}
 let wedge=0;
 return{drive,set,get on(){return on},get horn(){return on&&horn},get lim(){return Math.min(lim,R[s]?.v||lim)},get dbg(){return{s,off,ov,acc,lim,R,wait,q:R[s]}},reset(){if(on){const e=route();if(e)set(false,e)}}}}
