// Sunet: totul e generat în cod. Motorul V8 e construit din aprinderi, trecute prin evacuare, la 7 turații, cu și fără sarcină.
const cl=(v,a,b)=>v<a?a:v>b?b:v,rnd=Math.random;
const RP=[950,1600,2600,3900,5400,6900,8300];
const bq=(x,t,f,q,g,sr)=>{ // filtru biquad aplicat pe loc
 const w=6.28318*Math.min(f,sr*.45)/sr,c=Math.cos(w),s=Math.sin(w),al=s/(2*q),A=Math.pow(10,g/40);let b0,b1,b2,a0,a1,a2;
 if(t=='pk'){b0=1+al*A;b1=-2*c;b2=1-al*A;a0=1+al/A;a1=-2*c;a2=1-al/A}else if(t=='lp'){b0=b2=(1-c)/2;b1=1-c;a0=1+al;a1=-2*c;a2=1-al}else if(t=='hp'){b0=b2=(1+c)/2;b1=-1-c;a0=1+al;a1=-2*c;a2=1-al}else{b0=al;b1=0;b2=-al;a0=1+al;a1=-2*c;a2=1-al}
 b0/=a0;b1/=a0;b2/=a0;a1/=a0;a2/=a0;let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const v=x[i],y=b0*v+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=v;y2=y1;y1=y;x[i]=y}return x};
const norm=(x,p)=>{let s=0;for(const v of x)s+=v*v;s=p/Math.sqrt(s/x.length+1e-9);for(let i=0;i<x.length;i++)x[i]*=s;return x};
// buclă de motor: un număr întreg de cicluri, deci se repetă fără întrerupere
function engine(sr,rpm,on){const cyc=120/rpm,n=Math.max(6,Math.round(1.1/cyc)),L=Math.round(n*cyc*sr),per=L/n,bank=[new Float32Array(L*2),new Float32Array(L*2)],mech=new Float32Array(L*2);
 const ca=[1,.93,1.04,.97,1.02,.95,1.05,.98],off=[0,.012,-.01,.006,-.014,.01,-.004,.008],R=Array.from({length:n*8},()=>[rnd(),rnd()]);
 for(let k=0;k<n*16;k++){const r=R[k%(n*8)],c=k%8,b=(k&1)^(c>3?1:0),t0=(k/8+off[c])*per,am=ca[c]*(on?.9+.2*r[0]:(.42+.5*r[0]*r[0])*(r[1]>.93?2.1:1)),t1=sr*(on?.00048:.0011),t2=sr*(on?.0030:.0026),i0=Math.max(0,Math.ceil(t0)),i1=Math.min(L*2,i0+t2*5|0),X=bank[b];
  for(let i=i0;i<i1;i++){const t=i-t0,e=t/t1*Math.exp(1-t/t1),u=Math.exp(-t/t2);X[i]+=am*(e*1.25-.42*u*Math.min(1,t/t1)+(rnd()-.5)*(on?.26:.3)*u*Math.min(1,t/(t1*.6)))}
  for(let i=i0;i<Math.min(L*2,i0+sr*.0022|0);i++)mech[i]+=(rnd()-.5)*Math.exp(-(i-t0)/(sr*.0007))*(.5+r[1])}
 // țevile de evacuare: ecou negativ de la capătul deschis
 bank.forEach((X,b)=>{for(const [d,g] of [[b?.0093:.0101,.52],[b?.0031:.0035,.38]]){const D=Math.round(d*sr);let lp=0;for(let i=D;i<X.length;i++){lp+=(X[i-D]-lp)*.42;X[i]-=lp*g}}});
 const x=new Float32Array(L*2);for(let i=0;i<x.length;i++)x[i]=bank[0][i]+bank[1][i]*.92;bq(x,'hp',38,.7,0,sr);for(const [f,q,g] of on?[[115,1.1,7],[310,1.4,5],[780,1.6,4.5],[1650,1.7,5.5],[3100,1.5,5]]:[[105,1.1,8],[260,1.3,4],[620,1.5,1]])bq(x,'pk',f,q,g,sr);bq(x,'lp',on?7800:2600,.7,0,sr);
 bq(mech,'bp',3600,1.2,0,sr);norm(x,.2);norm(mech,on?.012:.02);const o=x.slice(L);for(let i=0;i<L;i++)o[i]=Math.tanh((o[i]+mech[i+L])*(on?2.3:1.7))*.5;return norm(o,.16)}
