import {Diorama} from './scene.js';
import {style} from './style.js';
import {shell,details,catalogue,environment} from './controls.js';
import {available,command,daylight,domain,isOnline,parseConfig,snapshot} from './model.js';

const keyFor = s => JSON.stringify([s?.state,s?.attributes]);
const by = (el,q)=>el.querySelector(q);
const all = (el,q)=>Array.from(el.querySelectorAll(q));
const press=(el,value)=>el.setAttribute('aria-pressed',String(value));

export class FangcunCard extends HTMLElement {
  constructor(){
    super();this.attachShadow({mode:'open'});
    this.pending=new Map();
  }
  setConfig(config){
    const checked=parseConfig(config);
    this.teardown();this.cfg=checked;
    if(this.isConnected)this.mount();
  }
  get hass(){return this._hass;}
  set hass(v){
    this._hass=v;
    if(this.live)this.refresh();
  }
  getCardSize(){return 10;}
  connectedCallback(){if(this.cfg && !this.live)this.mount();}
  disconnectedCallback(){this.teardown();}
  teardown(){
    this.live=false; this.listeners?.abort();this.diagram?.dispose();this.diagram=null;
    clearTimeout(this.noteTimer);clearInterval(this.clock);
    for(const entry of this.pending.values())clearTimeout(entry.timer);
    this.pending.clear(); this.shadowRoot.replaceChildren();
  }
  mount(){
    this.live=true;this.cache=new Map();this.selected=null;this.theme=this.cfg.theme;
    this.lockInput=false;this.lastDetail=null;this.lastRefresh=null;
    this.shadowRoot.innerHTML=`<style>${style}</style>`+shell(this.cfg);
    this.app=by(this.shadowRoot,'.app');
    this.stage=by(this.app,'.stage');this.inspector=by(this.app,'aside');
    this.content=by(this.app,'.content');
    this.pins=all(this.app,'.pin');this.tags=all(this.app,'.tag');
    this.listeners=new AbortController();
    const listen=(el,name,fn)=>el.addEventListener(name,fn,{signal:this.listeners.signal});
    listen(this.app,'click',e=>this.click(e));
    listen(this.app,'keydown',e=>{if(e.key==='Escape')this.show(null);});
    listen(this.app,'input',e=>{
      const t=e.target;if(!t.matches('input[type=range]'))return;
      this.lockInput=true;by(t.parentNode,'output').textContent=t.value+t.dataset.unit;
    });
    listen(this.app,'change',e=>{
      const t=e.target;if(!t.matches('input[type=range]'))return;
      this.lockInput=false;this.lastDetail=null;
      this.send(t.closest('section').dataset.entity,t.dataset.op,t.valueAsNumber);
    });
    listen(this.app,'pointercancel',()=>{this.lockInput=false;this.refresh(true);});
    listen(document,'fullscreenchange',()=>{
      by(this.app,'[data-ui=full] span').textContent=document.fullscreenElement===this?'退出':'全屏';
    });
    if(!this.requestFullscreen || document.fullscreenEnabled===false) by(this.app,'[data-ui=full]').hidden=true;
    try {
      this.diagram=new Diorama(this.stage,this.cfg,i=>this.pick(i),(...v)=>this.move(...v));
    } catch (e) {
      this.stage.innerHTML='<div class="fallback">三维视图启动失败。请在支持 WebGL 2 的浏览器查看，或用下方设备列表操作。</div>';
      this.pins=[];this.tags=[];
      for(const name of ['plan','orbit','clean'])by(this.app,`[data-ui=${name}]`).disabled=true;
      console.warn('3D view unavailable',e?.name);
    }
    this.clock=setInterval(()=>this.refresh(true),30000);this.refresh(true);
  }
  move(pins,tags,angle){
    const used=[];
    const put=(el,pt,isTag)=>{
      if(!el)return;
      el.hidden=false;
      const w=el.offsetWidth,h=el.offsetHeight;
      if(!w||!h)return;
      const x=Math.round(pt.x-w/2),y=Math.round(pt.y-h/2);
      const offsets=isTag?[0,-h-8,h+8]:[0,-49,49];
      const pick=offsets.find(dy=>x>=0 && x+w<=this.stage.clientWidth && y+dy>=0 &&
        y+dy+h<=this.stage.clientHeight && !used.some(b=>x<b.x+b.w+3 && x+w+3>b.x && y+dy<b.y+b.h+3 && y+dy+h+3>b.y));
      if(pick===undefined){el.hidden=true;return;}
      el.style.transform=`translate(${x}px,${y+pick}px)`;
      used.push({x,y:y+pick,w,h});
    };
    pins.forEach((v,i)=>put(this.pins[i],v,false));
    tags.forEach((v,i)=>put(this.tags[i],v,true));
    press(by(this.app,'[data-ui=plan]'),angle<=.09);
    press(by(this.app,'[data-ui=orbit]'),angle>.09);
  }
  refresh(force=false) {
    if(!this.live)return;
    const cfg=this.cfg, h=this.hass;
    this.ready=available(h);
    const states=this.ready?h.states||{}:{};
    const now=new Date(), hour=now.getHours();
    const relevant=cfg.devices.flatMap(d=>[d.entity,d.lamp,d.speed]).concat(
      cfg.rooms.flatMap(r=>[r.temperature,r.humidity,r.presence]),'sun.sun').filter(Boolean);
    const next=[this.ready,now.getMinutes(),this.theme,...relevant.map(id=>states[id])];
    if(!force && this.lastRefresh && next.every((v,i)=>this.lastRefresh[i]===v))return;
    this.lastRefresh=next;
    this.states=states;
    for(const [id,entry] of this.pending) {
      if(!this.ready||keyFor(states[id])!==entry.before){clearTimeout(entry.timer);this.pending.delete(id);}
    }
    this.unit=h?.config?.unit_system?.temperature||'°C';
    const day=daylight(this.theme,states['sun.sun'],hour);
    this.app.classList.toggle('day',day>=.48);
    for(const k of ['day','night','auto'])press(by(this.app,'[data-ui='+k+']'),this.theme===k);
    const demo=this.hasAttribute('data-simulation');
    const date=now.toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'short'});
    by(this.app,'.brand small').textContent=demo?'本地模拟':!this.ready?'连接断开':!cfg.control?'只读预览':date;
    by(this.app,'time').textContent=`${String(hour).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    this.snapshots=cfg.devices.map(d=>snapshot(d,states,this.cache));
    const on=this.snapshots.filter(s=>s.power>0).length;
    const offline=cfg.devices.filter(d=>!isOnline(states[d.entity])||(d.lamp&&!isOnline(states[d.lamp]))).length;
    by(this.app,'.summary').innerHTML=`<i class="dot ${offline?'unknown':''}"></i>${on} 盏灯亮着　${offline?offline+' 台待同步':cfg.devices.length+' 台设备在线'}`;
    this.pins.forEach((p,i)=>{
      const s=this.snapshots[i];p.classList.toggle('lit',s.power>0);
      p.classList.toggle('offline',!s.online);p.classList.toggle('live',!!(s.air||s.fan?.tier));
    });
    this.tags.forEach((t,i)=>{t.innerHTML=environment(cfg.rooms[i],states);});
    this.panel();
    this.diagram?.update(this.snapshots,day,this.theme==='auto'&&isOnline(states['sun.sun']) ? states['sun.sun'].attributes:null);
    this.diagram?.changed();
  }
  click(e){
    const btn=e.target.closest('button');
    if(!btn||btn.disabled)return;
    const {ui,pick,show,op,value}=btn.dataset;
    if(pick!==undefined)return this.pick(Number(pick));
    if(show!==undefined)return this.show(Number(show));
    if(op){
      const id=btn.closest('section').dataset.entity;
      return this.send(id,op,value===undefined?undefined:['mode','fanmode'].includes(op)?value:Number(value));
    }
    if(['day','night','auto'].includes(ui)){this.theme=ui;this.refresh(true);}
    if(ui==='clean'){
      press(btn,this.app.classList.toggle('clean'));this.show(null);this.diagram?.changed();
    }
    if(ui==='plan'||ui==='orbit')this.diagram?.reset(ui);
    if(ui==='list'||ui==='close')this.show(ui==='list'&&this.selected!=='list'?'list':null);
    if(ui==='full'){
      const change=document.fullscreenElement===this?document.exitFullscreen():this.requestFullscreen();
      change?.catch(()=>this.note('当前浏览器不支持全屏'));
    }
  }
  pick(index){
    if(index<0)return this.show(null);
    const d=this.cfg.devices[index];if(!d)return;
    this.show(index);
    const id=d.lamp||d.entity;
    if(['light','switch'].includes(domain(id))&&this.cfg.control&&isOnline(this.states[id]))this.send(id,'power');
  }
  show(value) {
    this.selected=value;this.lastDetail=null;this.lockInput=false;
    this.app.classList.toggle('inspecting',value!==null);
    this.inspector.hidden=value===null;
    press(by(this.app,'[data-ui=list]'),value==='list');
    this.pins.forEach((e,i)=>e.classList.toggle('focused',i===value));
    this.panel();this.content.scrollTop=0;this.diagram?.changed();
  }
  panel(){
    if(this.selected===null||this.lockInput)return;
    const {states,cfg,selected,unit,snapshots}=this;
    const isList=selected==='list', d=cfg.devices[selected];
    const room=cfg.rooms.find(r=>r.id===d?.room);
    const heading=by(this.inspector,'.topline b');
    heading.textContent=isList?'全部设备':room.name+' · '+d.name;
    heading.title=heading.textContent;
    let html=isList?catalogue(cfg,states,snapshots,unit):details(d,states,snapshots[selected],unit);
    if(!this.ready || !cfg.control)html=`<p class="note">${this.ready?'只读预览，控制已停用。':'连接已断开，等待同步。'}</p>`+html;
    const pending=isList?[]:[d.entity,d.lamp].filter(k=>this.pending.has(k));
    const key=html+JSON.stringify(pending);
    if(this.lastDetail===key)return;
    this.lastDetail=key;
    const top=this.content.scrollTop;
    this.content.innerHTML=html;
    for(const section of all(this.content,'section[data-entity]')){
      const busy=pending.includes(section.dataset.entity);
      if(!cfg.control||!this.ready||busy)for(const e of all(section,'button,input'))e.disabled=true;
      if(busy)section.insertAdjacentHTML('beforeend','<small role="status">等待设备回报…</small>');
    }
    this.content.scrollTop=top;
  }
  async send(id,op,value){
    if(this.pending.has(id)||!this.live)return;
    let args;
    try {args=command(this.cfg,this.hass,id,op,value);}
    catch(e){this.note(e.message);this.refresh(true);return;}
    const entry={before:keyFor(this.hass.states[id])};
    this.pending.set(id,entry); this.panel();
    const release=message=>{
      if(!this.live || this.pending.get(id)!==entry)return;
      this.pending.delete(id); clearTimeout(entry.timer); this.panel();
      this.note(message);
    };
    entry.timer=setTimeout(()=>release('尚未收到设备回报，请先核对状态。'),8000);
    try {await this.hass.callService(...args);}
    catch {release('操作没有成功，请检查设备和权限。');}
  }
  note(text){
    const el=by(this.app,'.notice');el.textContent=text;el.hidden=false;
    clearTimeout(this.noteTimer);this.noteTimer=setTimeout(()=>el.hidden=true,3200);
  }
}
if(!customElements.get('fangcun-card'))customElements.define('fangcun-card',FangcunCard);
