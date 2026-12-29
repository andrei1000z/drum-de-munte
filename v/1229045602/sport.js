// Mașina jucătorilor. Model: „Car Concept”, © Khronos Group și Darmstadt Graphics Group, după un model CC0 de UnityFan, licență CC BY 4.0.
// Modificat: piese regrupate și simplificate, siglele scoase. Tabla se strivește pe placa video, după lista de lovituri.
import * as T from 'three';
import {Car,COM,glareTex} from './car.js';
import {clamp,lerp} from './terrain.js';
import {MOB} from './umbre.js';
import {EN,envU,envGLSL} from './sonde.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),ND=12,WR=.384;let S=null;
const DEF=`uniform int uN;uniform vec4 uA[${ND}],uB[${ND}];uniform vec2 uH;uniform float uOff;attribute vec4 cl,mt;attribute vec2 u0;varying vec4 vCl,vMt;varying vec2 vU,vT;varying float vDm;varying vec3 vO;
float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z)*2.-1.;}
// uB.w=0: amprentă din față sau spate (centru, cât a mai rămas, sensul, lățimea); uB.w=1: lovitură locală (punct, rază; direcție și adâncime)
vec3 dfm(vec3 o,out float dm){vec3 p=o;dm=0.;if(uN==0)return p;float n1=vn(o*4.3+3.),n2=vn(o*11.7),n3=vn(o*27.);
 for(int i=0;i<${ND};i++){if(i>=uN)break;vec4 a=uA[i],b=uB[i];
  if(b.w<.5){float sg=a.z,L=sg>0.?uH.x:uH.y,bz=o.z*sg;if(bz<.25)continue;float cr=L-a.y,e=max(0.,abs(p.x-a.x)-a.w),lim=a.y+e*e*1.15+e*.16+n1*.09*min(1.,cr*4.)+n2*.04*min(1.,cr*5.),ov=p.z*sg-lim,up=smoothstep(.42,.72,o.y);
   if(ov>0.){p.z=sg*(lim+ov*.13);dm=max(dm,min(1.,ov*2.4));p.y+=min(.36,ov*(.46+n1*.42))*up;p.x+=sign(o.x)*ov*.14*(1.-up);}
   else if(ov>-.6&&bz>.85){float t=.17*(1.+ov/.6)*min(1.,cr*2.)*(1.+n1*.7)*max(0.,1.-e*.7)*up;p.y+=t;dm=max(dm,t*1.3);}
  }else{vec3 q=p-a.xyz;q.y*=.85;float d=length(q);if(d<a.w){float w=1.-d/a.w;w=w*w*(3.-2.*w);float s=length(b.xyz);p+=b.xyz*w*(1.+n1*.75)+vec3(n2,n1*.7,n2)*s*w*.18;dm=max(dm,min(1.,w*s*2.2));}}}
 p+=vec3(n3,n2,n3)*.02*smoothstep(.08,.5,dm);vec3 D=p-o;float l=length(D);if(l>.95)p=o+D*.95/l;return p;}
`,BEG='float dmv;vec3 transformed=dfm(position,dmv);vDm=dmv;vO=position;vCl=cl;vMt=mt;vU=uv;vT=u0*20.005;{float pb=floor(mt.w*255.+.5);if(pb>.5&&mod(floor(uOff/pb),2.)>.5)transformed=vec3(0.,.5,0.);}';
const FP=`uniform sampler2D uAO,uTr,uTs,uDet;uniform vec3 uL,uAc;uniform float uDirt;varying vec4 vCl,vMt;varying vec2 vU,vT;varying float vDm;varying vec3 vO;float gTy,gAo,gDg,gDi;
float h1(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5);}
vec3 faceN(){return normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));}
vec3 bump(vec3 N,vec2 uv,vec3 t,float k){vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);vec2 c=dFdx(uv),d=dFdy(uv);vec3 q=cross(b,N),r=cross(N,a),X=q*c.x+r*d.x,Y=q*c.y+r*d.y;float m=max(dot(X,X),dot(Y,Y));return m<=0.?N:normalize(N+(X*t.x+Y*t.y)*k/sqrt(m));}
`;
const CRUMP='if(vDm>.01)normal=normalize(mix(normal,faceN(),smoothstep(.02,.2,vDm)*.9));';
function mats(col,det){const U={uN:{value:0},uA:{value:Array.from({length:ND},()=>new T.Vector4)},uB:{value:Array.from({length:ND},()=>new T.Vector4)},uH:{value:new T.Vector2(2.42,1.94)},uOff:{value:0},uAO:{value:S.ao},uTr:{value:S.tr},uTs:{value:S.ts},uDet:{value:det},uL:{value:V(2.4,.5,0)},uAc:{value:new T.Color(col)},uDirt:{value:0},uId:{value:1},...envU()};
 const inj=(m,key,f)=>{m.envMap=EN.def;m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader=DEF+s.vertexShader.replace('#include <begin_vertex>',BEG);s.fragmentShader=(key=='sticla'?f(s.fragmentShader):f(s.fragmentShader).replace('#include <dithering_fragment>','gl_FragColor.a=uId;')).replace('#include <common>','#include <common>\nuniform float uId;'+FP).replace('#include <envmap_physical_pars_fragment>',envGLSL())};m.customProgramCacheKey=()=>'sport-'+key;return m};
 const wear='float gr=texture2D(uDet,vec2(vO.z,vO.x+vO.y)*.55).b,g2=texture2D(uDet,vec2(vO.z,vO.y-vO.x)*1.9).r;gDg=smoothstep(.10,.42,vDm+(gr-.5)*.35);gDi=uDirt*smoothstep(1.05,.15,vO.y)*smoothstep(.25,.75,gr*.7+g2*.5+.12);gAo=vCl.a>.5?texture2D(uAO,vU).r:.72;';
 const paint=inj(new T.MeshPhysicalMaterial({color:col,clearcoat:1,clearcoatRoughness:.035,envMapIntensity:1.15}),'vopsea',f=>f.replace('#include <color_fragment>',wear+`gAo=mix(1.,gAo,.45);gTy=vMt.z*25.5;vec3 bc=gTy>15.?vec3(.013,.013,.014):diffuseColor.rgb;float sc=smoothstep(.84,.95,g2+gDg*.22)*gDg*.8;bc=mix(bc,bc*.42,gDg*.6);bc=mix(bc,vec3(.17,.17,.18),sc);bc=mix(bc,vec3(.23,.185,.125)*(.6+.8*g2),gDi);diffuseColor.rgb=bc;`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(gTy>15.?.36:.34,.5,gDg),.95,gDi);').replace('#include <metalnessmap_fragment>','float metalnessFactor=(gTy>15.?.25:.58)*(1.-gDi);')
  .replace('#include <normal_fragment_maps>',CRUMP+'{float fd=length(vViewPosition);if(fd<9.){vec3 fl=vec3(h1(floor(vO*620.)),h1(floor(vO*620.)+7.),h1(floor(vO*620.)+13.))-.5;normal=normalize(normal+fl*.16*(1.-fd/9.));}}')
  .replace('#include <clearcoat_normal_fragment_begin>','#include <clearcoat_normal_fragment_begin>\nif(vDm>.01)clearcoatNormal=normalize(mix(clearcoatNormal,faceN(),smoothstep(.02,.2,vDm)*.85));')
  .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat*=(1.-gDg*.75)*(1.-gDi);')
  .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=gAo;reflectedLight.indirectSpecular*=mix(.35,1.,gAo);\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect*=mix(.3,1.,gAo);\n#endif\n'));
 // tot restul: interior, mecanică, lumini, roți
 const rest=inj(new T.MeshStandardMaterial({envMapIntensity:1}),'rest',f=>f.replace('#include <color_fragment>',wear+`gTy=vMt.z*25.5;vec3 bc=vCl.rgb*vCl.rgb;if(abs(gTy-2.)<.2)bc=uAc*.62;bc=mix(bc,vec3(.13,.12,.11)*(.4+gr),gDg*.55);bc=mix(bc,vec3(.23,.185,.125)*(.6+.8*g2),gDi*step(vO.y,.6)*.8);
   float rr=length(vO.yz),an=atan(vO.z,vO.y);if(abs(gTy-10.)<.2)bc*=.75+.5*smoothstep(.0,.004,abs(fract(rr*38.)-.5)*.05);if(abs(gTy-13.)<.2){vec2 q=vec2(an*7.64+floor(rr*52.)*.5,rr*52.);q=fract(q)-.5;bc*=mix(1.,.12,smoothstep(.30,.24,length(q))*step(.10,rr)*step(rr,.185));}diffuseColor.rgb=bc;`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(vMt.x,.85,max(gDg*.5,gDi));').replace('#include <metalnessmap_fragment>','float metalnessFactor=vMt.y*(1.-gDi*.7);')
  .replace('#include <normal_fragment_maps>',CRUMP+`{float fd=length(vViewPosition);if(abs(gTy-11.)<.2)normal=bump(normal,vT*vec2(1.,4.),texture2D(uTr,vT*vec2(1.,4.)).xyz*2.-1.,1.1);else if(fd<5.&&gTy>1.8&&gTy<3.2)normal=bump(normal,vT,gTy>2.7?vec3((texture2D(uDet,vT*40.).rg-.5)*2.,1.):texture2D(uTs,vT*vec2(200.,400.)).xyz*2.-1.,.55*(1.-fd/5.));}`)
  .replace('#include <emissivemap_fragment>','{float ok=step(vDm,.16);totalEmissiveRadiance=(abs(gTy-5.)<.2?vec3(.86,.94,1.)*uL.x:abs(gTy-6.)<.2?vec3(1.,.035,.012)*uL.y:abs(gTy-7.)<.2?vec3(1.,.36,.02)*uL.z:vec3(0.))*ok;}')
  .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=gAo;reflectedLight.indirectSpecular*=gAo;reflectedLight.directDiffuse*=mix(1.,gAo,.45);'));
 const glass=inj(new T.MeshStandardMaterial({color:0,roughness:.03,metalness:0,envMapIntensity:1.5,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}),'sticla',f=>f.replace('#include <color_fragment>','gTy=9.;gAo=1.;gDg=0.;gDi=0.;diffuseColor=vec4(.012,.017,.018,1.);')
  .replace('#include <opaque_fragment>',`float fr=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),4.);float al=mix(.34,.95,fr);
   if(vDm>.012){vec2 q=vec2(vO.x+vO.y*.4,vO.z+vO.y*.6)*13.,ic=floor(q),fc=fract(q);float m1=9.,m2=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),o=vec2(h1(vec3(ic+g,1.)),h1(vec3(ic+g,5.)));float d=length(g+o-fc);if(d<m1){m2=m1;m1=d;}else m2=min(m2,d);}float ck=(1.-smoothstep(.0,.07,m2-m1))*smoothstep(.012,.05,vDm);outgoingLight+=vec3(.75,.8,.82)*(ck*.8+smoothstep(.05,.3,vDm)*.18);al=max(al,max(ck*.85,smoothstep(.05,.3,vDm)*.6));if(vDm>.3&&h1(vec3(ic,3.))>.45)discard;}
   gl_FragColor=vec4(outgoingLight,al);`));
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});depth.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader=DEF+s.vertexShader.replace('#include <begin_vertex>',BEG)};depth.customProgramCacheKey=()=>'sport-umbra';
 // piesele simple ale mașinii poartă același semn, ca imaginea lor să fie urmărită odată cu mașina
 const tag=(m,q=1)=>{m.onBeforeCompile=s=>{s.uniforms.uId=U.uId;s.fragmentShader='uniform float uId;\n'+s.fragmentShader.replace('#include <dithering_fragment>','gl_FragColor.a='+(q<1?'uId<.9?.3:1.;':'uId;'))};m.customProgramCacheKey=()=>'semn'+q;return m};
 return{U,paint,rest,glass,depth,tag}}