const buf=(ac,d)=>{const b=ac.createBuffer(1,d.length,ac.sampleRate);b.copyToChannel(d,0);return b};
// cauciuc care scârțâie: rezonanțe care tremură, buclă cu capete topite
const fold=(x,n)=>{const L=x.length-n,o=x.slice(0,L);for(let i=0;i<n;i++){const k=i/n;o[i]=x[i]*Math.sqrt(k)+x[L+i]*Math.sqrt(1-k)}return o};
function squeal(sr){const n=sr*2.3|0,x=new Float32Array(n);let p1=0,p2=0,f=0,a=0,nz=0;for(let i=0;i<n;i++){f+=(rnd()-.5)*.02-f*.0006;a+=(rnd()-.5)*.09-a*.003;nz+=((rnd()-.5)-nz)*.2;const h=880+f*170;p1+=h/sr*6.28318;p2+=(h*1.057+8*a)/sr*6.28318;x[i]=(Math.sin(p1+1.1*Math.sin(p1*2)+nz*2)*.5+Math.sin(p2+.7*Math.sin(p2*3))*.34)*(.62+.38*Math.sin(a*2.2))+nz*.42}bq(x,'pk',1900,1.4,5,sr);bq(x,'hp',420,.7,0,sr);return norm(fold(x,sr*.25|0),.15)}
function noise(sr,s,fn){const x=new Float32Array(sr*s|0);let b=0,c=0;for(let i=0;i<x.length;i++){const w=rnd()*2-1;b+=(w-b)*.02;c+=(w-c)*.2;x[i]=fn(w,b,c,i)}return norm(fold(x,sr*.3|0),.15)}
// tablă, sticlă, bufnitură: moduri amortizate plus zgomot
function crash(sr,kind){const n=sr*(kind=='sticla'?1.1:1.5)|0,x=new Float32Array(n);
 if(kind=='sticla'){for(let k=0;k<150;k++){const t0=Math.pow(rnd(),2.2)*.75*sr|0,f=2600+rnd()*7200,d=(.006+rnd()*.05)*sr,a=.25+rnd()*.75;for(let i=t0;i<Math.min(n,t0+d*6);i++)x[i]+=a*Math.sin((i-t0)*f/sr*6.28318)*Math.exp(-(i-t0)/d)}bq(x,'hp',1800,.7,0,sr)}
 else{const M=Array.from({length:46},()=>[90*Math.pow(42,rnd()),.03+rnd()*rnd()*.5,rnd(),rnd()*.055]);for(const [f,d,a,t] of M){const i0=t*sr|0,D=d*sr;for(let i=i0;i<Math.min(n,i0+D*6);i++)x[i]+=a*(f>1500?.5:1)*Math.sin((i-i0)*f/sr*6.28318)*Math.exp(-(i-i0)/D)}let l=0;for(let i=0;i<n;i++){const t=i/sr,w=rnd()*2-1;l+=(w-l)*.12;x[i]=x[i]*.55+w*5*Math.exp(-t/.035)+l*9*Math.exp(-t/.13)+9*Math.sin(6.28*(52*t+22*(1-Math.exp(-t/.05))*.05*30))*Math.exp(-t/.14)*Math.min(1,t/.002)+(rnd()<.0016*Math.exp(-t/.35)*30?w*4:0)}bq(x,'lp',9000,.7,0,sr)}
 let m=0;for(const v of x)m=Math.max(m,Math.abs(v));for(let i=0;i<n;i++)x[i]=Math.tanh(x[i]/m*2.2)*.8*Math.min(1,(n-i)/2000);return x}
