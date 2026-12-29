import * as T from './vendor/three.module.js';
import {OrbitControls} from './vendor/OrbitControls.js';
import {buildRoom,buildDevice,glow} from './objects.js';
import {clamp} from './model.js';

const windColor = {cool:0x84d8ff,heat:0xff9f86,dry:0xa4ebda,fan_only:0xffffff};
const tempColor = k => new T.Color(0xffba70).lerp(new T.Color(0xe4f3ff),clamp((k-2350)/4000,0,1));

export class Diorama {
  constructor(stage,cfg,onMove) {
    this.stage=stage; this.cfg=cfg; this.onMove=onMove;
    this.world=new T.Scene();
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.02,5000);
    const canvas=document.createElement('canvas');
    const options={alpha:true,antialias:true,powerPreference:'low-power'};
    const context=canvas.getContext('webgl2',options);
    if(!context)throw new Error('WebGL 2 unavailable');
    this.renderer=new T.WebGLRenderer({canvas,context,...options});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.8));
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=T.PCFShadowMap;
    this.canvas=this.renderer.domElement;
    this.canvas.setAttribute('aria-label','三维空间，可拖动旋转，双指缩放');
    stage.prepend(this.canvas);
    this.orbit = new OrbitControls(this.camera,this.canvas);
    Object.assign(this.orbit,{enablePan:false,minPolarAngle:.0001,maxPolarAngle:1.28,
      minZoom:.64,maxZoom:3.2,rotateSpeed:.74,zoomSpeed:.79,enableDamping:false});
    this.ray=new T.Raycaster();
    this.rooms=new Map();
    const min=(i)=>Math.min(...cfg.rooms.map(r=>r.rect[i]));
    const max=(i)=>Math.max(...cfg.rooms.map(r=>r.rect[i]+r.rect[i+2]));
    const w=max(0)-min(0),d=max(1)-min(1),span=Math.max(w,d,3);
    this.center = new T.Vector3((max(0)+min(0))/2,1.18,(max(1)+min(1))/2);
    this.span=span;
    this.bounds=new T.Box3(new T.Vector3(min(0),-.26,min(1)),new T.Vector3(max(0),2.72,max(1)));
    this.world.add(this.sky=new T.HemisphereLight(0xfffaff,0xccc6c6,1.78));
    this.world.add(this.sun=new T.DirectionalLight(0xffefd7,1.67));
    this.sun.target.position.copy(this.center);this.world.add(this.sun.target);
    Object.assign(this.sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.1,far:span*9});
    this.sun.shadow.camera.updateProjectionMatrix();this.sun.shadow.mapSize.set(1024,1024);
    this.sun.shadow.bias=-.00043;this.sun.shadow.normalBias=.018;this.sun.castShadow=true;
    for(const r of cfg.rooms) {
      const rm=buildRoom(this.world,r);
      glow(rm.p,rm.w/2,-.26,rm.d/2,rm.w*1.72,rm.d*1.78,0x080f1c,.64);
      rm.indices=[];this.rooms.set(r.id,rm);
    }
    this.devices=cfg.devices.map((d,i)=>{
      const room=this.rooms.get(d.room);room.indices.push(i);
      const obj=buildDevice(room,d);obj.q.userData.idx=i;
      return obj;
    });
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)');
    this.visible=true;
    this.observer=new IntersectionObserver(entries=>{
      this.visible=entries[0].isIntersecting; if(this.visible)this.draw();
    });
    this.observer.observe(stage);
    this.orbit.addEventListener('change',()=>this.changed());
    this.resolve=e=>{
      if(!this.w||!this.h||!this.visible||!this.painted||this.lost)return -1;
      const rect=this.canvas.getBoundingClientRect();
      this.ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-2*(e.clientY-rect.top)/rect.height),this.camera);
      // The closest solid surface wins. Glass walls and glow planes never switch a hidden device.
      const hit=this.ray.intersectObjects(this.world.children,true).find(({object:o})=>{
        if(!o.isMesh||(o.material.transparent&&!o.parent?.parent?.userData?.isSheer))return false;
        for(let node=o;node;node=node.parent)if(!node.visible)return false;
        return true;
      });
      let obj=hit?.object;
      while(obj && obj.userData.idx===undefined)obj=obj.parent;
      return obj?.userData.idx??-1;
    };
    this.resize=new ResizeObserver(()=>this.changed());
    this.resize.observe(stage);
    this.reset(cfg.view);
  }
  reset(view){
    const vector=view==='plan' ? new T.Vector3(0,1,.00011) : new T.Vector3(-.57,1.03,1);
    this.camera.position.copy(this.center).addScaledVector(vector,this.span*2);
    this.camera.zoom=1; this.orbit.target.copy(this.center);this.orbit.update();this.changed();
  }
  changed() {
    const w=this.stage.clientWidth,h=this.stage.clientHeight;if(!w||!h)return;
    const c=this.camera;c.updateMatrixWorld(true);
    // Fit by projected bounds rather than stretching when the inspector opens.
    const box=this.bounds.clone().applyMatrix4(c.matrixWorldInverse);
    const size=box.getSize(new T.Vector3()), center=box.getCenter(new T.Vector3());
    const margin=w<550?1.047:1.085;
    const half=Math.max(size.y,size.x*h/w)*.5*margin;
    c.top=center.y+half;c.bottom=center.y-half;c.left=center.x-half*w/h;c.right=center.x+half*w/h;
    c.updateProjectionMatrix();
    if(this.w!==w||this.h!==h){this.w=w;this.h=h;this.renderer.setSize(w,h,false);}
    const angle=this.orbit.getPolarAngle();
    for(const rm of this.rooms.values())rm.walls.visible=angle>.09;
    this.world.updateMatrixWorld(true);
    this.onMove?.(this.devices.map(d=>this.project(d.target.getWorldPosition(new T.Vector3()))),
      [...this.rooms.values()].map(r=>this.project(r.p.localToWorld(new T.Vector3(r.w*.5,0,r.d*.866)))),angle);
    this.draw();
  }
  project(v) {
    v.project(this.camera);
    return {x:(1+v.x)*this.w/2,y:(1-v.y)*this.h/2};
  }
  update(list,day,sun) {
    this.snapshots=list;
    this.devices.forEach((device,i)=>{
      if(device.swivel&&!list[i].oscillating){device.swivel.rotation.y=device.heading;device.sweep=0;}
    });
    this.sky.color.set(0xc0d3fd).lerp(new T.Color(0xfffaff),day);
    this.sky.groundColor.set(0x788099).lerp(new T.Color(0xe2d6c6),day);
    this.sky.intensity=1.27+day*.46;
    this.sun.color.set(0xacc5ff).lerp(new T.Color(0xffefd9),day);
    this.sun.intensity=.82+.72*day;
    const a=Number.isFinite(sun?.azimuth)?sun.azimuth*Math.PI/180:-.76;
    const el=Number.isFinite(sun?.elevation)?clamp(sun.elevation,20,78)*Math.PI/180:1.05;
    this.sun.position.copy(this.center).addScaledVector(
      new T.Vector3(Math.cos(el)*Math.sin(a),Math.sin(el),-Math.cos(el)*Math.cos(a)),2*this.span);
    for(const room of this.rooms.values()){
      let openness=1, power=0;
      for(const i of room.indices){
        const s=list[i], device=this.devices[i];
        if(device.lens){
          const c=tempColor(s.kelvin);
          device.lens.emissive.copy(c);device.lens.emissiveIntensity=s.power*1.92;
          device.bulb.color.copy(c);device.bulb.intensity=s.power*(6.1-day*3.35);
          device.pool.material.color.copy(c);device.pool.material.opacity=s.power*(.31-day*.2);
          device.halo.material.opacity=s.power*.39;
          power=Math.max(power,s.power);
        }
        if(device.panels){
          const v=(s.cover.position??50)/100;
          device.panels.forEach(side=>side.scale.x=1-v*.866);
          openness=Math.min(openness,1-(1-v)*(this.cfg.devices[i].sheer ? .22 : .68));
        }
        if(device.wind){
          device.wind.visible=!!s.air;
          device.wind.material.color.set(windColor[s.air]||0xe6f1ff);
          if(s.air && device.lastFlow!==s.air)this.air(device,s.air,0);
          device.lastFlow=s.air;
        }
      }
      room.floor.color.setScalar(.55+day*.32*openness+power*.12);
      room.daylight.material.opacity=day*openness*.20;
    }
    this.draw();
  }
  air(device,mode,t){
    const pos=device.wind.geometry.attributes.position;
    for(let i=0;i<33;i++){
      const u=(i*.382+t*.27)%1, col=(i%11-5)/5;
      for(let j=0;j<2;j++){
        const phase=Math.min(1,u+j*.069);
        const f=mode==='dry'?1-phase:phase;
        const width=device.spread[col<0?0:1];
        const reach=f*(2-f);
        const x=col*(.37+reach*(width-.37))+.046*f*Math.sin(6*f+i);
        const y=mode==='dry' ? -1.35+phase*1.29 : -.05-f*1.19+.106*f*Math.sin(6*f+i);
        pos.setXYZ(2*i+j,x,y,.027+f*device.length);
      }
    }
    pos.needsUpdate=true;
  }
  draw(){
    if(!this.frame && !this.disposed && !this.lost && this.visible) this.frame=requestAnimationFrame(t=>this.tick(t));
  }
  tick(t){
    this.frame=0;if(!this.visible||this.disposed||this.lost||!this.w)return;
    const dt=Math.min(.09,(t-(this.prev??t))/1000);
    if(dt<.031 && this.wasAnimated && this.prev!=null){this.draw();return;}
    this.prev=t;let animate=false;
    if(!this.reduced.matches && this.snapshots) this.devices.forEach((dev,i)=>{
      const state=this.snapshots[i];
      if(state.fan?.speed){dev.rotor.rotation.y-=dt*state.fan.speed*11;animate=true;}
      if(dev.swivel && state.oscillating){
        dev.sweep=(dev.sweep||0)+dt*.85;
        dev.swivel.rotation.y=dev.heading+.76*Math.sin(dev.sweep);
      }
      if(state.air){this.air(dev,state.air,t*.001);animate=true;}
    });
    this.renderer.render(this.world,this.camera);
    if(!this.painted && !this.renderer.getContext().isContextLost()){
      this.painted=true;this.onReady?.();
    }
    this.wasAnimated=animate;
    if(animate)this.draw();
  }
  dispose(){
    this.disposed=true;cancelAnimationFrame(this.frame);this.resize.disconnect();this.observer.disconnect();this.orbit.dispose();
    const seen=new Set();
    this.world.traverse(o=>{
      o.geometry?.dispose(); o.shadow?.dispose();
      if(o.material && !seen.has(o.material)){
        o.material.map?.dispose();o.material.dispose();seen.add(o.material);
      }
    });
    this.renderer.dispose();this.canvas.remove();
  }
}
