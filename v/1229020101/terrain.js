// Relief, drum, texturi procedurale. Totul e determinist (seed fix).
import * as T from 'three';
export const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, sm=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
let seed=7; export const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const P=new Uint8Array(512);{const a=[...Array(256).keys()];for(let i=255;i>0;i--){const j=rnd()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}for(let i=0;i<512;i++)P[i]=a[i&255]}
const G=[...Array(16)].map((_,i)=>[Math.cos(i*.3927),Math.sin(i*.3927)]);
export function noise(x,y,per=256){ // gradient noise, repetabil la per
  const X=Math.floor(x),Y=Math.floor(y),fx=x-X,fy=y-Y,m=v=>((v%per)+per)%per&255;
  const u=fx*fx*fx*(fx*(fx*6-15)+10),v=fy*fy*fy*(fy*(fy*6-15)+10);
  const g=(i,j,dx,dy)=>{const q=G[P[P[m(X+i)]+m(Y+j)]&15];return q[0]*dx+q[1]*dy};
  return 1.5*lerp(lerp(g(0,0,fx,fy),g(1,0,fx-1,fy),u),lerp(g(0,1,fx,fy-1),g(1,1,fx-1,fy-1),u),v);
}
const fbm=(x,y,o)=>{let s=0,a=.5;for(;o--;){s+=a*noise(x,y);x=x*2.03+17;y=y*2.03+31;a*=.5}return s};
const ridge=(x,y,o)=>{let s=0,a=.55,w=1;for(;o--;){let n=1-Math.abs(noise(x,y));n*=n*w;s+=n*a;w=clamp(n*1.6,0,1);x=x*2.07+9;y=y*2.07+5;a*=.5}return s};
export const WATER=8,N=512,S=4,HALF=N*S/2,W=N+1;
function natural(x,z){
  const r=Math.hypot(x,z),n=fbm(x/230,z/230,3);
  let h=30+34*n+5*fbm(x/45,z/45,3);
  const l=sm(330,150,Math.hypot(x+40,z-30)+n*90);h=lerp(h,-9,l);
  const m=sm(470,1050,r+n*170);
  if(m>0)h+=m*(30+430*Math.pow(ridge(x/560+3,z/560,6),1.7));
  return h;
}
// drumul: buclă închisă
const cps=[];for(let i=0;i<15;i++){const a=i/15*6.2832,r=425+75*Math.sin(a*3+1)+45*Math.sin(a*5+2);cps.push(new T.Vector3(Math.cos(a)*r,0,Math.sin(a)*r))}
const curve=new T.CatmullRomCurve3(cps,true,'centripetal');curve.arcLengthDivisions=1500;
export const RN=Math.round(curve.getLength()/2.5);
export const road=[];
{const pts=curve.getSpacedPoints(RN);let hs=[];for(let i=0;i<RN;i++)hs.push(Math.max(WATER+3.5,natural(pts[i].x,pts[i].z)));
 for(let k=0;k<5;k++){const o=hs.slice(),w=18;let s=0;for(let i=-w;i<=w;i++)s+=o[(i+RN)%RN];for(let i=0;i<RN;i++){hs[i]=s/(2*w+1);s+=o[(i+w+1)%RN]-o[(i-w+RN)%RN]}}
 for(let i=0;i<RN;i++){const a=pts[(i+RN-1)%RN],b=pts[(i+1)%RN],l=Math.hypot(b.x-a.x,b.z-a.z);road.push({x:pts[i].x,z:pts[i].z,h:hs[i],tx:(b.x-a.x)/l,tz:(b.z-a.z)/l,rail:[0,0]})}}
export const H=new Float32Array(W*W),RD=new Float32Array(W*W).fill(99),RI=new Int16Array(W*W).fill(-1),SH=new Float32Array(W*W);
for(let i=0;i<RN;i++){const p=road[i],cx=Math.round((p.x+HALF)/S),cz=Math.round((p.z+HALF)/S);
 for(let b=-14;b<=14;b++)for(let a=-14;a<=14;a++){const k=(cz+b)*W+cx+a,d=Math.hypot((cx+a)*S-HALF-p.x,(cz+b)*S-HALF-p.z);if(d<RD[k]){RD[k]=d;RI[k]=i}}}