export async function loadSport(tl,low,weak){const [H,b,ao,tr,ts]=await Promise.all([fetch('masina.json').then(r=>r.json()),fetch('masina.bin').then(r=>r.arrayBuffer()),tl.loadAsync('auto-ao.jpg'),tl.loadAsync('auto-banda.jpg'),tl.loadAsync('auto-tes.png')]);
 for(const t of [ao,tr,ts]){t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=low?1:4}S={ao,tr,ts,g:{},low,weak};
 for(const k in H.m){if(low&&/0$/.test(k)&&k!='roata0')continue;const m=H.m[k],P=new Int16Array(b,m.p,m.n*4),p=new Float32Array(m.n*3);for(let i=0;i<m.n;i++)for(let q=0;q<3;q++)p[i*3+q]=P[i*4+q]*H.q;const g=new T.BufferGeometry;g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(b,m.no,m.n*4),4,true));g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(b,m.uv,m.n*2),2,true));g.setAttribute('u0',new T.BufferAttribute(new Int16Array(b,m.u0,m.n*2),2,true));g.setAttribute('cl',new T.BufferAttribute(new Uint8Array(b,m.c,m.n*4),4,true));g.setAttribute('mt',new T.BufferAttribute(new Uint8Array(b,m.mt,m.n*4),4,true));g.setIndex(new T.BufferAttribute(m.w==4?new Uint32Array(b,m.ix,m.i):new Uint16Array(b,m.ix,m.i),1));g.computeBoundingSphere();S.g[k]=g}
 // vârfurile de evacuare, lipsesc din model
 S.pipe=new T.CylinderGeometry(.052,.052,.13,24,1,true).rotateX(Math.PI/2);S.pin=new T.CircleGeometry(.05,20).rotateY(Math.PI);S.pm=new T.MeshStandardMaterial({color:0xa9adb2,metalness:1,roughness:.22,side:2});S.pd=new T.MeshBasicMaterial({color:0x020202});
 const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),r=x.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(.3,'#9cf');r.addColorStop(.55,'#f93a');r.addColorStop(1,'#f300');x.fillStyle=r;x.fillRect(0,0,64,64);S.fl=new T.CanvasTexture(c);S.fl.colorSpace=T.SRGBColorSpace;return S}
