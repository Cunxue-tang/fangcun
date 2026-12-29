import * as T from './vendor/three.module.js';

// All distances are in metres, +Y up, +Z toward the viewer in plan view.
export function group(parent, x=0, y=0, z=0) {
  const g = new T.Group(); g.position.set(x,y,z); parent.add(g); return g;
}
export function paint(color, extra={}) {
  return new T.MeshStandardMaterial({color, roughness:0.78, ...extra});
}
function shape(parent, geo, fill, x,y,z) {
  const material = fill?.isMaterial ? fill : paint(fill);
  const m = new T.Mesh(geo,material);
  m.position.set(x,y,z);
  m.castShadow = !material.transparent && !material.isMeshBasicMaterial;
  m.receiveShadow = !material.transparent;
  parent.add(m); return m;
}
export function block(parent,x,y,z,w,h,d,fill,r=0) {
  const n = r ? 4 : 1;
  const geo = new T.BoxGeometry(w,h,d,n,n,n);
  if(r) {
    // Roll the borders of the box onto a smaller inner cuboid.
    r = Math.min(w/2,h/2,d/2,r);
    const p = geo.attributes.position, normals = geo.attributes.normal;
    const hi = new T.Vector3(w/2-r,h/2-r,d/2-r), lo=hi.clone().negate();
    const v = new T.Vector3(), c=new T.Vector3();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i); c.copy(v).clamp(lo,hi); v.sub(c).normalize();
      normals.setXYZ(i,v.x,v.y,v.z); v.multiplyScalar(r).add(c); p.setXYZ(i,v.x,v.y,v.z);
    }
  }
  return shape(parent,geo,fill,x,y,z);
}
export function disc(p,x,y,z,r,h,fill) {
  return shape(p,new T.CylinderGeometry(r,r,h,36),fill,x,y,z);
}
function oval(p,x,y,z,w,h,d,fill) {
  const m=shape(p,new T.SphereGeometry(1,18,12),fill,x,y,z);
  m.scale.set(w,h,d); return m;
}
function canvas(size,draw) {
  const el=document.createElement('canvas'); el.width=el.height=size;
  draw(el.getContext('2d'),size);
  const t=new T.CanvasTexture(el); t.colorSpace=T.SRGBColorSpace; return t;
}
export function texture(kind) {
  // Seeded grain gives the floor a stable pattern without any image files.
  let s=750;
  const rand=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
  return canvas(512,(g,n)=>{
    const oak=kind==='oak';
    g.fillStyle=oak?'#9b7959':'#bcb6af';g.fillRect(0,0,n,n);
    const h=oak?32:128, w=oak?256:128;
    for(let y=0;y<n;y+=h) for(let x=oak?-(y/h%4)*64:0;x<n;x+=w){
      const k=Math.round(rand()*12);
      g.fillStyle=oak?`rgb(${200+k},${163+k},${126+k})`:`rgb(${213+k},${209+k},${202+k})`;
      g.fillRect(x+1,y+1,w-1,h-1);
      for(let j=0;j<(oak?110:600);j++){
        g.fillStyle=rand()<0.5?'rgba(75,44,21,.055)':'rgba(255,255,255,.10)';
        const l=oak?1+rand()*65:1;
        g.fillRect(x+rand()*(w-l),y+rand()*h,l,1);
      }
    }
  });
}
export function glow(p,x,y,z,w,d,color,opacity,additive=false) {
  const map=canvas(128,(g,n)=>{
    const gradient=g.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);
    for(const [offset,a] of [[0,1],[.24,.8],[.63,.32],[.87,.06],[1,0]])
      gradient.addColorStop(offset,`rgba(255,255,255,${a})`);
    g.fillStyle=gradient;g.fillRect(0,0,n,n);
  });
  const mat = new T.MeshBasicMaterial({color,map,transparent:true,opacity,depthWrite:false,
    blending:additive?T.AdditiveBlending:T.NormalBlending});
  const m=shape(p,new T.PlaneGeometry(w,d),mat,x,y,z);
  m.rotation.x=-Math.PI/2; m.renderOrder=additive?2:0; return m;
}
const oak=0xc59367, birch=0xe6c79c, ink=0x343e45, ivory=0xf5eddf, moss=0x537869;
function contact(p,x,z,w,d){return glow(p,x,.006,z,w,d,0x331f0c,.35);}
function plant(p,x,z,s=1){
  const q=group(p,x,0,z); q.scale.setScalar(s);
  contact(q,0,0,.83,.83);
  disc(q,0,.2,0,.19,.4,0xe6ddd2);
  disc(q,0,.405,0,.17,.015,0x594533);
  for(let i=0;i<9;i++){
    const branch=group(q,0,.4,0);branch.rotation.y=i*2.39;
    const stem=group(branch);stem.rotation.z=-.2-(i%3)*.26;
    const h=.36+(i%5)*.081;
    disc(stem,0,h/2,0,.009,h,0x536e45);
    oval(stem,.035,h,0,.105,.23,.043,[moss,0x8eaa6a,0x739256][i%3]).rotation.z=-.6;
  }
}
function lounge(p){
  // Furniture is a separate, optional miniature in the public reading pavilion.
  const shelf=group(p,2.4,0,.29);
  contact(p,2.4,.31,5,1.08);
  block(shelf,0,1.08,0,4.2,2.16,.41,0x927159,.014);
  for(let y of [.56,1.06,1.56,2.06]){
    block(shelf,0,y,.225,4.22,.043,.045,birch);
    if(y===2.06) continue;
    for(let i=0;i<6;i++) {
      if((i===2 || i===3) && y>1)continue;
      const x=-2.06+.7*i;
      for(let j=0;j<5;j++){
        const h=.23+((j*7+i*2+Math.floor(y*10))%5)*.039;
        block(shelf,x+.063+j*.079,y+.02+h/2,.27,.07,h,.12,
          [0xc1bba6,0xb67d54,0x6a807c,0xe3ceaa,0xe5dfcf,0x536471][(i+j+Math.round(y*2))%6]);
      }
      if(i%2===0) oval(shelf,x+.517,y+.138,.26,.091,.115,.083,ivory);
    }
  }
  for(let i=0;i<=6;i++) block(shelf,-2.1+.7*i,1.32,.236,.026,1.56,.075,birch);
  for(let i=0;i<6;i++) block(shelf,-1.75+.7*i,.285,.23,.69,.52,.06,birch,.014);
  block(shelf,0,1.55,.31,1.32,.92,.07,0xd7bda0);
  block(shelf,0,1.55,.353,1.22,.82,.02,ivory);
  oval(shelf,.12,1.59,.377,.294,.294,.012,0xbb6a49);
  block(shelf,-.15,1.39,.396,.7,.25,.012,moss);
  block(p,2.27,.022,2.61,2.74,.043,2.44,0xd4c0a3,.02);
  block(p,2.27,.044,2.61,2.61,.011,2.3,0xe9deca);
  for(let i=0;i<9;i++)block(p,3.37-i*.029,.051,2.61,.009,.002,2.29,0xbba98d);
  const couch=group(p,.74,0,2.48); contact(couch,0,0,1.96,4.12);
  for(let x of [-.35,.35])for(let z of [-1.23,1.23])disc(couch,x,.064,z,.055,.128,ink);
  block(couch,0,.22,0,1.03,.22,2.91,0xb7a58d,.065);
  for(let z of [-.83,0,.83]){
    block(couch,.087,.423,z,.84,.231,.821,ivory,.072);
    block(couch,-.346,.68,z,.26,.70,.826,0xeee4d6,.082).rotation.z=.095;
  }
  for(let z of [-1.35,1.35])block(couch,0,.467,z,1.035,.62,.2,0xeadfce,.077);
  for(let [z,color] of [[-1.023,moss],[.96,0xcb8960]])
    block(couch,-.075,.716,z,.215,.44,.407,color,.09).rotation.z=.35;
  const table=group(p,2.18,.05,2.52);
  contact(p,2.18,2.52,1.72,1.44);
  disc(table,0,.174,0,.28,.348,0x825640); disc(table,0,.381,0,.595,.074,oak);
  block(table,-.105,.438,.08,.297,.046,.404,0x304353,.011).rotation.y=-.23;
  block(table,-.119,.476,.064,.276,.031,.36,ivory,.008).rotation.y=.15;
  disc(table,.24,.483,-.11,.073,.135,ivory);disc(table,.24,.553,-.11,.061,.006,0x60452f);
  plant(p,4.17,1.06,.98);
  const chair=group(p,3.48,.055,2.18); chair.rotation.y=-1.12;
  contact(p,3.48,2.18,1.3,1.3);
  disc(chair,0,.175,0,.233,.35,oak);disc(chair,0,.401,0,.402,.175,0xbb7760);
  for(let i=-3;i<=3;i++){
    const frame=group(chair);frame.rotation.y=i*.365;
    block(frame,0,.58,-.332,.189,.516,.123,0xbd7962,.057);
  }
}
function atelier(p){
  const desk=group(p,1.82,0,.85); contact(desk,0,0,3.8,1.62);
  for(let x of [-1.16,1.16])block(desk,x,.36,0,.084,.72,.687,oak,.016);
  block(desk,0,.763,0,2.72,.086,.78,birch,.026);
  block(desk,0,.825,-.143,.365,.039,.243,ink,.018);
  block(desk,0,.986,-.21,.074,.30,.052,ink);
  block(desk,0,1.297,-.21,1.071,.61,.058,ink,.022);
  block(desk,0,1.297,-.176,1.018,.553,.012,0x648097);
  block(desk,0,.818,.208,.597,.018,.193,0xf2eee6,.006);
  for(let x of [-.85,.85]){
    block(desk,x,1.015,-.125,.243,.42,.236,0x574236,.023);
    for(let [y,r] of [[.958,.082],[1.14,.051]])disc(desk,x,y,.002,r,.019,ink).rotation.x=Math.PI/2;
  }
  const chair=group(p,1.83,0,1.671); contact(chair,0,0,1.12,1.12);
  for(let a=0;a<5;a++){
    const arm=group(chair);arm.rotation.y=a*1.257;
    block(arm,0,.092,.146,.058,.051,.355,ink,.023);
    disc(arm,0,.043,.309,.039,.087,ink);
  }
  disc(chair,0,.25,0,.046,.29,ink);
  block(chair,0,.438,0,.588,.11,.576,moss,.05);
  block(chair,0,.754,.272,.59,.63,.104,moss,.046).rotation.x=.075;
  block(p,3.49,.394,2.11,.46,.788,2.08,0xede7dc,.024);
  block(p,3.48,.812,2.11,.48,.048,2.1,birch,.017);
  for(let z of [1.32,1.85,2.38,2.91])block(p,3.25,.408,z,.026,.69,.48,ivory);
  for(let j=0;j<3;j++)block(p,3.5,.86+.044*j,2.7,.32,.044,.407,[0x80584b,ivory,moss][j]);
  plant(p,.48,2.799,.86);
}