for(let j=0;j<W;j++)for(let i=0;i<W;i++){const k=j*W+i;let h=natural(i*S-HALF,j*S-HALF);const d=RD[k];
 if(d<52)h=lerp(road[RI[k]].h-.3,h,sm(10,50,d));H[k]=h}
// ceață: densitate scade cu altitudinea, lumina soarelui se împrăștie în ea
T.ShaderChunk.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFV;\n#endif';T.ShaderChunk.fog_vertex='#ifdef USE_FOG\nvFV=mvPosition.xyz;\n#endif';
T.ShaderChunk.fog_pars_fragment='#ifdef USE_FOG\nuniform vec3 fogColor;varying vec3 vFV;uniform float fogDensity;\n#endif';
export const SUN=new T.Vector3(-.62,.5,.6).normalize();
T.ShaderChunk.fog_fragment=`#ifdef USE_FOG
{float D=length(vFV);vec3 W=(vec4(vFV/D,0.)*viewMatrix).xyz;float y0=cameraPosition.y,y1=y0+W.y*D,av=exp(-max(0.,min(y0,y1)-8.)*.006)*.5+exp(-max(0.,max(y0,y1)-8.)*.006)*.5;
float F=1.-exp(-D*(fogDensity*(.35+av*1.5)));float m=max(0.,dot(W,vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)})));gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*.62+vec3(.75,.5,.27)*(pow(m,5.)*.55+pow(m,28.)*.6),F);}
#endif`;
{const l=Math.hypot(SUN.x,SUN.z),dx=SUN.x/l,dz=SUN.z/l,sl=SUN.y/l; // umbra munților, precalculată
 for(let j=0;j<W;j++)for(let i=0;i<W;i++){let s=1;const h=H[j*W+i];for(let t=2;t<130;t+=1+t*.12){const a=Math.round(i+dx*t),b=Math.round(j+dz*t);if(a<0||b<0||a>N||b>N)break;s=Math.min(s,.5+(h+t*S*sl-H[b*W+a])/(t*S*.06));if(s<=0){s=0;break}}SH[j*W+i]=clamp(s,0,1)}}
export function gridH(x,z){let a=clamp((x+HALF)/S,0,N-.001),b=clamp((z+HALF)/S,0,N-.001);const i=a|0,j=b|0,k=j*W+i;a-=i;b-=j;
 return a+b<1?H[k]+(H[k+1]-H[k])*a+(H[k+W]-H[k])*b:H[k+W+1]+(H[k+W]-H[k+W+1])*(1-a)+(H[k+1]-H[k+W+1])*(1-b)}
const R={i:0,lat:99,h:0,t:0};
export function roadAt(x,z){ // proiecția pe cel mai apropiat segment; lat>0 = dreapta sensului de mers
 const i=clamp(Math.round((x+HALF)/S),0,N),j=clamp(Math.round((z+HALF)/S),0,N),c=RI[j*W+i];R.lat=99;R.i=-1;if(c<0)return R;let best=1e9;
 for(let q=-4;q<4;q++){const m=(c+q+RN)%RN,a=road[m],b=road[(m+1)%RN],ex=b.x-a.x,ez=b.z-a.z,l2=ex*ex+ez*ez,t=clamp(((x-a.x)*ex+(z-a.z)*ez)/l2,0,1),px=x-a.x-ex*t,pz=z-a.z-ez*t,d=px*px+pz*pz;
  if(d<best){best=d;R.i=m;R.t=t;R.h=lerp(a.h,b.h,t);R.lat=Math.sqrt(d)*Math.sign(-px*ez+pz*ex)}}return R}
