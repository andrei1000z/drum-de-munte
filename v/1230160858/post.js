// Lanț de imagine: desen la rezoluție internă reglabilă + ocluzie ambientală + acumulare între cadre (netezire și mărire) + bloom + ACES
import * as T from 'three';
import { SEARA } from './terrain.js';
const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  tri = new T.BufferGeometry();
tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
tri.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const hal = (i, b) => {
  let f = 1,
    r = 0;
  for (; i > 0; i = Math.floor(i / b)) {
    f /= b;
    r += f * (i % b);
  }
  return r;
};
export const FR = { value: 0 }; // numărul cadrului, pentru zgomotul care se schimbă în timp
export function makePost(ren, cam, sun, mob, low = 0, weak = false) {
  const cv = new T.OrthographicCamera(),
    ms = new T.Mesh(tri),
    sc = new T.Scene();
  ms.frustumCulled = false;
  sc.add(ms);
  // formate de 4 octeți pe pixel în loc de 8: pe plăcile integrate memoria e cea care ține jocul în loc
  const HD = ren.extensions.has('EXT_color_buffer_float')
      ? { internalFormat: 'R11F_G11F_B10F', format: 'RGB', type: T.HalfFloatType }
      : { type: T.HalfFloatType },
    H = { ...HD, depthBuffer: false },
    A2 = { internalFormat: 'RGB10_A2', type: 'UNSIGNED_INT_2_10_10_10_REV', depthBuffer: false };
  const mat = (f, u, o) =>
    new T.ShaderMaterial({
      vertexShader: vs,
      fragmentShader: 'varying vec2 u;\n' + f,
      uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])),
      depthTest: false,
      depthWrite: false,
      ...o,
    });
  const main = new T.WebGLRenderTarget(4, 4, { ...HD, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  main.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
  main.scissorTest = true;
  const R = [2, 3, 4].map(() => [new T.WebGLRenderTarget(4, 4, H), new T.WebGLRenderTarget(4, 4, H)]),
    ao = new T.WebGLRenderTarget(4, 4, { format: T.RedFormat, depthBuffer: false }),
    hist = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, A2));
  const down = mat(
    `uniform sampler2D t;uniform vec2 px;uniform float th;vec3 D(vec2 q){vec3 a=texture2D(t,q).rgb;if(th>0.){a*=a;a/=max(1.-max(a.r,max(a.g,a.b)),.004);}return a;}void main(){vec3 c=(D(u+px*vec2(-1,-1))+D(u+px*vec2(1,-1))+D(u+px*vec2(-1,1))+D(u+px))*.25;c=min(max(c,vec3(0.)),vec3(12.));if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th*2.2,l);}gl_FragColor=vec4(c,1.);}`,
    { t: null, px: new T.Vector2(), th: 0 },
  );
  const blur = mat(
    `uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,u).rgb*.227;c+=(texture2D(t,u+px*1.385).rgb+texture2D(t,u-px*1.385).rgb)*.316;c+=(texture2D(t,u+px*3.231).rgb+texture2D(t,u-px*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`,
    { t: null, px: new T.Vector2() },
  );
  // ocluzie la jumătate de rezoluție; modelul se rotește la fiecare cadru, iar acumularea îl netezește
  const aoM = mat(
    `uniform highp sampler2D d;uniform mat4 ip;uniform vec2 wh;uniform float pj,fr;float ig(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  vec3 P(vec2 q){ivec2 t=ivec2(clamp(q*wh,vec2(0.),wh-1.));vec4 v=ip*vec4((vec2(t)+.5)/wh*2.-1.,texelFetch(d,t,0).r*2.-1.,1.);return v.xyz/v.w;}
  void main(){vec2 px=1./wh,U=(floor(gl_FragCoord.xy)*2.+.5)*px;vec3 p=P(U);if(p.z<${weak ? '-38.' : '-70.'}){gl_FragColor=vec4(1.);return;}vec3 a=P(U+vec2(px.x,0.))-p,b=p-P(U-vec2(px.x,0.)),c=P(U+vec2(0.,px.y))-p,e=p-P(U-vec2(0.,px.y));vec3 n=normalize(cross((dot(b,b)<1e-12||abs(a.z)<abs(b.z)&&dot(a,a)>1e-12)?a:b,(dot(e,e)<1e-12||abs(c.z)<abs(e.z)&&dot(c,c)>1e-12)?c:e));
  float r=.6,s=0.,h=ig(gl_FragCoord.xy+fr*5.588)*6.283,k=min(${weak ? '.055' : '.12'},r*pj/-p.z),j=fract(fr*.618);for(int i=0;i<${weak ? 4 : 6};i++){float f=(float(i)+.3+.7*j)/${weak ? 4 : 6}.,t=h+float(i)*2.4;vec3 v=P(U+vec2(cos(t)*px.x/px.y,sin(t))*k*f)-p;float l=dot(v,v);s+=max(0.,dot(v,n)-.02-.0014*-p.z)/(l+.02)*max(0.,1.-l/(r*r*2.));}
  gl_FragColor=vec4(vec3(clamp(1.-min(s*${weak ? '2.5' : '1.66'},9.)*.15*smoothstep(${weak ? '-36.,-18.' : '-60.,-25.'},p.z),0.,1.)),1.);}`,
    { d: main.depthTexture, ip: new T.Matrix4(), wh: new T.Vector2(), pj: 1, fr: 0 },
  );
  const aoMul = mat(
    `uniform sampler2D a;uniform vec2 k,p;void main(){vec2 q=u*k;float s=(texture2D(a,q+p*vec2(-.5,-.5)).r+texture2D(a,q+p*vec2(.5,-.5)).r+texture2D(a,q+p*vec2(-.5,.5)).r+texture2D(a,q+p*vec2(.5,.5)).r)*.25;gl_FragColor=vec4(vec3(s),1.);}`,
    { a: ao.texture, k: new T.Vector2(), p: new T.Vector2() },
    {
      blending: T.CustomBlending,
      blendSrc: T.ZeroFactor,
      blendDst: T.SrcColorFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
      transparent: true,
    },
  );
  // acumulare: mostrele cadrului curent sunt așezate la locul lor exact, trecutul e adus după mișcarea camerei (sau a mașinii) și limitat la culorile vecine
  const taa = mat(
    `uniform sampler2D t,h;uniform highp sampler2D d;uniform vec2 wh,j,o;uniform mat4 M0,M1,L,OL[3],OM[3];uniform int nO;uniform vec2 nf;uniform vec3 b0,b1,d0,d1;uniform float ok,dl,fr;
  vec3 yc(vec3 c){c=c/(1.+max(c.r,max(c.g,c.b)));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
  // istoricul ține culoarea deja comprimată (radical, 10 biți) cu un zgomot mic, ca să nu apară trepte
  vec3 yh(vec3 c){c*=c;return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
  vec3 iy(vec3 c){float a=c.x-c.z;return sqrt(clamp(vec3(a+c.y,c.x+c.z,a-c.y),vec3(0.),vec3(.996)))+(fract(52.9829189*fract(dot(gl_FragCoord.xy+fr*5.588,vec2(.06711056,.00583715))))-.5)/1023.;}
  vec3 cub(vec2 p){vec2 s=p*o,c=floor(s-.5)+.5,f=s-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,q=(c+w2/w)/o,a=(c-1.)/o,b=(c+2.)/o;
   vec4 r=vec4(texture2D(h,vec2(q.x,a.y)).rgb,1.)*(w.x*w0.y)+vec4(texture2D(h,vec2(a.x,q.y)).rgb,1.)*(w0.x*w.y)+vec4(texture2D(h,q).rgb,1.)*(w.x*w.y)+vec4(texture2D(h,vec2(b.x,q.y)).rgb,1.)*(w3.x*w.y)+vec4(texture2D(h,vec2(q.x,b.y)).rgb,1.)*(w.x*w3.y);return max(r.rgb/r.a,vec3(0.));}
  void main(){vec2 q=u*wh+j;ivec2 c=ivec2(floor(q)),mx=ivec2(wh)-1;vec3 s=vec3(0.),m1=vec3(0.),m2=vec3(0.),lo=vec3(9.),hi=vec3(-9.);float ws=0.,best=0.,zd=1.;ivec2 zc=c;
   ${weak || mob ? 'for(int n=0;n<5;n++){ivec2 of=n==0?ivec2(0):n==1?ivec2(1,0):n==2?ivec2(-1,0):n==3?ivec2(0,1):ivec2(0,-1),k=clamp(c+of,ivec2(0),mx);' : 'for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ivec2 k=clamp(c+ivec2(x,y),ivec2(0),mx);'}vec3 a=yc(min(max(texelFetch(t,k,0).rgb,vec3(0.)),vec3(60.)));vec2 e=vec2(k)+.5-q;float w=exp(-2.4*dot(e,e));s+=a*w;ws+=w;best=max(best,w);m1+=a;m2+=a*a;lo=min(lo,a);hi=max(hi,a);${weak || mob ? 'float z=texelFetch(d,k,0).r;if(z<zd){zd=z;zc=k;}}' : 'if(x*y!=0||(x==0&&y==0)){float z=texelFetch(d,k,0).r;if(z<zd){zd=z;zc=k;}}}'}
   s/=ws;m1/=${weak || mob ? 5 : 9}.;m2/=${weak || mob ? 5 : 9}.;vec2 zu=(vec2(zc)+.5-j)/wh;vec4 nd=vec4(zu*2.-1.,zd*2.-1.,1.),lq=L*nd;
   // ce se află în cutia mașinii (sau a omului) se mișcă odată cu ea; restul lumii stă pe loc
   vec3 lp=lq.xyz/lq.w;bool eu=all(greaterThan(lp,b0))&&all(lessThan(lp,b1)),bd=eu&&all(greaterThan(lp,d0))&&all(lessThan(lp,d1));vec4 v=(eu?M1:M0)*nd;float me=eu?0.:min(1.,55./(nf.x*nf.y/max(nf.y-zd*(nf.y-nf.x),1e-6)));// ce e departe (munți, stele) nu se întinde de la viteză
   // la fel pentru cele mai apropiate trei mașini: imaginea lor se adună în locul în care erau, nu pe asfaltul din spate
   if(!eu)for(int i=0;i<3;i++){if(i>=nO)break;vec4 o4=OL[i]*nd;vec3 op=o4.xyz/o4.w;if(abs(op.x)<1.3&&op.y>-.47&&op.y<1.35&&abs(op.z)<2.8){v=OM[i]*nd;me*=.34;break;}}
   vec2 mv=(v.xy/v.w*.5+.5)-zu,pu=u+mv;
   if(ok<.5||v.w<=0.||pu.x<0.||pu.y<0.||pu.x>1.||pu.y>1.){gl_FragColor=vec4(iy(s),me);return;}
   vec3 sd=sqrt(max(m2-m1*m1,vec3(0.)))*${weak || mob ? '1.7' : '1.35'}+.004,a=yh(${weak || mob ? 'texture2D(h,pu).rgb' : 'cub(pu)'}),l=max(lo,m1-sd),g=min(hi,m1+sd),ce=(l+g)*.5,ex=max((g-l)*.5,vec3(.002)),r=a-ce,n=abs(r/ex);float mm=max(n.x,max(n.y,n.z));if(mm>1.)a=ce+r/mm;
   float al=clamp(mix(.035,.13,best)*dl+min(.10,length(mv*o)*.0035),.02,.9);if(bd)al=max(al,.62);gl_FragColor=vec4(iy(mix(a,s,al)),me);}`,
    {
      t: main.texture,
      h: null,
      d: main.depthTexture,
      wh: new T.Vector2(),
      j: new T.Vector2(),
      o: new T.Vector2(),
      M0: new T.Matrix4(),
      M1: new T.Matrix4(),
      L: new T.Matrix4(),
      OL: [0, 1, 2].map(() => new T.Matrix4()),
      OM: [0, 1, 2].map(() => new T.Matrix4()),
      nO: 0,
      nf: new T.Vector2(0.1, 1000),
      b0: new T.Vector3(),
      b1: new T.Vector3(),
      d0: new T.Vector3(9, 9, 9),
      d1: new T.Vector3(9, 9, 9),
      ok: 0,
      dl: 1,
      fr: 0,
    },
  );
  const fin = mat(
    `uniform sampler2D t,b0,b1,b2;uniform vec2 px;uniform float sp,tm,hit,sh;uniform vec3 sn;
  vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
  vec3 H(vec2 q){vec3 a=texture2D(t,q).rgb;return a*a;}
  void main(){vec2 q=u-vec2(.5,.52);float r=dot(q,q);vec4 t0=texture2D(t,u);vec3 a=t0.rgb*t0.rgb;
   // claritate: scoate estomparea lăsată de acumulare
   a=clamp(a+(a-(H(u+vec2(px.x,0.))+H(u-vec2(px.x,0.))+H(u+vec2(0.,px.y))+H(u-vec2(0.,px.y)))*.25)*sh,vec3(0.),vec3(.985));
   if(sp>.01){float m=sp*smoothstep(.03,.32,r)*t0.a;if(m>.003){float wt=1.;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+tm*60.,vec2(.06711056,.00583715))));for(int i=1;i<6;i++){vec4 s=texture2D(t,u-q*m*(float(i)+j)/6.);a+=s.rgb*s.rgb*s.a;wt+=s.a;}a/=wt;}}
   vec3 c=a/(1.-max(a.r,max(a.g,a.b)));
   c+=texture2D(b0,u).rgb*.10+texture2D(b1,u).rgb*.10+texture2D(b2,u).rgb*.12;
   if(sn.z>0.){vec2 d=u-sn.xy;c+=vec3(1.,.74,.45)*exp(-dot(d,d)*5.)*.07*sn.z;}
   c=aces(c*${SEARA ? '2.7' : '1.85'});float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,.96);c=mix(c*vec3(.94,.99,1.07),c*vec3(1.05,1.,.93),smoothstep(.08,.7,l));c*=1.-r*.75;c+=(fract(sin(dot(gl_FragCoord.xy+tm,vec2(12.98,78.23)))*43758.5)-.5)*.032*l;c=mix(c,vec3(dot(c,vec3(.33))),hit*.5);
   c=max(c,0.);gl_FragColor=vec4(mix(c*12.92,1.055*pow(c,vec3(.41667))-.055,step(.0031308,c)),1.);}`,
    {
      t: null,
      b0: R[0][0].texture,
      b1: R[1][0].texture,
      b2: R[2][0].texture,
      px: new T.Vector2(),
      sp: 0,
      tm: 0,
      sn: new T.Vector3(),
      hit: 0,
      sh: 0.32,
    },
  );
  const go = (m, t) => {
      ms.material = m;
      ren.setRenderTarget(t);
      ren.render(sc, cv);
    },
    sv = new T.Vector3(),
    z = new T.Vector2(),
    VP = new T.Matrix4(),
    iVP = new T.Matrix4(),
    pVP = new T.Matrix4(),
    Mn = new T.Matrix4(),
    Mp = new T.Matrix4(),
    cp = new T.Vector3(),
    x4 = new T.Matrix4();
  let W = 0,
    Hh = 0,
    HW = 0,
    HH = 0,
    fr = 0,
    hi = 0,
    ok = 0,
    foc = null;
  return {
    ao: true,
    rs: 1,
    hs: 1,
    main,
    mats: { taa, fin, down, blur, aoM, aoMul },
    samples() {}, // tăietură de cameră: trecutul nu mai folosește
    cut() {
      ok = 0;
    },
    render(scene, sp, tm, hit, focus, dt = 0.016) {
      ren.getDrawingBufferSize(z);
      if (z.x != W || z.y != Hh) {
        W = z.x;
        Hh = z.y;
        main.setSize(W, Hh);
        R.forEach((r, i) => r.forEach((t) => t.setSize(Math.max(2, W >> (i + 2)), Math.max(2, Hh >> (i + 2)))));
        ao.setSize((W + 1) >> 1, (Hh + 1) >> 1);
        HW = 0;
      }
      {
        const a = Math.round(W * this.hs),
          b = Math.round(Hh * this.hs);
        if (a != HW || b != HH) {
          HW = a;
          HH = b;
          for (const h of hist) h.setSize(a, b);
          ok = 0;
        }
      }
      const w = Math.max(16, Math.round(W * Math.min(1, this.rs))),
        h = Math.max(16, Math.round(Hh * Math.min(1, this.rs))),
        n = this.rs < 0.75 ? 24 : 12,
        k = (fr % n) + 1,
        jx = hal(k, 2) - 0.5,
        jy = hal(k, 3) - 0.5,
        e = cam.projectionMatrix.elements;
      FR.value = fr % 64;
      cam.updateMatrixWorld();
      VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      iVP.copy(VP).invert();
      focus?.updateWorldMatrix(true, false);
      const F = focus ? focus.matrixWorld : Mn.identity();
      if (focus !== foc) {
        foc = focus;
        Mp.copy(F);
      }
      if (cp.distanceToSquared(cam.position) > 64) ok = 0;
      cp.copy(cam.position);
      taa.uniforms.M0.value.multiplyMatrices(pVP, iVP);
      x4.copy(F).invert();
      taa.uniforms.M1.value.copy(pVP).multiply(Mp).multiply(x4).multiply(iVP);
      taa.uniforms.L.value.copy(x4).multiply(iVP);
      {
        const B = focus?.userData.cutie,
          u = taa.uniforms;
        if (B) {
          u.b0.value.copy(B[0]);
          u.b1.value.copy(B[1]);
        } else {
          u.b0.value.set(9, 9, 9);
          u.b1.value.copy(u.b0.value);
        }
        const D = focus?.userData.bord;
        if (D) {
          u.d0.value.copy(D[0]);
          u.d1.value.copy(D[1]);
        } else {
          u.d0.value.set(9, 9, 9);
          u.d1.value.copy(u.d0.value);
        }
        u.fr.value = fr % 64;
      }
      {
        const u = taa.uniforms;
        let n = 0;
        for (const q of this.alte || []) {
          const F = q.matrixWorld,
            P = q.userData.pm;
          if (P && q.userData.pf === fr - 1 && n < 3) {
            x4.copy(F).invert();
            u.OL.value[n].multiplyMatrices(x4, iVP);
            u.OM.value[n].copy(pVP).multiply(P).multiply(x4).multiply(iVP);
            n++;
          }
          (q.userData.pm ??= new T.Matrix4()).copy(F);
          q.userData.pf = fr;
        }
        u.nO.value = n;
        u.nf.value.set(cam.near, cam.far);
      }
      const e8 = e[8],
        e9 = e[9];
      e[8] -= (2 * jx) / w;
      e[9] -= (2 * jy) / h;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      main.viewport.set(0, 0, w, h);
      main.scissor.set(0, 0, w, h);
      ren.setRenderTarget(main);
      ren.render(scene, cam);
      if (this.ao) {
        const a = aoM.uniforms;
        a.ip.value.copy(cam.projectionMatrixInverse);
        a.wh.value.set(w, h);
        a.pj.value = e[5] * 0.5;
        a.fr.value = fr % 64;
        const aw = (w + 1) >> 1,
          ah = (h + 1) >> 1;
        ao.viewport.set(0, 0, aw, ah);
        go(aoM, ao);
        aoMul.uniforms.k.value.set(aw / ao.width, ah / ao.height);
        aoMul.uniforms.p.value.set(1 / ao.width, 1 / ao.height);
        const ac = ren.autoClear;
        ren.autoClear = false;
        go(aoMul, main);
        ren.autoClear = ac;
      }
      // fumul vine după ocluzie, altfel contururile întunecate s-ar vedea prin el
      if (this.fum?.children.some((c) => c.visible)) {
        const ac = ren.autoClear;
        ren.autoClear = false;
        ren.setRenderTarget(main);
        ren.render(this.fum, cam);
        ren.autoClear = ac;
      }
      e[8] = e8;
      e[9] = e9;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      const u = taa.uniforms,
        A = hist[hi],
        B = hist[(hi ^= 1)];
      u.h.value = A.texture;
      u.wh.value.set(w, h);
      u.j.value.set(jx, jy);
      u.o.value.set(HW, HH);
      u.ok.value = ok;
      u.dl.value = Math.min(1.6, Math.max(0.55, dt * 75));
      go(taa, B);
      ok = 1;
      pVP.copy(VP);
      Mp.copy(F);
      fr++;
      let src = B.texture,
        sw = HW,
        sh = HH;
      R.forEach((r, i) => {
        down.uniforms.t.value = src;
        down.uniforms.px.value.set((i ? 0.5 : 1) / sw, (i ? 0.5 : 1) / sh);
        down.uniforms.th.value = i == 0 ? 1.15 : 0;
        go(down, r[0]);
        sw = r[0].width;
        sh = r[0].height;
        {
          blur.uniforms.t.value = r[0].texture;
          blur.uniforms.px.value.set(1 / sw, 0);
          go(blur, r[1]);
          blur.uniforms.t.value = r[1].texture;
          blur.uniforms.px.value.set(0, 1 / sh);
          go(blur, r[0]);
        }
        src = r[0].texture;
      });
      sv.copy(sun).multiplyScalar(1000).add(cam.position).project(cam);
      const v = sv.z < 1 ? Math.max(0, 1 - Math.max(Math.abs(sv.x), Math.abs(sv.y)) * 0.5) : 0;
      const f = fin.uniforms;
      f.t.value = B.texture;
      f.sn.value.set(sv.x * 0.5 + 0.5, sv.y * 0.5 + 0.5, v);
      f.px.value.set(1 / HW, 1 / HH);
      f.sp.value = sp;
      f.tm.value = tm % 10;
      f.hit.value = hit;
      f.sh.value = weak || mob ? 0.62 : this.hs < 1 ? 0.5 : this.rs < 0.8 ? 0.42 : 0.28;
      go(fin, null);
      // ploaia se desenează peste imaginea finală, altfel acumularea ar șterge picăturile; adâncimea o ascunde după mașină
      if (this.ploaie?.visible) {
        const u = this.ploaie.material.uniforms,
          ac = ren.autoClear;
        u.d.value = main.depthTexture;
        u.k.value.set(w / W / W, h / Hh / Hh);
        u.nf.value.set(cam.near, cam.far);
        ren.autoClear = false;
        ren.render(this.ploaieS, cam);
        ren.autoClear = ac;
      }
    },
  };
}
