// Umbre pe două hărți: una pentru lucrurile fixe, refăcută doar când te deplasezi, și una mică pentru mașini, oameni și animale, la fiecare cadru.
// Tot aici: lumina ambientală a cerului ca funcție simplă (armonice sferice) și o variantă ieftină de iluminare pentru frunze și iarbă.
import * as T from 'three';
import { SEARA } from './terrain.js';
import { LightProbeGenerator } from 'three/addons/lights/LightProbeGenerator.js';
export const FIX = 1,
  MOB = 2; // straturi: 1 = aruncă umbră fixă, 2 = umbră mobilă
const C = T.ShaderChunk,
  rep = (k, a, b) => {
    if (!C[k].includes(a)) throw Error('three.js: missing ' + k);
    C[k] = C[k].replace(a, b);
  };
rep(
  'shadowmap_pars_fragment',
  'uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];',
  'uniform highp sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];',
);
{
  const k = 'shadowmap_pars_fragment',
    i = C[k].lastIndexOf('#endif');
  C[k] =
    C[k].slice(0, i) +
    `
#if NUM_DIR_LIGHT_SHADOWS > 1
 // 4 citiri, fiecare filtrată de placă din 4 texeli; spre margine umbra se stinge
 float sTap(highp sampler2DShadow m,vec4 c,vec2 sz,float bias){vec3 p=c.xyz/c.w;p.z+=bias;if(p.x<=0.||p.y<=0.||p.x>=1.||p.y>=1.||p.z>=1.)return 1.;vec2 t=.85/sz;float s=(texture(m,vec3(p.xy+t*vec2(-.4,-1.),p.z))+texture(m,vec3(p.xy+t*vec2(1.,-.4),p.z))+texture(m,vec3(p.xy+t*vec2(.4,1.),p.z))+texture(m,vec3(p.xy+t*vec2(-1.,.4),p.z)))*.25;vec2 e=min(p.xy,1.-p.xy);return mix(1.,s,smoothstep(0.,.08,min(e.x,e.y)));}
 float sunShadow(){float a=sTap(directionalShadowMap[1],vDirectionalShadowCoord[1],directionalLightShadows[1].shadowMapSize,directionalLightShadows[1].shadowBias);if(a<=.003)return a;return min(a,sTap(directionalShadowMap[0],vDirectionalShadowCoord[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias));}
#else
 float sunShadow(){return 1.;}
#endif
` +
    C[k].slice(i);
}
{
  const k = 'lights_fragment_begin',
    i = C[k].indexOf('#if ( NUM_DIR_LIGHTS > 0 )'),
    j = C[k].indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  C[k] =
    C[k].slice(0, i) +
    `#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
 DirectionalLight directionalLight=directionalLights[0];getDirectionalLightInfo(directionalLight,directLight);
 #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
 if(receiveShadow)directLight.color*=sunShadow();
 #endif
 RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
` +
    C[k].slice(j);
}
C.shadowmask_pars_fragment = 'float getShadowMask(){return receiveShadow?sunShadow():1.;}';
// lumina cerului pe o suprafață, din 9 coeficienți scriși direct în shader
export function skyLight(ren, skyScene) {
  const rt = new T.WebGLCubeRenderTarget(24, { type: T.HalfFloatType }),
    cc = new T.CubeCamera(0.1, 50, rt);
  cc.update(ren, skyScene);
  const c = LightProbeGenerator.fromCubeRenderTarget(ren, rt).sh.coefficients;
  rt.dispose();
  const v = (i) => `vec3(${c[i].x.toFixed(5)},${c[i].y.toFixed(5)},${c[i].z.toFixed(5)})`;
  C.common += `\nvec3 shE(vec3 n){return ${SEARA ? '2.5' : '1.'}*max(vec3(0.),${v(0)}*.886227+${v(1)}*1.023328*n.y+${v(2)}*1.023328*n.z+${v(3)}*1.023328*n.x+${v(4)}*.858086*n.x*n.y+${v(5)}*.858086*n.y*n.z+${v(6)}*(.743125*n.z*n.z-.247708)+${v(7)}*.858086*n.x*n.z+${v(8)}*.429043*(n.x*n.x-n.y*n.y));}\n`;
  rep(
    'lights_pars_begin',
    'light.color = spotLight.color * spotAttenuation;',
    'light.color = spotLight.color * spotAttenuation * (.05+.95*smoothstep(1.5,17.,lightDistance));',
  ); // farurile bat în față, nu sub bară
  rep(
    'envmap_physical_pars_fragment',
    'vec4 envMapColor = textureCubeUV( envMap, worldNormal, 1.0 );\n\t\t\treturn PI * envMapColor.rgb * envMapIntensity;',
    'return shE( worldNormal ) * envMapIntensity;',
  );
  // materialele foarte aspre nu mai citesc reflexia cerului
  rep(
    'envmap_physical_pars_fragment',
    'vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );',
    'if( roughness > .9 ) return shE( reflectVec ) * RECIPROCAL_PI * envMapIntensity; vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );',
  );
}
// iluminare ieftină (Lambert): soare cu umbră, lumină prin frunză, cer. ao și thru sunt expresii GLSL
export const cheap = (f, ao = '1.', thru = '0.') =>
  f
    .replace('#include <lights_lambert_fragment>', '')
    .replace(
      '#include <lights_fragment_begin>',
      `{vec3 L=directionalLights[0].direction,wn=inverseTransformDirection(normal,viewMatrix),E=normalize(vViewPosition);float A=${ao},sh=1.,nl=max(dot(normal,L),0.),th=(${thru})*(pow(clamp(dot(-E,L),0.,1.),3.)*.8+.22*clamp(.3-dot(normal,L),0.,1.));
 #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
 if(receiveShadow&&nl+th>.002)sh=sunShadow();
 #endif
 vec3 pl=vec3(0.);
 #if NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0
 {IncidentLight q;vec3 gp=-vViewPosition;
 #if NUM_POINT_LIGHTS > 0
 for(int i=0;i<NUM_POINT_LIGHTS;i++){getPointLightInfo(pointLights[i],gp,q);pl+=q.color*(max(dot(normal,q.direction),0.)*.8+.2);}
 #endif
 #if NUM_SPOT_LIGHTS > 0
 for(int i=0;i<NUM_SPOT_LIGHTS;i++){getSpotLightInfo(spotLights[i],gp,q);pl+=q.color*(max(dot(normal,q.direction),0.)*.7+.3);}
 #endif
 }
 #endif
 reflectedLight.directDiffuse=diffuseColor.rgb*RECIPROCAL_PI*(directionalLights[0].color*sh*(nl*mix(.55,1.,A)+vec3(1.15,1.25,.55)*th*A)+pl*mix(.4,1.,A));reflectedLight.indirectDiffuse=diffuseColor.rgb*RECIPROCAL_PI*shE(wn)*mix(.45,1.,A);}`,
    )
    .replace('#include <lights_fragment_maps>', '')
    .replace('#include <lights_fragment_end>', '')
    .replace('#include <aomap_fragment>', '');