export async function makeSound(ac,out,low){const sr=ac.sampleRate,B={},pause=()=>new Promise(r=>setTimeout(r,0));
 for(const on of [0,1]){B['m'+on]=[];for(const r of RP){B['m'+on].push(buf(ac,engine(sr,r,on)));await pause()}}
 B.sq=buf(ac,squeal(sr));await pause();B.road=buf(ac,noise(sr,2.2,(w,b,c)=>b*9+c*.5));B.wind=buf(ac,noise(sr,2.6,(w,b,c,i)=>(b*7+c*.9)*(1+.35*Math.sin(i/sr*2.4)*Math.sin(i/sr*7.1))));await pause();
 B.dirt=buf(ac,noise(sr,2,(w,b,c)=>b*3+c*.5+(rnd()<.004?w*7:0)));B.metal=[crash(sr,'tabla'),crash(sr,'tabla'),crash(sr,'tabla')].map(x=>buf(ac,x));await pause();B.glass=[crash(sr,'sticla'),crash(sr,'sticla')].map(x=>buf(ac,x));
 {const n=sr*.5|0,x=new Float32Array(n);let l=0;for(let i=0;i<n;i++){const t=i/sr,w=rnd()*2-1;l+=(w-l)*.22;x[i]=(l*2.2+.8*Math.sin(6.28*(140*t-90*t*t)))*Math.exp(-t/.045)*Math.min(1,t/.0008)+w*.6*Math.exp(-t/.006)}B.pop=buf(ac,x)}
 {const n=sr*.6|0,x=new Float32Array(n);for(let i=0;i<n;i++){const t=i/sr;x[i]=(rnd()*2-1)*Math.min(1,t/.006)*Math.exp(-t/.13)*(1+.6*Math.sin(6.28*(34*t-14*t*t)))}bq(x,'hp',1900,.8,0,sr);bq(x,'pk',4300,1.2,7,sr);norm(x,.12);B.bov=buf(ac,x)}
 const src=(b,o,g=0)=>{const s=ac.createBufferSource(),v=ac.createGain();s.buffer=b;s.loop=true;v.gain.value=g;s.connect(v).connect(o);s.start(0,rnd()*b.duration);return{s,v}};
 const set=(p,v,t=.03)=>p.setTargetAtTime(v,ac.currentTime,t);
 // o mașină care se aude: motor, turbină, cauciucuri, drum; distanța, direcția și efectul Doppler vin din joc
 const voice=full=>{const g=ac.createGain(),lp=ac.createBiquadFilter(),pan=ac.createStereoPanner();g.gain.value=0;lp.type='lowpass';lp.frequency.value=16000;lp.connect(pan).connect(g).connect(out);const E=[0,1].map(k=>B['m'+k].map(b=>src(b,lp))),X={sq:src(B.sq,lp),road:src(B.road,lp),dirt:src(B.dirt,lp)};let tb=null;if(full){const o=ac.createOscillator(),v=ac.createGain();o.type='sine';v.gain.value=0;o.connect(v).connect(lp);o.start();tb={o,v}}
  return{g,upd({rpm,load,v,slip,dirt,vol,pn,dop,muf,boost}){const r=cl(rpm,900,8600);let i=0;while(i<RP.length-2&&r>RP[i+1])i++;const f=cl(Math.log(r/RP[i])/Math.log(RP[i+1]/RP[i]),0,1),ld=cl(load,0,1),la=(.50+.75*cl((r-900)/6000,0,1))*(1+Math.min(.35,v*.004));
    for(const k of [0,1])for(let j=0;j<RP.length;j++){const w=j==i?Math.cos(f*1.5708):j==i+1?Math.sin(f*1.5708):0,m=w*(k?Math.sqrt(ld):Math.sqrt(1-ld)*.62)*la;set(E[k][j].v.gain,m,.018);if(w>0)set(E[k][j].s.playbackRate,cl(r/RP[j]*dop,.3,3),.012)}
    set(X.sq.v.gain,cl((slip-.9)*.16,0,.62));set(X.sq.s.playbackRate,cl((.86+slip*.018)*dop,.6,1.6));set(X.road.v.gain,cl(v*v*.00011+v*.002,0,.32)*(1-dirt));set(X.road.s.playbackRate,(.7+v*.011)*dop);set(X.dirt.v.gain,dirt*cl(v*.035,0,.8));set(X.dirt.s.playbackRate,.7+v*.014);
    if(tb){set(tb.o.frequency,(3200+boost*6400)*dop);set(tb.v.gain,boost*boost*.012)}
    set(g.gain,vol,.04);set(pan.pan,pn,.05);set(lp.frequency,muf,.08)},stop(){for(const a of E.flat())a.s.stop();for(const k in X)X[k].s.stop();tb?.o.stop();g.disconnect()}}};
 const wind=src(B.wind,out),W2=src(B.wind,out);
 const shot=(b,vol,rate=1,pn=0,f=0)=>{if(vol<.004)return;const s=ac.createBufferSource(),v=ac.createGain(),p=ac.createStereoPanner();s.buffer=b;s.playbackRate.value=rate;v.gain.value=vol;p.pan.value=cl(pn,-1,1);let n=s;if(f){const q=ac.createBiquadFilter();q.type='lowpass';q.frequency.value=f;n=s.connect(q)}n.connect(v).connect(p).connect(out);s.start()};
 return{voice,shot,B,wind(v,k){set(wind.v.gain,cl(v*v*.000055,0,.46)*k+.022);set(wind.s.playbackRate,.62+v*.011);set(W2.v.gain,cl((v-45)*.0032,0,.26)*k);set(W2.s.playbackRate,1.6+v*.012)},
  shift(up,load,vol){if(up){shot(B.pop,(.25+.75*load)*vol,.9+rnd()*.2);if(load>.5)shot(B.bov,.5*vol,.95+rnd()*.1)}else{shot(B.pop,.3*vol,1.15+rnd()*.2);if(rnd()<.6)setTimeout(()=>shot(B.pop,.5*vol,.8+rnd()*.5),60+rnd()*90)}},
  crash(s,vol,pn,glass){const m=B.metal[rnd()*3|0];shot(m,cl(s*.075,0,1.5)*vol,cl(1.25-s*.018,.7,1.25)*(.93+rnd()*.14),pn);if(glass)shot(B.glass[rnd()*2|0],cl(s*.05,0,.8)*vol,.9+rnd()*.2,pn)}}}
