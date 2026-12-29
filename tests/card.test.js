import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initial,simulator} from '../demo/states.js';
import {parseConfig, command, coverFeedback, snapshot, daylight, capabilities} from '../card/model.js';
import {fanVisualSpeed} from '../card/fan.js';
import {details,shell,catalogue,environment,ownsScreen} from '../card/controls.js';

test('screen ownership follows the immediate shadow tree and ignores sibling cards',()=>{
  const outer={},doc={fullscreenElement:outer},root={fullscreenElement:null};
  const a={getRootNode:()=>root,ownerDocument:doc};
  const b={getRootNode:()=>root,ownerDocument:doc};
  assert(!ownsScreen(a));
  root.fullscreenElement=a;
  assert(ownsScreen(a));assert(!ownsScreen(b));
  root.fullscreenElement=b;
  assert(!ownsScreen(a));assert(ownsScreen(b));
  root.fullscreenElement=null;
  assert(!ownsScreen(b));
  const standalone={getRootNode:()=>doc,ownerDocument:doc};
  doc.fullscreenElement=standalone;
  assert(ownsScreen(standalone));assert(!ownsScreen(a));
  assert(ownsScreen({getRootNode:()=>({}),ownerDocument:doc,matches:q=>q===':fullscreen'}));
  assert(!ownsScreen({getRootNode:()=>({}),ownerDocument:doc,matches:()=>{throw Error('unsupported')}}));
});

const load=()=>JSON.parse(readFileSync(new URL('../demo/loft.json',import.meta.url)));
const cfg=parseConfig(load());
const id=i=>cfg.devices[i].entity;
const online=()=>({states:initial()});
const go=(i,action,value,h=online())=>command(cfg,h,id(i),action,value);
const change=(fn)=>{const c=load();fn(c);return ()=>parseConfig(c);};
const speed=(percentage,percentage_step)=>fanVisualSpeed({state:'on',attributes:{percentage,percentage_step}}).tier;