// Bake static, opaque furniture into a single vertex-coloured mesh per room.
// Device nodes stay separate for hit testing, animations and feedback.
function bakeFurniture(root) {
  const pos=[], normal=[], rgb=[], sources=[];
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert();
  const vertex=new T.Vector3(), tangent=new T.Vector3();
  root.traverse(m=>{
    if(!m.isMesh || m.material.transparent || m.material.map)return;
    const g=m.geometry, p=g.attributes.position, n=g.attributes.normal;
    const toLocal=inverse.clone().multiply(m.matrixWorld);
    const nm=new T.Matrix3().getNormalMatrix(toLocal), color=m.material.color;
    for(let i=0;i<(g.index?.count??p.count);i++){
      const j=g.index?g.index.getX(i):i;
      vertex.fromBufferAttribute(p,j).applyMatrix4(toLocal);
      tangent.fromBufferAttribute(n,j).applyNormalMatrix(nm);
      pos.push(vertex.x,vertex.y,vertex.z);normal.push(tangent.x,tangent.y,tangent.z);
      rgb.push(color.r,color.g,color.b);
    }
    sources.push(m);
  });
  const result=new T.BufferGeometry();
  for(const [name,values] of [['position',pos],['normal',normal],['color',rgb]])
    result.setAttribute(name,new T.Float32BufferAttribute(values,3));
  for(const s of sources){s.removeFromParent();s.geometry.dispose();s.material.dispose();}
  shape(root,result,paint(0xffffff,{vertexColors:true}),0,0,0);
}

