import {Diorama} from './scene.js';
import {lookupRows,filterRows,favorites,readings} from './lookup.js';
import {style} from './style.js';
import {shell,details,catalogue,environment,climateList,ownsScreen} from './controls.js';
import {available,daylight,domain,isOnline,parseConfig,snapshot} from './model.js';

import {Feedback,canSend,desired} from './feedback.js';
import {watchStage} from './pointing.js';
const by = (el,q)=>el.querySelector(q);
const all = (el,q)=>Array.from(el.querySelectorAll(q));
function paint(el){
  if(el.dataset.op==='kelvin')return;
  const ratio=(el.valueAsNumber-Number(el.min))/(Number(el.max)-Number(el.min));
  const stop=Number.isFinite(ratio)?Math.round(ratio*1000)/10:0;
  el.style.setProperty('--strip',`linear-gradient(to right,var(--fill) ${stop}%,var(--thin) ${stop}%)`);
}
const press=(el,value)=>el.setAttribute('aria-pressed',String(value));

export class FangcunCard extends HTMLElement {
  constructor(){
    super();this.attachShadow({mode:'open'});
    this.pending=new Map();this.tracking=null;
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
    this.live=false; this.listeners?.abort();this.removeAttribute('data-fit');this.diagram?.dispose();this.diagram=null;
    clearTimeout(this.noteTimer);clearInterval(this.clock);
    this.feedback?.reset();clearTimeout(this.unlock);this.tracking=null;
    this.pending.clear(); this.shadowRoot.replaceChildren();
  }
  mount(){
    this.live=true;this.cache=new Map();this.selected=null;this.theme=this.cfg.theme;
    this.lockInput=false;this.lastDetail=null;this.lastRefresh=null;
    this.feedback=new Feedback(this.cfg,()=>this.hass,()=>this.panel(),text=>this.note(text));
    this.pending=this.feedback.entries;
    this.relevant=[...new Set(this.cfg.devices.flatMap(d=>[d.entity,d.lamp,d.speed]).concat(
      this.cfg.rooms.flatMap(r=>[r.temperature,r.humidity,r.presence]),'sun.sun').filter(Boolean))];
    this.shadowRoot.innerHTML=`<style>${style}</style>`+shell(this.cfg);
    this.app=by(this.shadowRoot,'.app');
    this.stage=by(this.app,'.stage');this.inspector=by(this.app,'aside');
    this.content=by(this.app,'.content');
    this.finder=by(this.app,'.finder');this.search=by(this.finder,'input');
    this.stars=favorites(this.cfg,this.hasAttribute('data-simulation'));this.tab='all';
    this.pins=all(this.app,'.pin');this.tags=all(this.app,'.tag');
    this.listeners=new AbortController();
    const listen=(el,name,fn)=>el.addEventListener(name,fn,{signal:this.listeners.signal});
    listen(this.app,'click',e=>this.click(e));
    listen(this.app,'keydown',e=>{
      if(e.key!=='Escape')return;
      if(this.selected!==null)this.show(this.backToList?'list':null);
      else if(this.hasAttribute('data-fit'))this.toggleScreen();
    });
    listen(this.search,'input',()=>{this.content.scrollTop=0;this.panel();});
    const endEdit=()=>{
      clearTimeout(this.unlock);
      this.tracking=null;this.lockInput=false;this.lastDetail=null;
    };
    const cancel=()=>{
      if(this.tracking)this.tracking.dataset.cancelled='1';
      endEdit();this.panel();
    };
    const suspend=()=>{
      this.cancelTap?.();this.feedback.pause();cancel();
    };
    listen(window,'blur',suspend);listen(window,'pagehide',suspend);
    listen(document,'visibilitychange',()=>{if(document.hidden)suspend();else this.refresh(true);});
    listen(this.app,'pointerdown',e=>{
      if(e.target.matches('input[type=range]')){
        this.tracking=e.target;this.lockInput=true;
      }
    });
    listen(window,'pointerup',()=>{
      if(this.tracking)this.unlock=setTimeout(()=>{if(this.tracking)cancel();},60);
    });
    listen(this.app,'input',e=>{
      const t=e.target;if(!t.matches('input[type=range]'))return;
      this.lockInput=true;paint(t);
      const out=by(t.parentNode,'output'),report=t.dataset.report,unit=t.dataset.unit;
      const was=report&&Number(report)!==t.valueAsNumber ? report+unit+' → ':'';
      out.textContent=was+'设为 '+t.value+unit;
      t.setAttribute('aria-valuetext',out.textContent);
      if(!this.tracking){clearTimeout(this.unlock);this.unlock=setTimeout(cancel,850);}
    });
    listen(this.app,'change',e=>{
      const t=e.target;if(!t.matches('input[type=range]'))return;
      endEdit();
      if(t.dataset.cancelled||document.hidden)return this.panel();
      this.send(t.closest('section').dataset.entity,t.dataset.op,t.valueAsNumber);
    });
    listen(window,'pointercancel',()=>{if(this.tracking)cancel();});
    const screen=by(this.app,'[data-ui=full]'),doc=this.ownerDocument;
    const {signal}=this.listeners;
    const syncScreen=()=>{
      if(signal.aborted)return;
      const native=ownsScreen(this);
      if(native)this.removeAttribute('data-fit');
      const on=native||this.hasAttribute('data-fit');
      press(screen,on);
      screen.setAttribute('aria-label',on?'退出全屏':'全屏');
      by(screen,'span').textContent=on?'退出':'全屏';
    };
    let pending=false;
    this.toggleScreen=async()=>{
      if(signal.aborted||pending)return;
      pending=true;
      try{
        if(ownsScreen(this)){
          try{await doc.exitFullscreen();}
          catch{if(!signal.aborted&&ownsScreen(this))this.note('请用系统手势或 Esc 退出全屏');}
        }else if(this.hasAttribute('data-fit')){
          this.removeAttribute('data-fit');
        }else if(!doc.fullscreenElement&&this.requestFullscreen&&doc.fullscreenEnabled!==false){
          try{await this.requestFullscreen();}
          catch{if(!signal.aborted)this.setAttribute('data-fit','');}
        }else this.setAttribute('data-fit','');
      }finally{
        pending=false;
        syncScreen();
      }
    };
    listen(doc,'fullscreenchange',syncScreen);
    syncScreen();
    try {
      const stage=this.stage;
      const message=document.createElement('div');
      message.className='restore';message.setAttribute('role','status');
      const busy=(waiting,text)=>{
        this.cancelTap?.();
        stage.setAttribute('aria-busy',String(waiting));
        for(const name of ['plan','orbit','clean'])by(this.app,`[data-ui=${name}]`).disabled=waiting;
        if(waiting){message.textContent=text;stage.append(message);}
        else message.remove();
      };
      busy(true,'正在准备三维视图…');
      const scene=this.diagram=new Diorama(stage,this.cfg,(...v)=>this.move(...v));
      scene.onReady=()=>busy(false);
      this.cancelTap=watchStage(stage,this.listeners.signal,e=>scene.resolve(e),
        (...v)=>{if(scene.painted&&!scene.lost)this.pick(...v);});
      listen(scene.canvas,'webglcontextlost',event=>{
        event.preventDefault();scene.lost=true;scene.painted=false;
        busy(true,'正在恢复三维视图，可先用「设备」列表。');
      });
      listen(scene.canvas,'webglcontextrestored',()=>{
        scene.lost=false;scene.prev=null;scene.wasAnimated=false;
        this.refresh(true);
      });
    } catch (e) {
      this.diagram?.dispose();this.diagram=null;
      this.stage.removeAttribute('aria-busy');
      this.stage.innerHTML='<div role="status" class="fallback">三维视图启动失败。请在支持 WebGL 2 的浏览器查看，或用下方设备列表操作。</div>';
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
      const dy=this.stage.clientHeight>370?37:0;
      const offsets=isTag?[0,-h-8,h+8]:[-dy,dy,0,-51,51];
      const pick=offsets.find(dy=>x>=0 && x+w<=this.stage.clientWidth && y+dy>=0 &&
        y+dy+h<=this.stage.clientHeight && !used.some(b=>x<b.x+b.w+3 && x+w+3>b.x && y+dy<b.y+b.h+3 && y+dy+h+3>b.y));
      if(pick===undefined){el.hidden=true;return;}
      if(!isTag)el.dataset.stem=pick===-37?'below':pick===37?'above':'none';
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
    const next=[this.ready,h?.config?.unit_system?.temperature,now.getHours(),now.getMinutes(),this.theme,...this.relevant.map(id=>states[id])];
    if(!force && this.lastRefresh && next.every((v,i)=>this.lastRefresh[i]===v))return;
    this.lastRefresh=next;
    this.states=states;
    if(!this.ready || (this.tracking&&!isOnline(states[this.tracking.closest('section')?.dataset.entity]))){
      this.cancelTap?.();this.lockInput=false;this.tracking=null;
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
    this.rows=lookupRows(cfg,states,this.snapshots);
    this.feedback.observe();
    const on=this.rows.filter(r=>r.lit).length;
    const offline=this.rows.filter(r=>r.issue).length;
    by(this.app,'.summary').innerHTML=`<i class="dot ${offline?'unknown':''}"></i>${on} 盏灯亮着　${offline?offline+' 台待同步':cfg.devices.length+' 台设备在线'}`;
    this.pins.forEach((p,i)=>{
      const s=this.snapshots[i];p.classList.toggle('lit',s.power>0);
      p.classList.toggle('offline',this.rows[i].issue);p.classList.toggle('live',!!(s.air||s.fan?.tier));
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
    if(btn.dataset.query){this.search.value=btn.dataset.query;this.tab='all';this.content.scrollTop=0;this.panel();return;}
    if(btn.dataset.filter){if(btn.dataset.filter==='all'||readings(this.cfg,this.states,this.search.value))this.search.value='';this.tab=btn.dataset.filter;this.content.scrollTop=0;this.panel();return;}
    if(btn.dataset.star!==undefined){
      const d=this.cfg.devices[Number(btn.dataset.star)];
      if(d&&!this.stars.toggle(d.entity))this.note('当前浏览器仅在本次打开时保留常用');
      this.panel();return;
    }
    if(pick!==undefined){if(e.detail===0&&this.diagram?.painted)this.pick(Number(pick));return;}
    if(show!==undefined)return this.show(Number(show));
    if(op){
      const id=btn.closest('section').dataset.entity;
      return this.send(id,op,value===undefined?undefined:op==='swing'?value==='1':['mode','fanmode'].includes(op)?value:Number(value));
    }
    if(['day','night','auto'].includes(ui)){this.theme=ui;this.refresh(true);}
    if(ui==='clean'){
      press(btn,this.app.classList.toggle('clean'));this.show(null);this.diagram?.changed();
    }
    if(ui==='plan'||ui==='orbit')this.diagram?.reset(ui);
    if(ui==='list'||ui==='close')this.show(ui==='list'&&this.selected!=='list'?'list':null);
    if(ui==='back')return this.show('list');
    if(ui==='full')return this.toggleScreen();
  }
  pick(index,inspect=false){
    if(index<0)return this.show(null);
    const d=this.cfg.devices[index];if(!d)return;
    const readOnly=inspect||this.selected==='list';
    this.show(index);
    if(readOnly)return;
    const id=d.lamp||d.entity;
    if(['light','switch'].includes(domain(id))&&this.cfg.control&&isOnline(this.states[id]))this.send(id,'power');
  }
  show(value) {
    this.cancelTap?.();clearTimeout(this.unlock);this.tracking=null;
    if(this.selected==='list')this.listOffset=this.content.scrollTop;
    this.backToList=this.selected==='list'&&typeof value==='number';
    const back=by(this.inspector,'[data-ui=back]');back.hidden=!this.backToList;
    this.finder.hidden=value!=='list';
    this.pins.forEach(e=>e.classList.remove('matched','muted'));
    this.selected=value;this.lastDetail=null;this.lockInput=false;
    this.app.classList.toggle('inspecting',value!==null);
    this.inspector.hidden=value===null;
    press(by(this.app,'[data-ui=list]'),value==='list');
    this.pins.forEach((e,i)=>e.classList.toggle('focused',i===value));
    this.panel();this.content.scrollTop=value==='list'?this.listOffset||0:0;this.diagram?.changed();
  }
  panel(){
    if(this.selected===null||this.lockInput)return;
    const {states,cfg,selected,unit,snapshots}=this;
    const isList=selected==='list', d=cfg.devices[selected];
    const room=cfg.rooms.find(r=>r.id===d?.room);
    const heading=by(this.inspector,'.topline b');
    const measures=isList?readings(cfg,states,this.search.value):null;
    if(measures)this.tab='all';
    const matches=isList?filterRows(this.rows,this.search.value,this.tab,this.stars.saved):[];
    const visible=new Set(matches.map(r=>r.i));
    if(isList){
      const filtered=!measures&&(this.tab!=='all'||this.search.value.trim().length>0);
      this.pins.forEach((p,i)=>{
        p.classList.toggle('matched',filtered&&visible.has(i));
        p.classList.toggle('muted',filtered&&!visible.has(i));
      });
      for(const b of all(this.finder,'button'))press(b,b.dataset.filter===this.tab);
    }
    heading.textContent=measures?'环境 · '+measures.rows.length:isList?'设备 · '+matches.length:room.name+' · '+d.name;
    heading.title=heading.textContent;
    this.inspector.setAttribute('aria-label',heading.textContent);
    let html=isList?(catalogue(cfg,states,snapshots,unit,visible,this.stars.saved)||
      '<p class="note">'+(this.tab==='saved'&&!this.stars.saved.size?'点设备旁的星标，收藏到这台屏幕。':'没有匹配的设备，试试其他关键词或「全部」。')+'</p>'):details(d,states,snapshots[selected],unit);
    if(measures)html=climateList(measures);
    else if(isList&&this.tab==='all'&&!this.search.value){
      const keys=['亮着的灯','风扇','温度','湿度'].filter(x=>x==='亮着的灯'?this.rows.some(r=>r.isLamp):
        x==='风扇'?this.rows.some(r=>r.type==='fan'):cfg.rooms.some(r=>r[x==='温度'?'temperature':'humidity']));
      if(keys.length)html='<div class="quick">'+keys.map(k=>`<button data-query="${k}">${k}</button>`).join('')+'</div>'+html;
    }
    if(!this.ready || !cfg.control)html=`<p class="note">${this.ready?'只读预览，控制已停用。':'连接已断开，等待同步。'}</p>`+html;
    const pending=isList?[]:[d.entity,d.lamp].filter(k=>this.pending.has(k));
    const key=html+JSON.stringify(pending.map(id=>{
      const e=this.pending.get(id);return [id,e.op,e.target,...e.queue,...[...e.waiting.entries()].map(([k,x])=>[k,x.target])];
    }));
    if(this.lastDetail===key)return;
    this.lastDetail=key;
    const top=this.content.scrollTop;
    this.content.innerHTML=html;
    for(const section of all(this.content,'section[data-entity]')){
      const id=section.dataset.entity,entry=this.pending.get(id);
      const sliding=['opening','closing'].includes(states[id]?.state);
      for(const el of all(section,'button,input')){
        const op=el.dataset.op,goal=desired(entry,op);
        if(!cfg.control||!this.ready||!canSend(entry,op)||(sliding&&op!=='stop'))el.disabled=true;
        if(goal==null)continue;
        if(el.type==='range'){
          el.value=String(goal);
          const o=by(el.parentElement,'output'),a=el.dataset.report,unit=el.dataset.unit;
          o.textContent=(a&&Number(a)!==goal?a+unit+' → ':'')+'设为 '+goal+unit;
          el.setAttribute('aria-valuetext',o.textContent);
        } else if(op==='temperature'){
          const cap=states[id].attributes,dir=el.getAttribute('aria-label')==='升温'?1:-1;
          const next=+(goal+dir*(cap.target_temp_step||1)).toFixed(2);
          el.dataset.value=String(next);
          el.disabled=!(this.ready&&cfg.control&&canSend(entry,op)&&next>=cap.min_temp&&next<=cap.max_temp);
          by(section,'.thermo strong').firstChild.nodeValue=String(goal);
          by(section,'.thermo small').textContent='设为 · 原设定 '+cap.temperature+unit;
        } else if(op==='speed')el.classList.toggle('requested',Number(el.dataset.value)===goal);
      }
      if(entry){
        const msg=document.createElement('small');msg.setAttribute('role','status');msg.className='response';
        msg.textContent=entry.queue.size?'已记住最新调节':'等待设备回报…';section.append(msg);
      }
    }
    all(this.content,'input[type=range]').forEach(paint);
    this.content.scrollTop=top;
  }
  send(id,op,value){
    if(!this.live||document.hidden)return;
    return this.feedback.send(id,op,value);
  }
  note(text){
    const el=by(this.app,'.notice');el.textContent=text;el.hidden=false;
    clearTimeout(this.noteTimer);this.noteTimer=setTimeout(()=>el.hidden=true,3200);
  }
}
if(!customElements.get('fangcun-card'))customElements.define('fangcun-card',FangcunCard);
