// Ce se vede pe sub mașină și sub tabla ruptă: podea cu nervuri și șuruburi, lonjeroane, suspensii, motor, cutie, evacuare, radiatoare
import * as T from 'three';
export function sasiu(){const P=[],N=[],C=[],M=[],X=[];const V=(x,y,z)=>new T.Vector3(x,y,z);
 const add=(g,m,[r,gr,b],ro,me)=>{g=g.index?g:g;const p=g.attributes.position,n=g.attributes.normal,q=new T.Matrix3().getNormalMatrix(m),o=P.length/3,v=V();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m);P.push(v.x,v.y,v.z);v.fromBufferAttribute(n,i).applyMatrix3(q).normalize();N.push(v.x*127,v.y*127,v.z*127,0);C.push(Math.sqrt(r)*255,Math.sqrt(gr)*255,Math.sqrt(b)*255,0);M.push(ro*255,me*255,0,0)}const I=g.index?g.index.array:Array.from({length:p.count},(_,i)=>i);for(const i of I)X.push(o+i)};
 const mt=(x,y,z,rx=0,ry=0,rz=0)=>new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)).setPosition(x,y,z);
 const AL=[.50,.51,.53],OT=[.20,.205,.215],NE=[.030,.031,.034],CA=[.085,.089,.097],AU=[.62,.42,.13],TI=[.36,.33,.31],RO=[.42,.03,.02],AB=[.05,.10,.22];
 const box=(x,y,z,w,h,d,c,ro=.5,me=.7,rx=0,ry=0,rz=0)=>add(new T.BoxGeometry(w,h,d),mt(x,y,z,rx,ry,rz),c,ro,me);
 const bar=(a,b,r,c,ro=.4,me=.85,s=10,r2=r)=>{a=V(...a);b=V(...b);const d=b.clone().sub(a),q=new T.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize());add(new T.CylinderGeometry(r2,r,d.length(),s),new T.Matrix4().compose(a.add(b).multiplyScalar(.5),q,V(1,1,1)),c,ro,me)};
 const tub=(pts,r,c,ro=.3,me=.95,seg=36)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),seg,r,10),new T.Matrix4,c,ro,me);
 const two=f=>{f(1);f(-1)};
 // podeaua: panouri de carbon cu margini, nervuri, canale de aer și șuruburi
 for(const [z,d] of [[.72,.62],[.09,.60],[-.40,.34]]){box(0,.098,z,1.42,.012,d,CA,.55,.2);two(s=>{box(s*.36,.088,z,.030,.016,d-.08,CA,.5,.2);box(s*.60,.088,z,.022,.016,d-.08,CA,.5,.2)});for(const q of [-1,1])for(let i=-3;i<=3;i++)add(new T.CylinderGeometry(.011,.011,.008,6),mt(i*.215,.089,z+q*(d/2-.028)),AL,.35,1)}
 box(0,.086,.12,.20,.022,1.75,NE,.6,.3);for(let i=0;i<9;i++)box(0,.076,-.62+i*.18,.15,.008,.018,OT,.5,.6);
 two(s=>{// praguri și lonjeroane până în față și în spate, cu zone de strivire
  box(s*.78,.115,.16,.11,.055,1.75,AL,.42,.9);box(s*.40,.235,1.62,.075,.10,.92,AL,.4,.9);box(s*.40,.25,2.17,.10,.13,.20,OT,.45,.85);for(let i=0;i<4;i++)box(s*.40,.25,2.095+i*.05,.112,.142,.012,AL,.4,.9);
  box(s*.42,.26,-1.20,.07,.10,1.05,AL,.4,.9);box(s*.42,.26,-1.68,.095,.12,.14,OT,.45,.85);
  // suspensia față: brațe duble, arc cu amortizor, bieletă, planetară la spate
  for(const [z,y] of [[1.486,0],[-1.314,0]]){for(const q of [-.17,.17]){bar([s*.42,.20,z+q],[s*.82,.215,z],.017,AL);bar([s*.44,.47,z+q*.9],[s*.80,.50,z],.014,AL)}box(s*.835,.36,z,.05,.32,.09,OT,.4,.9);add(new T.CylinderGeometry(.075,.075,.055,18),mt(s*.86,.384,z,0,0,Math.PI/2),AL,.35,.95);
   const a=[s*.74,.25,z+.02],b=[s*.50,.70,z-.03];bar(a,b,.022,AL);bar([s*.70,.325,z+.013],[s*.56,.585,z-.017],.036,OT,.35,.9);
   {const h=[],A=V(s*.715,.30,z+.016),B=V(s*.525,.655,z-.024),D=B.clone().sub(A),u=V(0,0,1).cross(D).normalize(),w=D.clone().normalize().cross(u);for(let i=0;i<=56;i++){const t=i/56,g=t*6.5*6.283;h.push(A.clone().addScaledVector(D,t).addScaledVector(u,Math.cos(g)*.058).addScaledVector(w,Math.sin(g)*.058).toArray())}tub(h,.0085,RO,.45,.3,110)}}
  bar([s*.30,.24,1.33],[s*.80,.25,1.36],.012,AL);bar([s*.16,.33,-1.314],[s*.80,.375,-1.314],.026,OT,.35,.95,12);for(let i=0;i<4;i++){add(new T.TorusGeometry(.040-.003*i,.010,6,14),mt(s*(.24+i*.022),.335,-1.314,0,Math.PI/2,0),NE,.8,0);add(new T.TorusGeometry(.040-.003*i,.010,6,14),mt(s*(.72-i*.022),.368,-1.314,0,Math.PI/2,0),NE,.8,0)}
  tub([[s*.60,.12,1.18],[s*.62,.11,.6],[s*.64,.105,-.2],[s*.60,.15,-.72]],.009,AL,.3,1);
  // galeria de evacuare: câte patru țevi pe parte, adunate în colector
  for(let i=0;i<4;i++)tub([[s*.20,.47,-.62-i*.13],[s*.34,.42,-.62-i*.13],[s*.37,.27,-.78-i*.07],[s*.30,.215,-1.12]],.021,TI,.32,.95,18);
  tub([[s*.30,.215,-1.10],[s*.27,.20,-1.30],[s*.22,.22,-1.48]],.040,TI,.3,.95);tub([[s*.20,.24,-1.60],[s*.27,.28,-1.72],[s*.30,.30,-1.86]],.045,TI,.25,.98);
  // radiatoare laterale și faruri: carcase
  box(s*.72,.40,2.10,.26,.24,.05,NE,.7,.4,0,s*.35);for(let i=0;i<9;i++)box(s*.72,.30+i*.025,2.128,.24,.006,.01,AL,.4,.9,0,s*.35)});
 // bara de impact, radiator cu ventilatoare, cremalieră, bară stabilizatoare, scut
 box(0,.30,2.26,1.12,.11,.055,AL,.4,.9);box(0,.36,2.05,.86,.30,.055,NE,.75,.35);for(let i=0;i<14;i++)box(0,.225+i*.021,2.080,.84,.006,.012,OT,.45,.9);two(s=>{add(new T.TorusGeometry(.125,.012,6,24),mt(s*.21,.36,2.015),NE,.7,.1);for(let i=0;i<6;i++){const a=i*1.047;box(s*.21+Math.cos(a)*.06,.36+Math.sin(a)*.06,2.012,.105,.030,.006,NE,.6,.1,0,0,a)}});
 box(0,.245,1.33,.62,.05,.05,OT,.4,.9);tub([[-.74,.27,1.62],[-.45,.18,1.70],[.45,.18,1.70],[.74,.27,1.62]],.013,AB,.4,.5);box(0,.137,1.94,1.24,.010,.44,CA,.55,.2);for(let i=-2;i<=2;i++)box(i*.26,.127,1.94,.012,.014,.40,CA,.5,.2);box(0,.19,1.55,.72,.03,.10,AL,.4,.9);
 // rezervoare și conducte
 box(0,.20,1.16,.50,.15,.13,NE,.5,.1);tub([[-.22,.28,1.2],[-.30,.45,1.5],[-.18,.52,1.9]],.018,NE,.6,0);tub([[.22,.28,1.2],[.32,.42,1.55],[.2,.5,1.92]],.018,NE,.6,0);
 // motorul în spatele scaunelor: baie de ulei, bloc, chiulase, cutie de viteze cu nervuri
 box(0,.175,-.82,.34,.11,.56,OT,.45,.85);for(let i=0;i<6;i++)box(0,.118,-1.05+i*.09,.31,.014,.014,AL,.4,.9);add(new T.CylinderGeometry(.018,.018,.016,6),mt(.09,.112,-.86),AU,.3,1);box(0,.32,-.84,.30,.20,.58,AL,.5,.85);two(s=>{box(s*.17,.46,-.84,.17,.16,.56,OT,.45,.85,0,0,-s*.62);box(s*.225,.535,-.84,.13,.05,.54,RO,.5,.2,0,0,-s*.62)});add(new T.CylinderGeometry(.065,.065,.11,18),mt(-.22,.21,-.70,0,0,Math.PI/2),RO,.4,.3);
 box(0,.27,-1.30,.27,.23,.40,AL,.5,.85);for(let i=0;i<5;i++)box(0,.27,-1.45+i*.075,.30,.25,.010,AL,.45,.9);add(new T.CylinderGeometry(.115,.09,.08,20),mt(0,.28,-1.52,Math.PI/2),OT,.4,.9);for(let i=0;i<8;i++){const a=i*.785;add(new T.CylinderGeometry(.009,.009,.012,6),mt(Math.cos(a)*.095,.28+Math.sin(a)*.095,-1.565,Math.PI/2),AU,.3,1)}
 // toba, scutul termic auriu, difuzorul
 add(new T.CapsuleGeometry(.105,.42,6,18),mt(0,.24,-1.62,0,0,Math.PI/2),TI,.28,.95);box(0,.355,-1.60,.78,.008,.30,AU,.3,1);box(0,.115,-1.72,1.00,.010,.24,CA,.5,.2,-.30);for(let i=-3;i<=3;i++)box(i*.155,.125,-1.76,.010,.075,.30,CA,.5,.2,-.12);box(0,.30,-1.84,1.15,.10,.05,AL,.4,.9);
 // pereți despărțitori și pasaje de roată, ca să nu se vadă prin mașină
 box(0,.60,1.55,1.16,.012,.98,NE,.85,.1);box(0,.40,1.09,1.60,.52,.012,NE,.8,.2);box(0,.62,-1.18,1.20,.012,1.20,NE,.85,.1);box(0,.40,-.585,1.50,.52,.012,NE,.8,.2);two(s=>{box(s*.66,.60,1.486,.40,.012,.62,NE,.9,0);box(s*.70,.62,-1.314,.42,.012,.70,NE,.9,0)});
 // bare diagonale
 bar([-.42,.14,-.62],[.42,.14,-1.12],.013,AL);bar([.42,.14,-.62],[-.42,.14,-1.12],.013,AL);bar([-.42,.15,1.18],[0,.15,1.62],.013,AL);bar([.42,.15,1.18],[0,.15,1.62],.013,AL);
 const g=new T.BufferGeometry,n=P.length/3;g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(N),4,true));g.setAttribute('cl',new T.BufferAttribute(new Uint8Array(C),4,true));g.setAttribute('mt',new T.BufferAttribute(new Uint8Array(M),4,true));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2));g.setAttribute('u0',new T.BufferAttribute(new Float32Array(n*2),2));g.setIndex(n>65535?X:new T.Uint16BufferAttribute(X,1));g.computeBoundingSphere();return g}