export function buildRoom(parent,r){
  const [x,z,w,d]=r.rect, p=group(parent,x,0,z);
  const mat=paint(0xffffff,{map:texture(r.decor==='atelier'?'oak':'stone')});
  mat.map.wrapS=mat.map.wrapT=T.RepeatWrapping;
  mat.map.repeat.set(w/3.2,d/3.2);mat.map.anisotropy=4;
  block(p,w/2,-.126,d/2,w,.197,d,0xbeae98,.028);
  block(p,w/2,-.019,d/2,w,.038,d,mat);
  const walls=group(p), glass=paint(0xd2e6fb,{transparent:true,opacity:.12,depthWrite:false,side:T.DoubleSide});
  const concrete=paint(0xf1ece4), steel=paint(ink);
  const h=2.62;
  for(let a of [.04,w-.04]){
    block(p,a,.115,d/2,.079,.229,d,concrete);
    block(walls,a,h/2,d/2,.065,h,d,glass);
    block(walls,a,h-.042,d/2,.083,.084,d,concrete);
    block(walls,a,h/2,d-.043,.083,h,.085,concrete);
  }
  block(p,w/2,.032,d-.02,w,.064,.04,0xc0ad96);
  if(r.decor==='lounge') block(walls,w/2,h/2,.04,w,h,.08,concrete);
  else {
    block(walls,w/2,h/2,.037,w-.15,h,.041,glass);
    for(const n of [0,.205,.795,1])block(walls,.08+(w-.16)*n,h/2,.045,.045,h,.073,steel);
    for(const y of [.034,h-.034])block(walls,w/2,y,.045,w-.12,.067,.067,steel);
  }
  block(walls,w/2,h-.047,.09,w,.094,.18,0xf6eedf);
  // A continuous reveal ties the ribs and rear glazing into the roof.
  for(const side of [.086,w-.086])block(walls,side,h-.084,d/2,.012,.026,d,0xbcbab5);
  block(walls,w/2,h,d/2,w,.015,d,paint(0xf5f8ff,{transparent:true,opacity:.039,depthWrite:false}));
  if(r.decor==='lounge'||r.decor==='atelier'){
    const contents=group(p);
    contents.scale.set(w/(r.decor==='lounge'?4.8:3.8),1,d/(r.decor==='lounge'?4.6:3.5));
    if(r.decor==='lounge') lounge(contents); else atelier(contents);
    bakeFurniture(contents);
  }
  const daylight=glow(p,w*.5,.014,d*.27,w*1.49,d*1.38,0xffe6bc,.09,true);
  return {p,w,d,walls,floor:mat,daylight};
}