test('enables controls only with an explicit boolean and a bound entity',()=>{
  for(const control of [false,undefined,'true',1]){
    const readOnly=parseConfig({...load(),control});
    assert.equal(readOnly.control,false);
    assert.throws(()=>command(readOnly,online(),id(0),'power'));
  }
  assert.throws(()=>command(cfg,online(),'switch.unbound','power'));
  assert.throws(()=>command(cfg,online(),'lock.demo','power'));
  assert.throws(()=>command(cfg,online(),undefined,'power'));
});
test('rejects invalid geometry and collisions before mounting',()=>{
  for(const mutate of [
    c=>c.rooms[1].rect[0]=1,c=>c.rooms[0].rect[2]=NaN,c=>c.devices[0].at=[0,1.3],
    c=>c.devices[0].room='invalid',c=>c.rooms[0].id='invalid id',c=>c.devices[1].entity=id(0),
    c=>c.devices[0].entity='script.test',c=>c.devices[0].lamp='light.another',
    c=>c.devices[0].sheer=true,c=>c.rooms[0].humidity='switch.demo',c=>c.devices[0].entity=['light.a']
  ])assert.throws(change(mutate));
});
test('stop missing or disconnected endpoints even with stale state',()=>{
  const h=online();
  for(const st of [undefined,{state:'unknown'},{state:'unavailable'}]){
    h.states[id(0)]=st; assert.throws(()=>go(0,'power',undefined,h));
  }
  for(const down of [{...online(),connected:false},{...online(),connection:{connected:false}}])
    assert.throws(()=>go(0,'power',undefined,down));
});
test('lamp switching, kelvin and dimming use typed service parameters',()=>{
  assert.deepEqual(go(0,'power'),['light','turn_off',{entity_id:id(0)}]);
  assert.equal(go(0,'kelvin',3300)[2].color_temp_kelvin,3300);
  assert.equal(go(0,'brightness',65)[2].brightness_pct,65);
  for(const invalid of [-1,0,101,'50',Infinity,NaN,null])assert.throws(()=>go(0,'brightness',invalid));
  assert.throws(()=>go(0,'kelvin',1000));assert.throws(()=>go(0,'turn_on'));
  const conf=load();conf.devices[0].entity='switch.demo_bulb';
  const sw={states:{'switch.demo_bulb':{state:'off',attributes:{}}}};
  assert.equal(command(parseConfig(conf),sw,'switch.demo_bulb','power')[1],'turn_on');
  assert.throws(()=>command(parseConfig(conf),sw,'switch.demo_bulb','brightness',40));
});
test('fan tiers cover continuous percentages and six positions',()=>{
  assert.deepEqual([0,1,30,31,60,61,100].map(v=>speed(v,1)),[0,1,1,2,2,3,3]);
  assert.deepEqual([17,33,50,67,83,100].map(v=>speed(v,100/6)),[1,1,2,2,3,3]);
  for(let n=1;n<=6;n++)assert.equal(fanVisualSpeed({state:'on'},{state:String(n),attributes:{max:6,step:1}}).tier,Math.ceil(n/2));
  assert.equal(fanVisualSpeed({state:'unavailable',attributes:{percentage:90}}).tier,0);
  assert.equal(go(4,'speed',67)[2].percentage,67);
});
test('combined device shows both controls and has independent targets',()=>{
  const h=online(),d=cfg.devices[4];
  const html=details(d,h.states,snapshot(d,h.states,new Map()),'°C');
  assert.ok(html.includes('照明') && html.includes('风扇') && html.includes('6 档'));
  assert.equal(command(cfg,h,d.lamp,'power')[1],'turn_on');
  assert.equal(go(4,'power')[1],'turn_off');
});
test('closed beats stale feedback, unknown is never displayed as open',()=>{
  assert.deepEqual(coverFeedback({state:'closed',attributes:{current_position:100}},70),{position:0,live:true});
  assert.deepEqual(coverFeedback({state:'open'}),{position:null,live:false});
  assert.deepEqual(coverFeedback({state:'unavailable',attributes:{current_position:100}},24),{position:24,live:false});
  for(const v of [null,'',120,-1,NaN])assert.equal(coverFeedback({state:'open',attributes:{current_position:v}}).position,null);
  const c=new Map(),d=cfg.devices[2],states=initial();
  assert.equal(snapshot(d,states,c).cover.position,67);
  assert.deepEqual(snapshot(d,{},c).cover,{position:67,live:false});
  assert.ok(details(d,{},snapshot(d,{},c),'°C').includes('上次回报 67%'));
});
test('cover feature flags and device class block unsupported operations',()=>{
  assert.equal(go(2,'position',33)[2].position,33);
  for(const op of ['open','stop','close'])assert.equal(go(2,op)[1],op+'_cover');
  const h=online(); h.states[id(2)].attributes.supported_features=3;
  assert.throws(()=>go(2,'position',40,h));assert.throws(()=>go(2,'stop',undefined,h));
  h.states[id(2)].attributes.device_class='garage';
  assert.throws(()=>go(2,'open',undefined,h));
  assert.throws(()=>go(2,'position',101));
});
test('AC power, modes, temperatures and effect follow feedback',()=>{
  const h=online(),s=h.states[id(3)];
  assert.equal(go(3,'power')[1],'turn_off');
  assert.equal(go(3,'mode','dry')[2].hvac_mode,'dry');
  assert.equal(go(3,'fanmode','low')[2].fan_mode,'low');
  assert.equal(go(3,'temperature',20.5)[2].temperature,20.5);
  assert.throws(()=>go(3,'mode','custom'));assert.throws(()=>go(3,'temperature',50));
  s.state='off';assert.equal(go(3,'power',undefined,h)[1],'turn_on');
  for(const mode of ['fan_only','dry','off']){
    s.state=mode;assert.equal(capabilities(s).target,false);
  }
  s.state='heat';s.attributes.hvac_action='idle';
  assert.equal(snapshot(cfg.devices[3],h.states,new Map()).air,null);
  s.attributes.hvac_action='heating';assert.equal(snapshot(cfg.devices[3],h.states,new Map()).air,'heat');
});
test('manual light scenes override the automatic solar source',()=>{
  const sun={state:'above_horizon',attributes:{elevation:3}};
  assert.equal(daylight('night',sun,12),0);
  assert.equal(daylight('day',{},1),1);
  assert.equal(daylight('auto',sun,1),.5);
  assert.equal(daylight('auto',null,12),1);
  assert.equal(daylight('auto',null,22),0);
  assert.equal(daylight('auto',{state:'below_horizon'},12),0);
});
test('configuration and live text remain inert in HTML',()=>{
  const c=load(), html='<img src=x onerror=alert(0)>';
  c.title=html;c.rooms[0].name=html;c.devices[0].name=html;
  const states=initial();states[id(0)].state=html;
  const snapshots=c.devices.map(d=>snapshot(d,states,new Map()));
  for(const markup of [shell(c),catalogue(c,states,snapshots,'°C'),environment(c.rooms[0],states)])
    assert.ok(!markup.includes('<img') && markup.includes('&lt;img'));
});
test('the demo changes only its own state',async()=>{
  const card={};const stop=simulator(card);
  await card.hass.callService(...go(0,'power'));assert.equal(card.hass.states[id(0)].state,'off');
  assert.equal(initial()[id(0)].state,'on');
  await assert.rejects(()=>card.hass.callService('light','turn_on',{entity_id:'light.unbound'}));
  stop();
});

test('air stays inside the occupied room even for corner outlets and end segments',async()=>{
  const {Group,Vector3}=await import('../card/vendor/three.module.js');
  const {Diorama}=await import('../card/scene.js');
  const {buildDevice}=await import('../card/objects.js');
  const v=new Vector3();
  for(const [w,d] of [[3.8,3.5],[1,1],[5,1.3],[1.35,5]])for(const at of [[.96,.57],[.02,.08],[.09,.01],[.9,.99],[.5,.05],[.5,.5]]){
    const p=new Group();
    const device=buildDevice({p,w,d},{entity:'climate.demo_corner',at});
    p.updateMatrixWorld(true);
    const arr=device.wind.geometry.attributes.position;
    for(const mode of ['cool','heat','dry','fan_only','auto'])for(let n=0;n<80;n++){
      Diorama.prototype.air(device,mode,n*.09);
      for(let i=0;i<arr.count;i++){
        v.fromBufferAttribute(arr,i).applyMatrix4(device.wind.matrixWorld);
        if(!(v.x>=.069&&v.z>=.069&&v.x<=w-.069&&v.z<=d-.069&&v.y>0&&v.y<2.61))
          assert.fail(JSON.stringify({w,d,at,mode,n,i,x:v.x,y:v.y,z:v.z}));
      }
    }
  }
});
