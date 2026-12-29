// A resolved service call is a transport receipt. Display only reported state.
// One queue per entity. Only absolute targets may replace one another.
import {available,command,coverFeedback,domain,isOnline} from './model.js';

const continuous=new Set(['speed','brightness','kelvin','temperature']);
export const adjustable=op=>continuous.has(op);
const moving=s=>s==='opening'||s==='closing';
const near=(a,b,t=0)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=t;
export function matches(state,op,value) {
  if(!isOnline(state))return false;
  const a=state.attributes||{},v=state.state;
  switch(op){
    case 'brightness':return v==='on'&&Number.isFinite(a.brightness)&&near(Math.round(a.brightness*100/255),value);
    case 'kelvin':return v==='on'&&near(a.color_temp_kelvin,value,Math.max(1,value*value/2e6));
    case 'speed':return v==='on'&&near(a.percentage,value,.51);
    case 'temperature':return v!=='off'&&near(a.temperature,value,1e-4);
    case 'swing':return v==='on'&&a.oscillating===value;
    case 'mode':return v===value;
    case 'fanmode':return v!=='off'&&a.fan_mode===value;
    case 'position':return !moving(v)&&near(coverFeedback(state).position,value);
    case 'open':return v==='open'&&(!Number.isFinite(a.current_position)||a.current_position===100);
    case 'close':return v==='closed';
    case 'stop':return v==='closed'||v==='open';
    case 'power':return value==='running'?v!=='off':v===value;
    default:return false;
  }
}
export function canSend(entry,op) {
  if(!entry)return true;
  if(op==='stop')return entry.op!=='stop';
  return adjustable(op)&&adjustable(entry.op);
}
export function desired(entry,op) {
  return entry?.queue.get(op)??entry?.waiting.get(op)?.target??(entry?.op===op ? entry.target:undefined);
}
const expected=(id,op,v,service)=>{
  if(op!=='power')return v;
  if(service==='turn_off'||service==='set_hvac_mode')return 'off';
  return domain(id)==='climate'?'running':'on';
};

// Delays and timers are injectable so tests never have to wait for hardware.
export class Feedback {
  constructor(config,read,render,warn,clock=globalThis){
    this.cfg=config;this.read=read;this.render=render;this.warn=warn;
    this.clock=clock;this.entries=new Map();
  }
  active(id,e){return this.entries.get(id)===e;}
  remove(id){
    const e=this.entries.get(id);if(!e)return;
    this.clock.clearTimeout(e.timer);this.clock.clearTimeout(e.drain);
    this.entries.delete(id);
  }
  reset(){for(const id of this.entries.keys())this.remove(id);}
  pause(){
    let dropped=false;
    for(const [id,e] of this.entries){
      dropped ||= e.queue.size>0;
      e.queue.clear();this.clock.clearTimeout(e.drain);e.drain=null;
      // Once the queued value is dropped, the first acknowledged command
      // should no longer lock the card until a further HA event arrives.
      if(e.matched&&e.receipt)this.remove(id);
    }
    if(dropped){this.render();this.warn('已取消尚未发送的调节');}
  }
  observe(){
    const h=this.read();
    if(!available(h)){this.reset();return;}
    for(const [id,e] of this.entries){
      const state=h.states?.[id];
      if(!isOnline(state)){this.remove(id);continue;}
      // An unrelated attribute change is not an acknowledgement.
      for(const [op,{target,before}] of e.waiting) {
        if(state===before||!matches(state,op,target))continue;
        if(op==='stop'&&!moving(before?.state)&&state.state===before?.state&&
          state.attributes?.current_position===before?.attributes?.current_position)continue;
        e.waiting.delete(op);
      }
      e.matched=e.waiting.size===0;
      this.settle(id,e);
    }
  }
  settle(id,e){
    if(!this.active(id,e)||!e.receipt)return;
    if(e.queue.size){
      if(e.drain!=null)return;
      e.drain=this.clock.setTimeout(()=>{
        e.drain=null;
        if(!this.active(id,e)||!e.queue.size)return;
        const [[op,value]]=e.queue;e.queue.delete(op);
        // Send even when the older state still matches this last target.
        this.remove(id);this.send(id,op,value,e.queue,e.waiting);
      },165);
    }else if(e.matched){this.remove(id);this.render();}
  }
  send(id,op,value,queue=null,waiting=new Map()){
    const prev=this.entries.get(id);
    if(!canSend(prev,op))return;
    const h=this.read();
    let args;
    try{args=command(this.cfg,h,id,op,value);}
    catch(err){this.render();this.warn(err.message);return;}
    if(prev&&op!=='stop'){
      if(op===prev.op&&value===prev.target)prev.queue.delete(op);
      else prev.queue.set(op,value);
      this.settle(id,prev);this.render();return;
    }
    const before=h.states[id],target=expected(id,op,value,args[1]);
    if(!prev&&!queue&&op!=='stop'&&matches(before,op,target)){this.render();return;}
    if(prev)this.remove(id); // Stop can interrupt a cover immediately.
    waiting.set(op,{target,before});
    const e={op,target,waiting,receipt:false,matched:false,queue:queue||new Map()};
    this.entries.set(id,e);this.render();
    const fail=text=>{
      if(!this.active(id,e))return;
      this.remove(id);this.render();this.warn(text);
    };
    const travel=domain(id)==='cover'&&op!=='stop';
    e.timer=this.clock.setTimeout(()=>{
      if(e.matched&&!e.queue.size){this.remove(id);this.render();return;}
      fail(e.receipt?'已发送，设备还没有确认目标。请核对状态。':'连接响应较慢，请先检查设备状态。');
    },travel?55000:11000);
    const reject=()=>fail('操作没有成功，请检查设备和权限。');
    try {
      Promise.resolve(h.callService(...args)).then(()=>{
        if(!this.active(id,e))return;
        e.receipt=true;this.settle(id,e);
      },reject);
    }catch{reject();}
  }
}