export const ditherA =
  'float ign(vec2 p){return fract(52.9829189*fract(dot(p+5.588238*fr,vec2(.06711056,.00583715))));}\n';
export function makeSuns(ren, scene, dir, low, weak) {
  const mk = (sz, r, n, f, it) => {
    const l = new T.DirectionalLight(SEARA ? 0xa9c4ff : 0xffe2bc, it * (SEARA ? 0.115 : 1)),
      s = l.shadow,
      c = s.camera;
    l.castShadow = true;
    s.mapSize.set(sz, sz);
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.near = n;
    c.far = f;
    c.updateProjectionMatrix();
    const dt = new T.DepthTexture(sz, sz, T.UnsignedIntType);
    dt.compareFunction = T.LessEqualCompare;
    dt.magFilter = dt.minFilter = T.LinearFilter;
    const rt = new T.WebGLRenderTarget(sz, sz, {
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
      depthTexture: dt,
    });
    rt.colorTex = rt.texture;
    rt.dt = dt;
    s.map = rt;
    s.autoUpdate = false;
    s.needsUpdate = true;
    scene.add(l, l.target);
    l.r = r;
    return l;
  };
  const dyn = mk(low ? 768 : weak ? 1024 : 1280, 24, 10, 230, 4.7),
    fix = mk(low ? 1024 : 2048, low ? 46 : 62, 10, 330, 1e-5);
  dyn.shadow.bias = -0.0005;
  dyn.shadow.normalBias = 0.035;
  fix.shadow.bias = -0.0006;
  fix.shadow.normalBias = 0.05;
  const sm = ren.shadowMap,
    rr = sm.render;
  sm.enabled = true;
  sm.type = T.BasicShadowMap;
  sm.autoUpdate = true;
  sm.render = function (ls, s, cam) {
    const m = cam.layers.mask;
    for (const l of ls) {
      if (!l.shadow.needsUpdate) continue;
      const rt = l.shadow.map;
      rt.texture = rt.colorTex;
      cam.layers.mask = l === fix ? 1 << FIX : 1 << MOB;
      rr.call(this, [l], s, cam);
      rt.texture = rt.dt;
    }
    cam.layers.mask = m;
  };
  const right = new T.Vector3(0, 1, 0).cross(dir).normalize(),
    up = new T.Vector3().crossVectors(dir, right),
    v = new T.Vector3(),
    cen = new T.Vector3(1e9, 0, 0),
    put = (l, p) => {
      const t = (2 * l.r) / l.shadow.mapSize.x,
        a = Math.round(p.dot(right) / t) * t,
        b = Math.round(p.dot(up) / t) * t;
      v.copy(right).multiplyScalar(a).addScaledVector(up, b).addScaledVector(dir, p.dot(dir));
      l.target.position.copy(v);
      l.position.copy(v).addScaledVector(dir, l === fix ? 190 : 120);
      l.target.updateMatrixWorld();
      l.updateMatrixWorld();
      l.shadow.needsUpdate = true;
    };
  const q = new T.Vector3();
  return {
    dyn,
    fix,
    dirty() {
      cen.x = 1e9;
    }, // p = centrul interesului, f = direcția privirii
    update(p, f) {
      put(dyn, p);
      q.copy(p).addScaledVector(f, fix.r * 0.42);
      if (q.distanceToSquared(cen) > 30) {
        cen.copy(q);
        put(fix, q);
        return true;
      }
      return false;
    },
  };
}
// ce aruncă umbră și cum
export const mobil = (o) => {
  o.traverse((m) => {
    if (m.castShadow) m.layers.enable(MOB);
  });
  return o;
};
export const fixe = (scene) =>
  scene.traverse((m) => {
    if (m.castShadow && (m.isMesh || m.isInstancedMesh) && !(m.layers.mask & (1 << MOB))) m.layers.enable(FIX);
  });