export class Sport extends Car{
 dims(){this.HF=2.42;this.HR=1.94;this.HW=1.09;this.WR=WR;this.WXX=.978;this.WZZ=[1.486,-1.314];this.top=1.14;this.sport=true;
  this.SEAT=[0,-.35,.42];this.LEAN=.40;this.DOOR=[1.66,.35];this.EYE=[0,.975,.36];this.FRONT=[0,1.0,1.72];this.SW=[0,.685,.955,.140,.985];this.PED=[[.09,.24,1.36],[-.085,.24,1.36]];this.HND=[.93,.97,-.48];
  // puncte de contact cu solul
  this.PT=[.95,.2,1,-.95,.2,1,.95,.2,-1,-.95,.2,-1,1.0,.66,1,-1.0,.66,1,1.0,.72,-1,-1.0,.72,-1,.62,1.12,.1,-.62,1.12,.1,.6,1.1,-.35,-.6,1.1,-.35]}
 look(scene,det,color){const G=S.g,M=this.ms=mats(color,det);this.mat=this.dmat=this.pm=M.paint;this.u={dirt:M.U.uDirt,brk:{value:0}};this.D=[];
  this.g=new T.Group;scene.add(this.g);this.in=new T.Group;this.in.position.y=-COM;this.g.add(this.in);
  const mk=(g,m,sh=true,p=this.in)=>{const q=new T.Mesh(g,m);q.receiveShadow=true;p.add(q);return q},umb=(g,p=this.in)=>{const q=new T.Mesh(g,M.paint);q.castShadow=true;q.customDepthMaterial=M.depth;q.layers.set(MOB);p.add(q)};umb(G.corp1);umb(G.vopsea1);
  const L=this.L=[0,1,2].map(()=>new T.Group);for(const l of L)this.in.add(l);this.dg=new T.Group;this.dp=V(1.089,.643,.998);this.dg.position.copy(this.dp);const di=new T.Group;di.position.copy(this.dp).negate();this.dg.add(di);this.door=0;
  const lo=S.low?1:0;if(!lo){mk(G.corp0,M.rest,true,L[0]);mk(G.vopsea0,M.paint,true,L[0]);mk(G.sticla0,M.glass,false,L[0]).renderOrder=5;L[0].add(this.dg);mk(G.usa0,M.rest,true,di);mk(G.usav0,M.paint,true,di);mk(G.usag0,M.glass,false,di).renderOrder=5}
  for(const k of [1,2]){mk(G['corp'+k],M.rest,k==1,L[k]);mk(G['vopsea'+k],M.paint,true,L[k]);mk(G['sticla'+k],M.glass,false,L[k]).renderOrder=5}
  // volanul: se învârte în jurul axei lui, spre șofer
  this.stw={h:new T.Group,w:new T.Group};this.stw.h.position.set(0,.645,.955);this.stw.h.rotation.x=.2;const vi=mk(G.volan,M.rest,false,this.stw.w);vi.rotation.x=-Math.PI/2;this.stw.h.add(this.stw.w);const near=this.near=new T.Group;this.in.add(near);near.add(this.stw.h);
  this.bag=new T.Mesh(new T.SphereGeometry(.24,20,14).scale(1,1,.72),M.tag(new T.MeshStandardMaterial({color:0xe9e6df,roughness:.95})));this.bag.position.set(0,0,-.17);this.bag.visible=false;this.stw.h.add(this.bag);this.bagT=0;
  // bordul: ecran desenat din turație, treaptă și viteză
  const cv=this.dc=document.createElement('canvas');cv.width=512;cv.height=256;this.dx=cv.getContext('2d');this.dt2=new T.CanvasTexture(cv);this.dt2.flipY=false;this.dt2.colorSpace=T.SRGBColorSpace;this.dt2.generateMipmaps=false;this.dt2.minFilter=T.LinearFilter;near.add(new T.Mesh(G.bord,M.tag(new T.MeshBasicMaterial({map:this.dt2,color:new T.Color(1.5,1.5,1.5),polygonOffset:true,polygonOffsetFactor:-1}),.3)));this.dash({rpm:950,g:1},0,true);
  // cutia mașinii și a bordului, pentru netezirea imaginii în mișcare
  {const b=(G.bord.boundingBox||(G.bord.computeBoundingBox(),G.bord.boundingBox)),e=.02;this.g.userData.cutie=[V(-1.25,.05-COM,-this.HR-.15),V(1.25,this.top+.1-COM,this.HF+.2)];this.g.userData.bord=[V(b.min.x-e,b.min.y-e-COM,b.min.z-e),V(b.max.x+e,b.max.y+e-COM,b.max.z+e)]}
  const pc=document.createElement('canvas');pc.width=256;pc.height=64;this.px=pc;this.pt=new T.CanvasTexture(pc);this.pt.flipY=false;this.pt.colorSpace=T.SRGBColorSpace;this.pt.anisotropy=4;this.plate=new T.Mesh(G.numar,M.tag(new T.MeshStandardMaterial({map:this.pt,roughness:.4})));this.in.add(this.plate);this.setPlate('');
  this.fl=[];for(const s of [.3,-.3]){const p=new T.Mesh(S.pipe,this.pmt??=M.tag(S.pm.clone()));p.position.set(s,.30,-1.875);near.add(p);const d=new T.Mesh(S.pin,S.pd);d.position.set(s,.30,-1.86);near.add(d);const f=new T.Sprite(new T.SpriteMaterial({map:S.fl,blending:T.AdditiveBlending,depthWrite:false,transparent:true,color:new T.Color(3,2.4,2)}));f.position.set(s,.30,-2.06);f.visible=false;this.in.add(f);this.fl.push(f)}this.flT=0;
  this.gl=[1,-1].map(s=>{const m=new T.Sprite(new T.SpriteMaterial({map:glareTex(),blending:T.AdditiveBlending,depthWrite:false,transparent:true,color:new T.Color(1.9,2.05,2.3)}));m.position.set(s*.66,.66,2.36);m.scale.setScalar(1.0);m.visible=false;this.in.add(m);return m});
  this.wh=[];for(let i=0;i<4;i++){const s=i%2?-1:1,w=new T.Group,h=new T.Group,f=new T.Group;if(s<0)f.rotation.y=Math.PI;const a=mk(G.roata0,M.rest,true,f),b=mk(G.roata1,M.rest,true,f),c=mk(G.roata2,M.rest,false,f);umb(G.roata1,f);w.add(f);h.add(w);const e=mk(G.etrier,M.rest,false,h);e.scale.x=s;if(i>1)e.rotation.x=.5;this.in.add(h);this.wh.push({h,w,s,ls:[a,b,c],e,x:s*this.WXX,z:this.WZZ[i>>1],y:WR,sp:0,a:0,on:0,slip:0,bend:0,om:0,c:0,len:.1})}
  this.int=new T.Group;this.kg=new T.Group;this.parts=[];this.kit=[];this.blk=[];this.wells=[];
  this.in.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false});for(const o of [this.dg,this.stw.w,this.bag,this.plate,...this.gl,...this.fl,...this.wh.flatMap(k=>[k.h,k.w])])o.matrixAutoUpdate=true;this.lod(0)}
 lod(d2){const l=S.low?(d2<4900?1:2):S.weak?(d2<22?0:d2<4900?1:2):d2<900?0:d2<14400?1:2;if(l===this.lv)return;this.lv=l;this.L.forEach((g,i)=>g.visible=i==l);this.near.visible=d2<4900;for(const k of this.wh){k.ls.forEach((m,i)=>m.visible=i==l||S.low&&i==0&&l==1);if(S.low&&l==1)k.ls[1].visible=false;k.e.visible=l==0||S.low&&l==1}}
 setPlate(t){const c=this.px,x=c.getContext('2d');t=(t||'').toUpperCase().replace(/[^A-ZĂÂÎȘȚ0-9 ]/g,'').trim().slice(0,9)||'MT 400 KM';if(t===this.ptx)return;this.ptx=t;x.fillStyle='#f2f2ee';x.fillRect(0,0,256,64);x.fillStyle='#0b3aa0';x.fillRect(0,0,30,64);x.fillStyle='#ffd400';for(let i=0;i<12;i++)x.fillRect(14+Math.cos(i*.5236)*8,20+Math.sin(i*.5236)*8,2,2);x.fillStyle='#fff';x.font='700 18px sans-serif';x.textAlign='center';x.fillText('RO',15,54);x.fillStyle='#111';x.font=`700 ${t.length>8?36:42}px "Barlow Condensed","Arial Narrow",sans-serif`;x.fillText(t,143,48,210);x.strokeStyle='#111';x.lineWidth=3;x.strokeRect(1.5,1.5,253,61);this.pt.needsUpdate=true}
 dash(m,v,force){const k=Math.round(m.rpm/90)+'|'+m.g+'|'+Math.round(v);if(k===this.dk&&!force)return;this.dk=k;const x=this.dx;x.fillStyle='#04070a';x.fillRect(0,0,512,256);const n=34,p=m.rpm/9000*n;for(let i=0;i<n;i++){x.fillStyle=i<p?(i>n*.86?'#ff2a12':i>n*.72?'#ffb000':'#e9f6ff'):'#17242c';x.fillRect(66+i*11.3,34,8.6,34+i*.5)}x.textAlign='center';x.fillStyle='#fff';x.font='700 132px "Barlow Condensed","Arial Narrow",sans-serif';x.fillText(Math.round(v),296,196);x.font='600 26px "Barlow Condensed",sans-serif';x.fillStyle='#8fb3c4';x.fillText('km/h',296,228);x.fillStyle=m.rpm>7600?'#ff3b1f':'#ffb27a';x.font='700 96px "Barlow Condensed","Arial Narrow",sans-serif';x.fillText(m.g<0?'R':m.g,128,184);this.dt2.needsUpdate=true}
 // ușa se ridică și se depărtează, ca un fluture
 setDoor(v){this.door=v;this.dg.rotation.set(1.02*v,.12*v,-.42*v,'ZYX')}
 setColor(c){this.mat.color.set(c);this.ms.U.uAc.value.set(c)}
 push(a,b){const U=this.ms.U;let i=this.D.length;if(b[3]<.5){const j=this.D.findIndex(q=>q[1][3]<.5&&q[0][2]===a[2]&&Math.abs(q[0][0]-a[0])<.36);if(j>=0)i=j}if(i>=ND){this.D.splice(this.D.findIndex(q=>q[1][3]>.5)>>>0,1);i=this.D.length}this.D[i]=[a,b];this.D.forEach((q,k)=>{U.uA.value[k].fromArray(q[0]);U.uB.value[k].fromArray(q[1])});U.uN.value=this.D.length}
 refit(){}
 repair(){this.D=[];const U=this.ms.U;U.uN.value=0;U.uOff.value=0;U.uDirt.value=0;this.dmg=0;this.hf=this.HF;this.hr=this.HR;this.pend=null;this.bagT=0;this.bag.visible=false;this.plate.visible=true;this.dl=0;this.dg.visible=true;this.wh.forEach((w,i)=>{w.bend=0;w.off=0;w.h.visible=true;w.z=this.WZZ[i>>1]})}
 lose(id,x,y,z,n){const U=this.ms.U;if(U.uOff.value&id)return;U.uOff.value|=id;const m=new T.Mesh(new T.SphereGeometry(.1,12,8).scale(1.15,.45,1.3),this.mat);m.position.set(x,y,z);m.visible=false;this.in.add(m);m.updateMatrixWorld(true);this.fx.debris(m,this.v,n||this.up);this.in.remove(m)}
 dropDoor(n){if(this.dl||S.low||this.door>0)return;this.dl=1;this.fx.debris(this.dg,this.v,n);this.dg.visible=false}
 imprint(lx,cz,sg,wd){this.push([lx,cz,sg,wd],[0,0,0,0]);const cr=(sg>0?this.HF:this.HR)-cz;
  if(sg<0&&cr>.12&&this.plate.visible){this.fx.debris(this.plate,this.v,W.copy(this.fw).multiplyScalar(-1));this.plate.visible=false}if(cr>.3)this.lose(4,.4,.9,1.4,this.up);
  this.wh.forEach((k,i)=>{const z0=this.WZZ[i>>1],q=Math.abs(z0)+.39;if(z0*sg<0||Math.abs(k.x-lx)>wd+.4||cz>q)return;k.z=z0-sg*(q-cz)*.5;k.bend=clamp((q-cz)*.7,k.bend,.28);if(!k.off&&cz<q-.31){k.off=1;k.h.visible=false;this.fx.debris(k.h,this.v,this.up)}});
  if(sg>0&&cr>.12&&!this.bagT)this.bagT=1e-3}
 crash(pt,n,sp,soft=1){if(sp<2.6)return;const s=Math.min(.52,(sp-2)*.034*soft),q=Q.copy(this.q).conjugate(),l=pt.clone().sub(this.p).applyQuaternion(q),d=n.clone().applyQuaternion(q);l.y=clamp(l.y+COM,.25,1.1);
  this.push([l.x,l.y,l.z,.45+s*1.5],[d.x*s,d.y*s,d.z*s,1]);if(d.z<-.6)this.hf=Math.max(this.HF-.7,this.hf-s*.7);if(d.z>.6)this.hr=Math.max(this.HR-.6,this.hr-s*.7);this.dmg=Math.min(1,this.dmg+s*.62);
  const side=l.x>0?1:-1;if(Math.abs(d.x)>.4||l.y>.8){if(s>.05&&Math.abs(l.z-.4)<1.5)this.lose(side>0?1:2,side*1.05,.96,.42,n);if(side>0&&s>.26&&Math.abs(l.z-.15)<1.1)this.dropDoor(n)}
  for(const w of this.wh)if(Math.hypot(w.x-l.x,w.z-l.z)<1){w.bend=clamp(w.bend+s*.4,0,.28);if(!w.off&&w.bend>.17&&this.dmg>.4&&s>.2){w.off=1;w.h.visible=false;this.fx.debris(w.h,this.v,n)}}
  this.fx.crash(pt,n,sp,l.y>.7)}
 bang(){this.flT=.09}
 anim(dt,a=1){if(this.pend){this.imprint(...this.pend);this.pend=null}if(this.net){this.rp.copy(this.p);this.rq.copy(this.q)}else{this.rp.copy(this.p0).lerp(this.p,a);this.rq.copy(this.q0).slerp(this.q,a)}this.sync();this.stw.w.rotation.z=-this.steer*7.5;
  const L=this.ms.U.uL.value,al=this.dmg<1;L.x=!al?0:this.flash?15:3.2;L.y=!al?0:this.brk>.05?7:.9;L.z=0;for(const g of this.gl)g.visible=!!this.flash&&this.hf>this.HF-.25;
  if(this.flT>0){this.flT-=dt;for(const f of this.fl){f.visible=this.flT>0&&this.hr>this.HR-.15;f.scale.setScalar(.22+Math.random()*.3)}}
  if(this.bagT){this.bagT+=dt;const t=this.bagT,k=t<.05?t/.05:t<.35?1:Math.max(.42,1-(t-.35)*.9);this.bag.visible=true;this.bag.scale.set(k,k*(t>1?.8:1),Math.max(.25,k))}
  for(let i=0;i<4;i++){const k=this.wh[i],y=.10+WR-k.len;k.vy=lerp(k.vy??y,y,Math.min(1,dt*30));k.h.position.set(k.x,k.vy,k.z);k.h.rotation.set(0,(i<2?this.steer:0),-k.s*k.bend,'YXZ');k.a+=k.sp*dt;k.w.rotation.x=k.a%6.28318}}
}
const W=V(),Q=new T.Quaternion;
