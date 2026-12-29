import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {Feedback,canSend,desired,matches} from '../card/feedback.js';
import {initial,simulator} from '../demo/states.js';
import {parseConfig,command} from '../card/model.js';

const cfg=parseConfig(JSON.parse(readFileSync(new URL('../demo/loft.json',import.meta.url))));
const [lamp,fan,cover,ac]=cfg.devices.map(d=>d.entity);
const turn=()=>Promise.resolve();
function harness(){
  const timers=new Map(),calls=[],warnings=[];
  const clock={
    now:0,next:1,
    setTimeout(cb,ms){const id=this.next++;timers.set(id,{cb,at:this.now+ms});return id;},
    clearTimeout(id){timers.delete(id);},
    advance(ms){
      const end=this.now+ms;
      while(true){
        const task=[...timers].filter(([,x])=>x.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
        if(!task)break;
        timers.delete(task[0]);this.now=task[1].at;task[1].cb();
      }
      this.now=end;
    }
  };
  const h={states:initial(),connected:true,callService:(k,service,data)=>new Promise((resolve,reject)=>calls.push({service,data,resolve,reject}))};
  const f=new Feedback(cfg,()=>h,()=>{},text=>warnings.push(text),clock);
  const report=(id,state,attrs)=>{
    h.states[id]={state,attributes:{...h.states[id].attributes,...attrs}};
    f.observe();
  };
  return {f,h,calls,timers,clock,warnings,report};
}

test('rapid adjustments coalesce without losing the final target for either property',async()=>{
  const {f,clock,calls,warnings,report,timers}=harness();
  for(let n=1;n<100;n++){
    f.send(lamp,'brightness',n);f.send(lamp,'kelvin',2500+n);
  }
  assert.equal(calls.length,1);
  assert.equal(desired(f.entries.get(lamp),'brightness'),99);
  assert.equal(desired(f.entries.get(lamp),'kelvin'),2599);
  clock.advance(170);assert.equal(calls.length,1);
  calls[0].resolve();await turn();clock.advance(170);
  assert.equal(calls[1].data.color_temp_kelvin,2599);
  calls[1].resolve();await turn();clock.advance(170);
  assert.equal(calls[2].data.brightness_pct,99);
  calls[2].resolve();await turn();
  report(lamp,'on',{color_temp_kelvin:2599});
  assert.equal(f.entries.size,1);
  report(lamp,'on',{brightness:252});clock.advance(60000);
  assert.equal(f.entries.size,0);assert.equal(timers.size,0);
  assert.equal(warnings.length,0);
});
test('the last gesture may return to the pre-drag reading before a delayed reply',async()=>{
  const {f,clock,report,calls}=harness();
  f.send(lamp,'brightness',10);f.send(lamp,'brightness',79);
  calls[0].resolve();await turn();clock.advance(170);
  assert.equal(calls[1].data.brightness_pct,79);
  report(lamp,'on',{brightness:25});calls[1].resolve();await turn();
  assert(f.entries.has(lamp));report(lamp,'on',{brightness:202});assert(!f.entries.size);
});
test('a late completion cannot release a newer request; state may arrive first',async()=>{
  const {f,clock,calls,report,warnings}=harness();
  f.send(fan,'speed',27);clock.advance(12000);
  assert.equal(warnings.length,1);
  f.send(fan,'speed',44);report(fan,'on',{percentage:44});
  calls[0].reject();await turn();assert(f.entries.has(fan));assert.equal(warnings.length,1);
  calls[1].resolve();await turn();assert.equal(f.entries.size,0);
});
test('freshness is per measured property and off or unavailable never confirms speed',()=>{
  assert(matches({state:'on',attributes:{brightness:127}},'brightness',50));
  assert(!matches({state:'on',attributes:{brightness:null}},'brightness',1));
  assert(!matches({state:'off',attributes:{percentage:77}},'speed',77));
  assert(!matches({state:'unavailable',attributes:{current_position:55}},'position',55));
  assert(!matches({state:'open',attributes:{current_position:0}},'position',0));
  assert(!matches({state:'open',attributes:{current_position:52}},'open'));
  assert(matches({state:'closed',attributes:{current_position:100}},'position',0));
  assert(matches({state:'cool',attributes:{fan_mode:'low'}},'fanmode','low'));
  assert(!matches({state:'on',attributes:{oscillating:false}},'swing',true));
  assert(!matches({state:'off'},'mode','cool'));
});
test('a blind can be stopped mid-travel even while waiting for its first receipt',async()=>{
  const {f,h,report,calls,warnings,clock}=harness();
  f.send(cover,'close');f.send(cover,'open');
  report(cover,'closing',{current_position:59});
  assert.throws(()=>command(cfg,h,cover,'position',37));
  assert(canSend(f.entries.get(cover),'stop'));
  f.send(cover,'stop');f.send(cover,'stop');
  assert.deepEqual(calls.map(x=>x.service),['close_cover','stop_cover']);
  calls[0].reject();calls[1].resolve();await turn();
  report(cover,'open',{current_position:54});clock.advance(60000);
  assert(!f.entries.size&&!warnings.length);
});
test('no stale slider writes after tab suspend, reset, failed service or disconnect',async()=>{
  for(const mode of ['pause','reset','disconnect','reject','offline']){
    const {f,h,calls,clock,report}=harness();
    f.send(ac,'temperature',22);f.send(ac,'temperature',21.5);
    if(mode==='offline')report(ac,'unavailable');
    if(mode==='pause')f.pause();
    if(mode==='reset')f.reset();
    if(mode==='disconnect'){h.connected=false;f.observe();}
    mode==='reject'?calls[0].reject():calls[0].resolve();
    await turn();clock.advance(60000);
    assert.equal(calls.length,1,mode);assert(!f.entries.size);
  }
});
test('the simulator confirms real attribute names even on synchronous state delivery',async()=>{
  let f;
  const card={set hass(h){this.h=h;f?.observe();}};
  const stop=simulator(card);
  f=new Feedback(cfg,()=>card.h,()=>{},assert.fail);
  try{
    for(const a of [[lamp,'brightness',60],[lamp,'kelvin',4000],[fan,'power'],[fan,'swing',true],[ac,'temperature',23.5],[ac,'fanmode','high'],[ac,'mode','dry']]){
      f.send(...a);await turn();assert.equal(f.entries.size,0,a.join(' '));
    }
  } finally{stop();f.reset();}
});

test('suspending after a matched first target clears the busy state without replay',async()=>{
  const {f,calls,clock,report,warnings,timers}=harness();
  f.send(lamp,'brightness',40);f.send(lamp,'brightness',70);
  calls[0].resolve();await turn();report(lamp,'on',{brightness:102});
  f.pause();
  assert.equal(f.entries.size,0);
  assert.equal(timers.size,0);
  clock.advance(60000);
  assert.equal(calls.length,1);assert.equal(warnings.length,1);
});

test('one light can acknowledge brightness and tone in either order',async()=>{
  for(const first of ['brightness','kelvin']){
    const {f,calls,clock,report,warnings,timers}=harness();
    f.send(lamp,'brightness',60);f.send(lamp,'kelvin',4000);
    calls[0].resolve();await turn();clock.advance(170);calls[1].resolve();await turn();
    const b={brightness:153},k={color_temp_kelvin:4000};
    report(lamp,'on',first==='brightness'?b:k);
    assert(f.entries.has(lamp));assert.equal(f.entries.get(lamp).waiting.size,1);
    report(lamp,'on',first==='brightness'?k:b);
    assert.equal(f.entries.size,0);assert.equal(timers.size,0);
    clock.advance(60000);assert.equal(warnings.length,0);assert.equal(calls.length,2);
  }
});