export function heightAt(x,z){const g=gridH(x,z),r=roadAt(x,z),l=Math.abs(r.lat);return l<4.2?r.h:l<6.5?lerp(r.h,g,(l-4.2)/2.3):g}
export function normalAt(x,z,o){const e=.45;return o.set(heightAt(x-e,z)-heightAt(x+e,z),2*e,heightAt(x,z-e)-heightAt(x,z+e)).normalize()}
// parapet unde terenul cade
for(const s of [0,1]){const g=s?1:-1,f=road.map(p=>{const x=p.x-p.tz*26*g,z=p.z+p.tx*26*g;return gridH(x,z)<p.h-3.2});
 for(let i=0;i<RN;i++){let c=0;for(let k=-7;k<=7;k++)c+=f[(i+k+RN)%RN];road[i].rail[s]=c>7?1:0}}

export function detailTex(){const n=256,d=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n,v=y/n,f=(p,o)=>{let s=0,a=.5;for(;o--;p*=2,a*=.5)s+=a*noise(u*p,v*p,p);return s},k=(y*n+x)*4;
  d[k]=clamp(128+190*f(16,4),0,255);const rr=1-Math.abs(f(6,5))*2.6;d[k+1]=clamp(40+190*rr*rr,0,255);d[k+2]=clamp(128+300*f(48,2),0,255);d[k+3]=clamp(128+210*f(4,4),0,255)}
 const t=new T.DataTexture(d,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t}

