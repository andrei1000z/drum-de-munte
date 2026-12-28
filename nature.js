// Cer, apă, brazi, stânci, iarbă
import * as T from 'three';
import {clamp,lerp,rnd,noise,WATER,N,S,HALF,W,H,RD,SH,SUN,gridH,normalAt,roadAt} from './terrain.js';
const canvas=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t};
export function buildSky(ren,scene){
 const mat=new T.ShaderMaterial({side:1,depthWrite:false,uniforms:{sun:{value:SUN}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 d;uniform vec3 sun;
 float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
 float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
 float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.13+vec3(3.1,1.7,5.3);a*=.5;}return s;}
 void main(){vec3 v=normalize(d);float y=max(v.y,0.),mu=max(dot(v,sun),0.);
  vec3 c=mix(vec3(.62,.72,.82),vec3(.10,.24,.56),pow(y,.42));c+=vec3(1.,.72,.42)*(pow(mu,6.)*.16+pow(mu,60.)*.35);
  if(v.y>.015){vec2 q=v.xz/(v.y+.12);vec3 p=vec3(q*1.15,2.);float f=fb(p+fb(p*1.3)*.7),k=smoothstep(.5,.74,f)*smoothstep(.015,.16,v.y);
   float l=fb(p+vec3(sun.xz*.16,0.)+fb(p*1.3)*.7);float sh=clamp(.62+(f-l)*3.2,.25,1.15);c=mix(c,mix(vec3(.5,.56,.66),vec3(1.25,1.2,1.12),sh)*(1.+pow(mu,8.)*.7),k*.93);}
  c+=vec3(22.,18.,13.)*smoothstep(.99955,.9998,dot(v,sun));
  if(v.y<0.)c=mix(c,vec3(.13,.14,.1),smoothstep(0.,-.12,v.y));gl_FragColor=vec4(c,1.);}`});
 const s=new T.Scene();s.add(new T.Mesh(new T.SphereGeometry(10,32,24),mat));const rt=new T.WebGLCubeRenderTarget(1024,{type:T.HalfFloatType}),cc=new T.CubeCamera(.1,50,rt);cc.update(ren,s);scene.background=rt.texture;
 const pm=new T.PMREMGenerator(ren);scene.environment=pm.fromScene(s,0,.1,50).texture;scene.fog=new T.FogExp2(0xa9bccd,.00034)}
export function buildWater(scene,det){const m=new T.MeshStandardMaterial({color:0x0b2a30,roughness:.07,metalness:.1,transparent:true,opacity:.93,envMapIntensity:1.2}),u={value:0};
 m.onBeforeCompile=s=>{s.uniforms.det={value:det};s.uniforms.tm=u;s.vertexShader='varying vec2 wp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xz;');
 s.fragmentShader='uniform sampler2D det;uniform float tm;varying vec2 wp;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`vec4 a=texture2D(det,wp*.045+tm*.006),b=texture2D(det,wp.yx*.11-tm*.011);float f=1./(1.+length(vViewPosition)*.008);vec3 wn=normalize(vec3((a.r+b.a-1.)*.16*f,1.,(a.a+b.r-1.)*.16*f));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`)};
 const w=new T.Mesh(new T.CircleGeometry(420,64).rotateX(-Math.PI/2),m);w.position.set(-40,WATER,30);w.receiveShadow=true;scene.add(w);return t=>u.value=t}

function pineGeo(){const p=[],n=[],uv=[],c=[],ix=[];const quad=(v,no,u,col)=>{const b=p.length/3;v.forEach((q,i)=>{p.push(...q);n.push(...no[i]);uv.push(...u[i]);c.push(...col[i])});ix.push(b,b+1,b+2,b,b+2,b+3)};
 for(let i=0;i<5;i++){const a=i/5*6.283,b=(i+1)/5*6.283,A=[Math.cos(a),Math.sin(a)],B=[Math.cos(b),Math.sin(b)],r=.2,k=[.3,.2,.14];quad([[A[0]*r,-.6,A[1]*r],[B[0]*r,-.6,B[1]*r],[0,9,0],[0,9,0]].reverse(),[[0,1,0],[0,1,0],[B[0],0,B[1]],[A[0],0,A[1]]],[[.01,.02],[.03,.02],[.03,.05],[.01,.05]],[k,k,k,k])}
 const L=17;for(let l=0;l<L;l++){const t=l/(L-1),y=1.3+t*8.1,r=lerp(2.5,.28,Math.pow(t,.85))*(.88+rnd()*.24),m=t>.8?4:6;
  for(let j=0;j<m;j++){const a=l*2.4+j/m*6.283+rnd()*.4,ca=Math.cos(a),sa=Math.sin(a),w=r*.52,dr=lerp(.42,.05,t)*r,rr=r*(.8+rnd()*.35),nn=[ca*.6,.75,sa*.6],q=.32+.25*t,o=.95+rnd()*.25;
   quad([[-sa*-w,y+.12,ca*-w],[ca*rr+sa*w,y-dr,sa*rr-ca*w],[ca*rr-sa*w,y-dr,sa*rr+ca*w],[-sa*w,y+.12,ca*w]],[nn,nn,nn,nn],[[0,0],[0,1],[1,1],[1,0]],[[q,q,q],[o,o,o],[o,o,o],[q,q,q]])}}
 quad([[-.35,8.9,0],[.35,8.9,0],[.35,10.4,0],[-.35,10.4,0]],Array(4).fill([0,1,0]),[[0,0],[1,0],[1,1],[0,1]],Array(4).fill([1,1,1]));
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);return g}
const branchTex=()=>canvas(256,256,x=>{x.fillStyle='rgba(38,58,28,.004)';x.fillRect(0,0,256,256);x.lineCap='round';
 const tw=(x0,y0,x1,y1,l)=>{const n=Math.hypot(x1-x0,y1-y0)/1.7|0,a=Math.atan2(y1-y0,x1-x0);for(let i=0;i<n;i++){const t=i/n,px=lerp(x0,x1,t),py=lerp(y0,y1,t),q=l*(1-t*.45);for(const s of [-1,1]){const b=a+s*(.75+rnd()*.45),g=44+rnd()*52;x.strokeStyle=`rgb(${g*.74|0},${g|0},${g*.55|0})`;x.lineWidth=2;x.beginPath();x.moveTo(px,py);x.lineTo(px+Math.cos(b)*q,py+Math.sin(b)*q);x.stroke()}}};
 tw(128,255,128,8,20);for(let i=0;i<9;i++){const y=246-i*25,r=(1-i/10)*112;tw(128,y,128-r,y-r*.62,17);tw(128,y,128+r,y-r*.62,17)}x.fillStyle='#4a3a28';x.fillRect(0,240,12,16)});
export function buildForest(scene,ren,hash,bark){
 const geo=pineGeo(),tex=branchTex(),near=new T.MeshStandardMaterial({map:tex,alphaTest:.4,side:2,vertexColors:true,roughness:.9,envMapIntensity:1});
 // impostor randat chiar din bradul detaliat
 const rt=new T.WebGLRenderTarget(256,512,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}),sc=new T.Scene,cam=new T.OrthographicCamera(-2.8,2.8,10.6,-.6,.1,20);cam.position.z=10;sc.add(new T.Mesh(geo,new T.MeshBasicMaterial({map:tex,alphaTest:.4,side:2,vertexColors:true,toneMapped:false})));
 ren.setRenderTarget(rt);ren.setClearColor(0x0a1206,0);ren.clear();ren.render(sc,cam);ren.setRenderTarget(null);
 const fg=new T.BufferGeometry(),p=[],n=[],uv=[],ix=[];for(let k=0;k<3;k++){const a=k*1.0472,c=Math.cos(a)*2.8,s=Math.sin(a)*2.8,b=k*4;p.push(-c,-.6,-s,c,-.6,s,c,10.6,s,-c,10.6,-s);for(let i=0;i<4;i++)n.push(0,1,0);uv.push(0,0,1,0,1,1,0,1);ix.push(b,b+1,b+2,b,b+2,b+3)}
 fg.setAttribute('position',new T.Float32BufferAttribute(p,3));fg.setAttribute('normal',new T.Float32BufferAttribute(n,3));fg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));fg.setIndex(ix);
 const far=new T.MeshStandardMaterial({map:rt.texture,alphaTest:.3,side:2,roughness:1,envMapIntensity:1});
 for(const m of [near,far])m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;','float faceDirection=1.;').replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <aomap_fragment>','reflectedLight.directSpecular*=0.;reflectedLight.indirectSpecular*=0.;')};
 const CH=128,cells={},v=new T.Vector3;
 for(let z=-960;z<960;z+=8.5)for(let x=-960;x<960;x+=8.5){const a=x+rnd()*8,b=z+rnd()*8,i=Math.round((a+HALF)/S),j=Math.round((b+HALF)/S),k=j*W+i,h=H[k];
  if(RD[k]<11.5||h<WATER+2.2||h>215+rnd()*40)continue;const d=noise(a/95,b/95)+noise(a/30,b/30)*.4+(RD[k]<99?0:.12);if(d<.02+rnd()*.35)continue;if(normalAt(a,b,v).y<.74)continue;
  const s=.7+rnd()*.95,t={tree:1,x:a,z:b,y:gridH(a,b),s,r:.26*s,sh:SH[k],a:rnd()*6.28};(cells[Math.floor(a/CH)+','+Math.floor(b/CH)]??=[]).push(t);hash.add(t)}
 const list=[],o=new T.Object3D,c=new T.Color;for(const key in cells){const [i,j]=key.split(',').map(Number),ts=cells[key],ms=[[geo,near],[fg,far]].map(([g,m],q)=>{const im=new T.InstancedMesh(g,m,ts.length);ts.forEach((t,k)=>{(t.im??=[]).push(im);t.k=k;o.position.set(t.x,t.y,t.z);o.rotation.y=t.a;o.scale.set(t.s*(.9+t.a*.03),t.s,t.s*(.9+t.a*.03));o.updateMatrix();im.setMatrixAt(k,o.matrix);const l=(q?1.35:1.45)*(.75+.4*((t.a*7)%1))*lerp(q?.3:.4,1,t.sh);c.setRGB(l*(.9+.25*((t.a*3)%1)),l,l*.9);im.setColorAt(k,c)});im.computeBoundingSphere();im.castShadow=q==0;im.receiveShadow=q==0;im.matrixAutoUpdate=false;scene.add(im);return im});list.push({x:(i+.5)*CH,z:(j+.5)*CH,ms})}
 const Z=new T.Matrix4().makeScale(0,0,0);
 return{fell(t){for(const m of t.im){m.setMatrixAt(t.k,Z);m.instanceMatrix.needsUpdate=true}const m=new T.Mesh(geo,near);m.castShadow=true;m.scale.set(t.s*(.9+t.a*.03),t.s,t.s*(.9+t.a*.03));m.position.set(t.x,t.y+.35,t.z);scene.add(m);const st=new T.Mesh(new T.CylinderGeometry(t.r*.62,t.r*.8,.9,9),new T.MeshStandardMaterial({color:0x6b4a2c,roughness:1}));st.position.set(t.x,t.y,t.z);scene.add(st);return m},lod(cm,nd){for(const l of list){const dx=Math.max(0,Math.abs(cm.x-l.x)-64),dz=Math.max(0,Math.abs(cm.z-l.z)-64),n=Math.hypot(dx,dz)<nd;l.ms[0].visible=n;l.ms[1].visible=!n}}}}
export function buildRocks(scene,hash,det,tx){const g=new T.IcosahedronGeometry(1,matchMedia('(pointer:coarse)').matches?2:3),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.82+.35*noise(x*1.4+5,y*1.4+z*1.7)+.14*noise(x*4+z*3,y*4+9)-.12*Math.abs(noise(x*2.6+z*2,y*3+3));p.setXYZ(i,x*k,y*k*.78,z*k)}g.computeVertexNormals();
 const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.88});m.onBeforeCompile=s=>{s.uniforms.det={value:tx.rock};s.vertexShader='varying vec3 rp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrp=position;');s.fragmentShader='uniform sampler2D det;varying vec3 rp;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nvec3 bw=pow(abs(normalize(rp)),vec3(4.));bw/=bw.x+bw.y+bw.z;vec3 q=texture2D(det,rp.zy*.45).rgb*bw.x+texture2D(det,rp.xz*.45).rgb*bw.y+texture2D(det,rp.xy*.45).rgb*bw.z;diffuseColor.rgb=q*1.1*(.45+.55*smoothstep(-.5,.3,rp.y));')};
 const L=[];for(let i=0;i<5000&&L.length<650;i++){const x=(rnd()-.5)*1500,z=(rnd()-.5)*1500,h=gridH(x,z),k=Math.round((z+HALF)/S)*W+Math.round((x+HALF)/S);if(RD[k]<9||h<WATER-1||(h>14&&rnd()<.55))continue;const s=.35+Math.pow(rnd(),4)*3;L.push([x,h,z,s])}
 const im=new T.InstancedMesh(g,m,L.length),o=new T.Object3D;L.forEach(([x,h,z,s],i)=>{o.position.set(x,h+s*.1,z);o.rotation.set(0,rnd()*6,0);o.scale.set(s*(.9+rnd()*.3),s,s*(.9+rnd()*.3));o.updateMatrix();im.setMatrixAt(i,o.matrix);if(s>.6)hash.add({x,z,y:h-1,r:s*.82,s:s*.09})});im.castShadow=im.receiveShadow=true;scene.add(im)}
export function buildGrass(scene,count){
 const d=new Uint16Array(W*W*4),f=T.DataUtils.toHalfFloat;for(let i=0;i<W*W;i++){const x=i%W,y=i/W|0,sl=Math.hypot(H[y*W+Math.min(N,x+1)]-H[i],H[Math.min(N,y+1)*W+x]-H[i])/S;d[i*4]=f(H[i]);d[i*4+1]=f(RD[i]);d[i*4+2]=f(sl);d[i*4+3]=f(SH[i])}
 const ht=new T.DataTexture(d,W,W,T.RGBAFormat,T.HalfFloatType);ht.magFilter=ht.minFilter=T.LinearFilter;ht.needsUpdate=true;
 const tex=canvas(128,128,x=>{x.fillStyle='rgba(90,105,45,.004)';x.fillRect(0,0,128,128);for(let i=0;i<46;i++){const a=20+rnd()*88,h=45+rnd()*78,b=(rnd()-.5)*60,g=78+rnd()*70,w=1.5+rnd()*1.8,dr=rnd()<.25?1.12:.84;x.fillStyle=`rgb(${g*dr|0},${g|0},${g*.5|0})`;x.beginPath();x.moveTo(a-w,128);x.quadraticCurveTo(a,128-h*.6,a+b,128-h);x.quadraticCurveTo(a+w,128-h*.5,a+w,128);x.fill()}});
 const q=[],uv=[],ix=[];for(let k=0;k<2;k++){const c=k?0:.3,s=k?.3:0,b=k*4;q.push(-c,0,-s,c,0,s,c,.46,s,-c,.46,-s);uv.push(0,0,1,0,1,1,0,1);ix.push(b,b+1,b+2,b,b+2,b+3)}
 const g=new T.InstancedBufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(q,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('normal',new T.Float32BufferAttribute(Array(8).fill([0,1,0]).flat(),3));g.setIndex(ix);const o=new Float32Array(count*4);for(let i=0;i<o.length;i++)o[i]=rnd();g.setAttribute('ofs',new T.InstancedBufferAttribute(o,4));g.instanceCount=count;
 const m=new T.MeshStandardMaterial({map:tex,alphaTest:.35,side:2,roughness:1,envMapIntensity:.8}),u={cp:{value:new T.Vector3},tm:{value:0},ht:{value:ht}},R=count>16000?44:32;
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader='attribute vec4 ofs;uniform vec3 cp;uniform float tm;uniform sampler2D ht;varying float gs;\n'+s.vertexShader.replace('#include <begin_vertex>',`
  float R=${R}.;vec2 w=ofs.xy*R*2.;w=cp.xz+mod(w-cp.xz+R,R*2.)-R;vec4 h=texture2D(ht,(w+${HALF}.)/${S}./${W}.+.5/${W}.);
  float k=(1.-smoothstep(R*.6,R,distance(w,cp.xz)))*smoothstep(6.5,9.,h.y)*step(9.3,h.x)*(1.-smoothstep(.45,.65,h.z))*(1.-smoothstep(110.,170.,h.x))*(.5+ofs.z*.8);
  float a=ofs.w*6.28;vec3 transformed=vec3(position.x*cos(a)-position.z*sin(a),position.y,position.x*sin(a)+position.z*cos(a))*k;
  transformed.x+=sin(tm*1.8+w.x*.35+w.y*.2)*position.y*position.y*.18*k;transformed+=vec3(w.x,h.x-.04-(k<.05?5.:0.),w.y);gs=mix(.45,1.,h.w)*(.5+uv.y*.6)*(.7+.5*ofs.z);`);
  s.fragmentShader='varying float gs;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=gs*1.25;').replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <aomap_fragment>','reflectedLight.directSpecular*=0.;reflectedLight.indirectSpecular*=0.;')};
 const M=new T.Mesh(g,m);M.frustumCulled=false;M.receiveShadow=true;scene.add(M);return (p,t)=>{u.cp.value.copy(p);u.tm.value=t}}