export function buildDevice(room,d) {
  const {w,d:depth,p}=room, x=d.at[0]*w,z=d.at[1]*depth;
  const q=group(p,x,0,z), target=group(q,0,1.24,0);
  const device={q,target};
  const white=0xf4eee2, kind=d.entity.split('.')[0];
  const lit=kind==='light'||kind==='switch'||d.lamp;
  if(lit){
    const lens=paint(white);
    const y=d.lamp?2.105:1.885;
    disc(q,0,(y+2.615)/2,0,.023,2.615-y,ink);
    disc(q,0,2.567,0,.114,.079,white);
    if(!d.lamp){
      disc(q,0,y+.151,0,.084,.151,0xb89963);
      oval(q,0,y,0,.337,.178,.337,lens);
      disc(q,0,y-.139,0,.201,.037,lens);
    } else disc(q,0,y,0,.178,.135,lens);
    const bulb=new T.PointLight(0xffdaae,0,Math.max(w,depth)*.91,1.76);
    bulb.position.set(0,y-.21,0);q.add(bulb);
    const pool=glow(p,x,.066,z,w*.94,depth*.94,0xffc583,0,true);
    const halo=glow(q,0,y-.185,0,.939,.939,0xffefc9,0,true);
    Object.assign(device,{lens,bulb,pool,halo});target.position.y=y+.12;
  }
  if(kind==='fan'){
    let rotor;
    if(d.lamp){
      rotor=group(q,0,2.234,0);
      disc(q,0,2.217,0,.156,.104,0xa5825e);
      for(let i=0;i<3;i++){
        const blade=group(rotor);blade.rotation.y=i*Math.PI*2/3;
        block(blade,.342,0,0,.521,.038,.129,oak,.018).rotation.x=.077;
      }
    } else {
      contact(q,0,0,.88,.88); disc(q,0,.047,0,.231,.094,white);
      disc(q,0,.525,0,.026,.894,white);
      disc(q,0,.965,0,.041,.076,white);
      const swivel=group(q,0,.986,0);
      device.heading=Math.atan2(w/2-x,depth/2-z);
      swivel.rotation.y=device.heading;
      // Keep the support behind the impeller, with a yoke at the tilt axis.
      disc(swivel,0,.082,0,.032,.178,white);
      const head=group(swivel,0,.166,0);head.rotation.x=-.14;device.swivel=swivel;
      disc(head,0,0,.041,.09,.126,white).rotation.x=Math.PI/2;
      const guard=group(head,0,0,.145);
      rotor=group(guard); rotor.rotation.x=Math.PI/2;
      for(let i=0;i<5;i++){
        const blade=group(rotor);blade.rotation.y=i*Math.PI*2/5;
        oval(blade,.129,.001,.02,.119,.021,.063,0xaebed2).rotation.y=.25;
      }
      disc(guard,0,0,0,.056,.182,white).rotation.x=Math.PI/2;
      for(let z0 of [-.054,.055])shape(guard,new T.TorusGeometry(.267,.014,8,42),white,0,0,z0);
      for(let i=0;i<18;i++){
        const grille=group(guard);grille.rotation.z=i*Math.PI/18;
        block(grille,0,0,.063,.007,.526,.01,white);
      }
      for(let i=0;i<8;i++){
        const tie=group(guard);tie.rotation.z=i*Math.PI/4;
        block(tie,0,.267,0,.013,.013,.112,white);
      }
      target.position.y=1.28;
    }
    device.rotor=rotor;
  }
  if(kind==='cover'){
    const span=Math.max(.05,Math.min(x,w-x)*1.89);
    const sides=d.side==='left'?[-1]:d.side==='right'?[1]:[-1,1];
    const panelWidth=span/sides.length;
    const panels=[];
    for(const sign of [-1,1])block(q,sign*span*.42,2.562,0,.047,.116,.049,ink);
    block(q,0,2.487,0,span,.064,.093,ink);
    for(let i of sides){
      const side=group(q,i*span*.5,0,0);
      const folds=new T.PlaneGeometry(panelWidth,2.373,76,1);
      const p=folds.attributes.position;
      for(let j=0;j<p.count;j++)p.setZ(j,.04*Math.sin(p.getX(j)*44));
      folds.computeVertexNormals();
      const cloth=d.sheer?{transparent:true,opacity:.57,depthWrite:false}:{};
      shape(side,folds,paint(d.sheer?0xe4eaed:0x909fae,{side:T.DoubleSide,...cloth}),-i*panelWidth*.5,1.27,0);
      panels.push(side);
    }
    q.userData.isSheer=d.sheer===true;device.panels=panels;target.position.y=2.29;
  }
  if(kind==='climate'){
    // Local front faces +Z. Choose the nearest side wall for the outlet.
    const edge=[z, w-x, depth-z,x];const side=edge.indexOf(Math.min(...edge));
    q.rotation.y=-Math.PI/2*side;
    const along=side%2?z:x,span=side%2?depth:w,across=side%2?w:depth;
    const anchor=span<1.20?span/2:Math.min(span-.60,Math.max(.60,along));
    const offset=.22;
    if(side%2){q.position.z=anchor;q.position.x=side===1?w-offset:offset;}
    else {q.position.x=anchor;q.position.z=side===0?offset:depth-offset;}
    if(span<1.20)q.scale.x=(span-.16)/1.04;
    // Seat the back plate flush on the selected wall.
    block(q,0,2.18,-.146,.85,.25,.016,ink);
    block(q,0,2.18,0,1.031,.355,.281,white,.05);
    block(q,0,2.082,.139,.928,.079,.023,ink,.009);
    block(q,0,2.071,.158,.9,.029,.056,0xeaeae6,.01).rotation.x=.25;
    target.position.y=2.29;
    const flow=group(q,0,1.997,.15);
    const path = new T.BufferGeometry();
    path.setAttribute('position',new T.BufferAttribute(new Float32Array(66*3),3));
    const streaks=new T.LineSegments(path,new T.LineBasicMaterial({transparent:true,opacity:.51,depthWrite:false}));
    streaks.frustumCulled=false;flow.add(streaks);
    device.wind=streaks;
    // In local coordinates +X points to the opposite end of the wall for
    // south/west outlets. Reserve room for the full streak, not just its centre.
    device.length=Math.min(across*.78,across-offset-.15-.14);
    const start=side<2?anchor:span-anchor;
    device.spread=[start,span-start].map(v=>Math.min((v-.16)/q.scale.x,span*.61));
  }
  return device;
}