export function terrainMat(det,tx){const m=new T.MeshStandardMaterial({roughness:.95});
 m.onBeforeCompile=s=>{s.uniforms.det={value:det};for(const k of ['grass','forest','cliff'])s.uniforms['t_'+k]={value:tx[k]};s.uniforms.n_g={value:tx['grass-n']};s.uniforms.n_c={value:tx['cliff-n']};
  s.vertexShader='attribute vec2 aux;varying vec2 vA;varying vec3 vP,vN2;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvA=aux;vP=position;vN2=normal;');
  s.fragmentShader=`uniform sampler2D det,t_grass,t_forest,t_cliff,n_g,n_c;varying vec2 vA;varying vec3 vP,vN2;vec3 wn;float rgh;
 #define TX(t,q,k) textureGrad(t,vP.q*k,dx.q*k,dy.q*k)
 // o față a stâncii: culoare la două scări și normală; departe rămâne doar scara mare
 void fata(vec2 p,vec2 px,vec2 py,float w,bool hi,inout vec3 c1,inout vec3 c2,out vec2 n){c2+=textureGrad(t_cliff,p*.0123,px*.0123,py*.0123).rgb*w;n=(textureGrad(n_c,p*.0123,px*.0123,py*.0123).xy*2.-1.)*1.3;if(hi){c1+=textureGrad(t_cliff,p*.07,px*.07,py*.07).rgb*w;n+=(textureGrad(n_c,p*.07,px*.07,py*.07).xy*2.-1.)*.9;}}
`+s.fragmentShader.replace('#include <color_fragment>',`
   vec3 n0=normalize(vN2),dx=dFdx(vP),dy=dFdy(vP);float dist=length(vViewPosition);vec4 a=texture2D(det,vP.xz*.23),b=texture2D(det,vP.xz*.027),c=texture2D(det,vP.xz*.004);
   float steep=1.-n0.y+(b.a-.5)*.16+(c.a-.5)*.1,al=smoothstep(120.,240.,vP.y+(c.a-.5)*90.),rk=0.,r2g=.5,nearK=smoothstep(140.,15.,dist);vec3 f1=texture2D(t_forest,vP.xz*.31).rgb,ro=vec3(0.),rn=vec3(0.),gr=vec3(0.);vec2 gn=vec2(0.);
   if(steep+al*.06>.125||vP.y>170.){vec2 sv=abs(n0.x)>abs(n0.z)?vP.zy:vP.xy,sx=abs(n0.x)>abs(n0.z)?dx.zy:dx.xy,sy=abs(n0.x)>abs(n0.z)?dy.zy:dy.xy;const vec2 kk=vec2(.011,.017);r2g=textureGrad(det,sv*kk,sx*kk,sy*kk).g;}
   if(steep+al*.06>.125){ // stânca se calculează doar pe pante, numai pe fețele care contează
    vec3 wt=pow(abs(n0),vec3(5.));wt*=step(.05,wt/(wt.x+wt.y+wt.z));wt/=wt.x+wt.y+wt.z;bool hi=dist<420.;float hk=smoothstep(420.,300.,dist);vec3 c1=vec3(0.),c2=vec3(0.);vec2 n;
    if(wt.x>0.){fata(vP.zy,dx.zy,dy.zy,wt.x,hi,c1,c2,n);rn+=vec3(0.,n.y,n.x)*wt.x;}if(wt.y>0.){fata(vP.xz,dx.xz,dy.xz,wt.y,hi,c1,c2,n);rn+=vec3(n.x,0.,n.y)*wt.y;}if(wt.z>0.){fata(vP.xy,dx.xy,dy.xy,wt.z,hi,c1,c2,n);rn+=vec3(n.x,n.y,0.)*wt.z;}
    c1=mix(vec3(0.3407,0.3222,0.3174),c1,hk);vec2 st=vec2(vP.y*.021+b.a*.12,.37);float strata=textureGrad(det,st,vec2(dx.y*.021,0.),vec2(dy.y*.021,0.)).a;
    ro=c1*c2*2.5*mix(vec3(.72,.7,.68),vec3(1.12,1.08,1.),strata)*(.55+.75*r2g);ro=mix(ro,ro*vec3(.62,.68,.5),smoothstep(.55,.8,c.a+n0.y*.3)*.6);rk=smoothstep(.17,.27,steep+al*.06+(c1.r-.4)*.12);}
   if(rk<.99){vec3 g2=TX(t_grass,zx,.037).rgb,g1=vec3(0.0887,0.1075,0.0333);gn=(TX(n_g,zx,.037).xy*2.-1.)*.7*smoothstep(700.,250.,dist);if(dist<300.){g1=mix(g1,TX(t_grass,xz,.16).rgb,smoothstep(300.,200.,dist));if(nearK>0.)gn+=(TX(n_g,xz,.16).xy*2.-1.)*nearK;}
    gr=mix(g2,g1*g2*3.2,.35+.4*nearK);gr*=mix(vec3(.85,1.,.8),vec3(1.25,1.12,.85),smoothstep(.35,.7,c.a*.6+b.r*.4))*1.25;gr=mix(gr,f1*.62*(.6+.8*b.r),smoothstep(.5,.62,b.a*.55+c.r*.45)*.8);gr=mix(gr,gr*vec3(1.35,1.15,.95),al);}
   vec3 col=mix(gr,ro,rk);float shore=1.-smoothstep(8.6,11.,vP.y+b.a*1.5);vec3 gv=f1*vec3(.95,.97,1.05)*(.45+a.b*1.05);col=mix(col,gv*1.15*(vP.y<8.25?.45:1.),shore);
   float rd=1.-smoothstep(5.2,7.6,vA.y+(a.r-.5)*2.);col=mix(col,gv,rd);
   float sn=smoothstep(225.,300.,vP.y+(b.a-.5)*90.+(r2g-.5)*50.)*smoothstep(.62,.36,steep);col=mix(col,vec3(.84,.89,.96)*(.9+.2*a.r),sn);
   wn=normalize(n0+mix(vec3(gn.x,0.,gn.y)*.8,rn*.95,rk)*(1.-sn*.75));rgh=mix(.96,.82,rk);rgh=mix(rgh,.55,sn);rgh=mix(rgh,.35,shore*step(vP.y,8.5));
   diffuseColor.rgb=col;`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=rgh;')
  .replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(wn,0.)).xyz);')
  .replace('#include <aomap_fragment>','float cl=vA.x*mix(.45,1.,smoothstep(.38,.52,texture2D(det,vP.xz*.0009+.2).a));reflectedLight.directDiffuse*=cl;reflectedLight.directSpecular*=cl;reflectedLight.indirectDiffuse*=mix(.72,1.,vA.x);')};
 return m}