// umbre moi, ieftine, sub ce e prea departe pentru harta mobilă: mașini, oameni, animale
export function makeBlobs(scene, n = 72) {
  const g = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    ka = new T.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(T.DynamicDrawUsage);
  g.setAttribute('ka', ka);
  const m = new T.InstancedMesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -10,
      vertexShader:
        'attribute float ka;varying vec2 v;varying float k;void main(){v=position.xz*2.;k=ka;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 v;varying float k;void main(){vec2 a=abs(v);float s=k*(1.-smoothstep(0.,1.,length(max(a-.42,0.))/.58));if(s<.01)discard;gl_FragColor=vec4(.004,.006,.010,s);}',
    }),
    n,
  );
  m.frustumCulled = false;
  m.matrixAutoUpdate = false;
  m.renderOrder = 1;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(m);
  const M = new T.Matrix4(),
    p = new T.Vector3(),
    s = new T.Vector3(),
    q = new T.Quaternion(),
    Y = new T.Vector3(0, 1, 0);
  let i = 0;
  return {
    begin() {
      i = 0;
    },
    add(x, y, z, o, w, l, k) {
      if (i >= n || k < 0.02) return;
      p.set(x, y, z);
      s.set(w, 1, l);
      m.setMatrixAt(i, M.compose(p, typeof o == 'number' ? q.setFromAxisAngle(Y, o) : o, s));
      ka.array[i++] = k;
    },
    end() {
      m.count = i;
      m.visible = i > 0;
      if (i) {
        m.instanceMatrix.needsUpdate = true;
        ka.needsUpdate = true;
      }
    },
  };
}