// după ce ajunge pe placa video, copia din memorie nu mai e necesară
export const liber=g=>{const f=function(){this.array=null};for(const k in g.attributes)g.attributes[k].onUpload(f);g.index?.onUpload(f)};
export function buildTerrain(scene,mat){const lods=[],C=32,nc=N/C,nx=new Float32Array(W*W*3);
 for(let j=0;j<W;j++)for(let i=0;i<W;i++){const k=j*W+i,l=H[j*W+Math.max(0,i-1)],r=H[j*W+Math.min(N,i+1)],u=H[Math.max(0,j-1)*W+i],d=H[Math.min(N,j+1)*W+i],v=new T.Vector3(l-r,2*S,u-d).normalize();nx.set([v.x,v.y,v.z],k*3)}
 const chunk=(ci,cj,st)=>{const n=C/st,p=[],q=[],a=[],ix=[],w=n+3;
  for(let j=-1;j<=n+1;j++)for(let i=-1;i<=n+1;i++){const sk=i<0||j<0||i>n||j>n,gi=ci*C+clamp(i,0,n)*st,gj=cj*C+clamp(j,0,n)*st,k=gj*W+gi;p.push(gi*S-HALF,H[k]-(sk?st*2.5:0),gj*S-HALF);q.push(nx[k*3],nx[k*3+1],nx[k*3+2]);a.push(SH[k],RD[k])}
  for(let j=0;j<w-1;j++)for(let i=0;i<w-1;i++){const k=j*w+i;ix.push(k,k+w,k+1,k+1,k+w,k+w+1)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(q,3));g.setAttribute('aux',new T.Float32BufferAttribute(a,2));g.setIndex(ix);g.computeBoundingSphere();liber(g);const m=new T.Mesh(g,mat);m.renderOrder=3;m.receiveShadow=st==1;m.matrixAutoUpdate=false;scene.add(m);return m};
 for(let j=0;j<nc;j++)for(let i=0;i<nc;i++)lods.push({x:(i+.5)*C*S-HALF,z:(j+.5)*C*S-HALF,m:[1,2,4].map(s=>chunk(i,j,s))});
 // munții din zare
 const M=110,L=11000,p=[],a=[],ix=[];for(let j=0;j<=M;j++)for(let i=0;i<=M;i++){const x=(i/M-.5)*L,z=(j/M-.5)*L,q=Math.max(Math.abs(x),Math.abs(z));p.push(x,q<HALF-50?-60:natural(x,z)*(1+sm(1500,4500,q)*.45)-25*sm(1300,1000,q),z);a.push(.92,99)}
 for(let j=0;j<M;j++)for(let i=0;i<M;i++){const k=j*(M+1)+i;ix.push(k,k+M+1,k+1,k+1,k+M+1,k+M+2)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('aux',new T.Float32BufferAttribute(a,2));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();liber(g);const far=new T.Mesh(g,mat);far.renderOrder=4;far.matrixAutoUpdate=false;scene.add(far);
 return c=>{for(const l of lods){const d=Math.max(Math.abs(c.x-l.x),Math.abs(c.z-l.z)),k=d<150?0:d<420?1:2;l.m.forEach((m,i)=>m.visible=i==k)}}}

export function buildRoad(scene,det,tx){
 const p=[],uv=[],ix=[],prof=[[-5.6,-.42],[-4.3,-.02],[-4.1,.03],[0,.07],[4.1,.03],[4.3,-.02],[5.6,-.42]],n=prof.length;
 for(let i=0;i<=RN;i++){const r=road[i%RN];for(const [l,y] of prof){p.push(r.x-r.tz*l,r.h+y,r.z+r.tx*l);uv.push(l,i*2.5)}}
 for(let i=0;i<RN;i++)for(let k=0;k<n-1;k++){const a=i*n+k;ix.push(a,a+1,a+n,a+1,a+n+1,a+n)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
 if(g.attributes.normal.getY(3)<0){for(let i=0;i<ix.length;i+=3)[ix[i],ix[i+1]]=[ix[i+1],ix[i]];g.setIndex(ix);g.computeVertexNormals()}
 const m=new T.MeshStandardMaterial({roughness:.9});m.defines={USE_UV:''};
 m.onBeforeCompile=s=>{s.uniforms.det={value:det};s.uniforms.tf={value:tx.forest};s.vertexShader='varying vec3 vP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;');s.fragmentShader='uniform sampler2D det,tf;varying vec3 vP;float rgh;\n'+s.fragmentShader.replace('#include <color_fragment>',`
  vec4 a=texture2D(det,vUv*.9),b=texture2D(det,vUv*vec2(.09,.03)),c=texture2D(det,vUv*vec2(.05,.05));float l=abs(vUv.x);
  vec3 col=vec3(.075,.077,.082)*(.6+.85*a.b)*(.8+.45*b.a);
  float tr=exp(-pow((abs(l-2.)-.75)*3.,2.));col*=1.-.2*tr;
  float cr=smoothstep(.86,.9,c.g)*smoothstep(.5,.62,b.a);col*=1.-.6*cr;
  float w=smoothstep(.07,.05,abs(l-3.75))+smoothstep(.08,.06,l)*step(fract(vUv.y/9.),.42);col=mix(col,vec3(.66)*(.6+.4*a.r),clamp(w,0.,1.)*smoothstep(.22,.42,a.b+b.r*.3));
  float gv=smoothstep(4.02,4.25,l+(a.r-.5)*.35);col=mix(col,texture2D(tf,vP.xz*.31).rgb*vec3(.95,.97,1.05)*(.45+texture2D(det,vP.xz*.23).b*1.05),gv);diffuseColor.rgb=col;rgh=mix(.86-.2*tr,1.,gv);`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=rgh;')};
 const M=new T.Mesh(g,m);M.receiveShadow=true;scene.add(M);
 // parapet metalic
 const rp=[],ri=[],pf=[[0,.42],[.05,.48],[0,.55],[0,.6],[.05,.67],[0,.74]],posts=[];
 for(const s of [0,1])for(let i=0;i<RN;i++){const o=(i+1)%RN;if(!road[i].rail[s]||!road[o].rail[s])continue;const g=s?1:-1,b=rp.length/3;for(const r of [road[i],road[o]])for(const [d,y] of pf){const l=g*(5.0-d);rp.push(r.x-r.tz*l,r.h+y,r.z+r.tx*l)}for(let k=0;k<5;k++)ri.push(b+k,b+k+6,b+k+1,b+k+1,b+k+6,b+k+7);posts.push([road[i],g*5.08])}
 const rg=new T.BufferGeometry();rg.setAttribute('position',new T.Float32BufferAttribute(rp,3));rg.setIndex(ri);rg.computeVertexNormals();
 const st=new T.MeshStandardMaterial({color:0x9aa0a3,metalness:.85,roughness:.42,side:2}),rm=new T.Mesh(rg,st);rm.castShadow=rm.receiveShadow=true;scene.add(rm);
 const im=new T.InstancedMesh(new T.BoxGeometry(.1,1.1,.12),st,posts.length||1),q=new T.Object3D;posts.forEach(([r,l],i)=>{q.position.set(r.x-r.tz*l,r.h+.15,r.z+r.tx*l);q.rotation.y=Math.atan2(r.tx,r.tz);q.updateMatrix();im.setMatrixAt(i,q.matrix)});im.castShadow=true;scene.add(im);
 const base=rp.slice(),pa=rg.attributes.position;
 return{bend(pt,n,i){const k=Math.min(1.5,i*.06);for(let v=0;v<pa.count;v++){const dx=pa.getX(v)-pt.x,dz=pa.getZ(v)-pt.z,d=Math.hypot(dx,dz);if(d>3.2)continue;let w=1-d/3.2;w=w*w*(3-2*w)*k;pa.setXYZ(v,pa.getX(v)-n.x*w,pa.getY(v)-w*.3,pa.getZ(v)-n.z*w)}pa.needsUpdate=true;rg.computeVertexNormals()}}}
