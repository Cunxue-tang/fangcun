import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initial} from '../demo/states.js';
import {filterRows,lookupRows,readings,measurement,favorites} from '../card/lookup.js';
import {snapshot,parseConfig} from '../card/model.js';
import {details,catalogue,environment,climateList} from '../card/controls.js';

const cfg=parseConfig(JSON.parse(readFileSync(new URL('../demo/loft.json',import.meta.url))));
const [light,fan,cover,ac,combo]=cfg.devices;
const snaps=s=>cfg.devices.map(d=>snapshot(d,s,new Map()));
const rows=s=>lookupRows(cfg,s,snaps(s));
const match=(q,s=initial(),tab='all',saved)=>filterRows(rows(s),q,tab,saved).map(v=>v.i);
test('room alias, synonyms, mixed questions and normalised words',()=>{
  for(const [q,list] of [
    ['书吧 主灯',[0]],['阅读角的照明',[0]],['找出创作区的风扇',[4]],['工作室空调',[3]],
    ['阅读区的ＦＡＮ',[1]],['工作区的空调正在制冷吗',[3]],['正在制冷的空调',[3]],
    ['开着的窗帘',[2]],['哪些帘是开着的',[2]],['正在拉开的窗帘',[]],
    ['有人',[0,1]],['有没有人在创作区',[]],['无人',[]],['哪些房间还有灯没关',[0]],
    ['只看关着的灯',[4]],['还亮着的灯',[0]],['风扇还在转吗',[4]],['还在转的风扇',[4]],
    ['停止转动的风扇',[1]],['落地风扇',[1]],['灯',[0,4]],['门禁',[]],
  ])assert.deepEqual(match(q),list,q);
});
test('a fan light has independent illumination and motor state',()=>{
  const s=initial();
  assert.deepEqual(match('开着的风扇灯',s),[]);
  assert.deepEqual(match('开着的风扇',s),[4]);
  Object.assign(s[combo.entity],{state:'off'});
  s[combo.lamp].state='on';
  assert.deepEqual(match('开着的风扇灯',s),[4]);
  assert.deepEqual(match('开着的风扇',s),[]);
  assert.deepEqual(match('风扇',s,'active'),[4]); // The device is in use via the light.
  s[combo.lamp].state='unavailable';
  assert.deepEqual(match('没开的灯',s),[]);
  assert.deepEqual(match('风扇灯',s,'issue'),[4]);
  assert.deepEqual(match('在线',s),[0,1,2,3]);
});
test('status filters differentiate unknown, stale, conflicting and moving',()=>{
  const s=initial();
  s[cover.entity].attributes.current_position=0;
  assert.deepEqual(match('待同步',s),[2]);
  assert.deepEqual(match('开着的窗帘',s),[]);
  s[cover.entity].state='opening';
  assert.deepEqual(match('开合中的窗帘',s),[2]);
  assert.deepEqual(match('正在拉开的窗帘',s),[2]);
  s[cover.entity].state='unavailable';
  s[fan.entity].state='unknown';
  delete s[ac.entity];
  assert.deepEqual(match('待同步',s),[1,2,3]);
  assert.deepEqual(match('状态未知',s),[1]);
  assert.deepEqual(match('房间',s,'saved',new Set([cover.entity])),[2]);
  assert.deepEqual(match('关着的窗帘',s),[]);
  const html=details(cover,s[cover.entity]?s:{},snaps(s)[2],'°C');
  assert(!html.includes('data-op='));
  assert(html.includes('开度未知'));
});
test('only measured temperatures are ranked, even with mixed units',()=>{
  const s=initial();
  s[cfg.rooms[0].temperature]={state:'73.4',attributes:{unit_of_measurement:'°F'}};
  assert.deepEqual(readings(cfg,s,'哪个房间最热').rows.map(r=>r.value),[26.5,73.4]);
  assert.equal(readings(cfg,s,'哪个房间最凉快').rows[0].value,73.4);
  assert.equal(readings(cfg,s,'工作区室温').rows.length,1);
  assert.equal(readings(cfg,s,'哪里最湿').rows[0].value,52);
  assert.equal(readings(cfg,s,'空调温度'),null);
  for(const v of ['unknown','unavailable','',null,'-1','121','Infinity']){
    const bad={state:v,attributes:{unit_of_measurement:'%'}};
    assert.equal(measurement(bad,'humidity'),null);
  }
  assert.equal(measurement({state:'24',attributes:{}},'temperature'),null);
  assert.equal(readings(cfg,{},'温度').rows.length,0);
  assert.equal(readings(cfg,s,'创作区湿度').rows.length,0);
});
test('arbitrary labels cannot inject markup into results, and preferences stay local',()=>{
  const store=new Map();
  const memory={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const orig=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  try{
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:memory});
    const s=initial(),d=structuredClone(cfg);
    d.rooms[0].name='<iframe src=x>';d.devices[0].name='"><img onerror=x>';
    assert(!catalogue(d,s,snaps(s),'°C').includes('<img'));
    assert(!climateList(readings(d,s,'温度')).includes('<iframe'));
    assert(!environment(d.rooms[0],s).includes('<iframe'));
    const a=favorites(d,true);assert(a.toggle(light.entity));
    assert(favorites(d,true).saved.has(light.entity));assert(!favorites(d,false).saved.size);
    assert.deepEqual(JSON.parse([...store.values()][0]),[0]);
    memory.setItem=()=>{throw Error('blocked')};
    assert.equal(a.toggle(fan.entity),false);assert(a.saved.has(fan.entity));
    assert.equal(a.toggle('light.not_in_map'),false);
  }finally{if(orig)Object.defineProperty(globalThis,'localStorage',orig);else delete globalThis.localStorage;}
});

test('negative phrases, a named motor and actual occupancy do not invert the filter',()=>{
  const s=initial();
  for(const [q,list] of [
    ['窗帘没关好',[2]],['有哪些没有关好的窗帘',[2]],['窗帘关好了吗',[]],
    ['有没有人在阅读区',[0,1]],['创作区有没有人',[]],['阅读区还有人在吗',[0,1]],
    ['风扇灯还在转吗',[4]],['扇叶在转吗',[4]],['风扇灯还亮着吗',[]],['哪些灯没有关',[0]]
  ])assert.deepEqual(match(q,s),list,q);
  s[cover.entity].state='closed';
  assert.deepEqual(match('没关好的窗帘',s),[]);
  assert.deepEqual(match('关好的窗帘',s),[2]);
  s[cover.entity].state='unavailable';
  assert.deepEqual(match('窗帘没关好',s),[]);
  s[combo.entity].attributes.percentage=0;
  assert.deepEqual(match('还在转的风扇灯',s),[]);
  assert.deepEqual(match('开着的风扇',s),[4]);
});

test('one-letter room identifiers do not consume English device keywords',()=>{
  const custom=structuredClone(cfg);
  custom.rooms[0].id='a';
  custom.devices[0].room=custom.devices[1].room='a';
  const s=initial(), table=lookupRows(custom,s,snaps(s));
  const ids=q=>filterRows(table,q).map(r=>r.i);
  assert.deepEqual(ids('fan'),[1,4]);
  assert.deepEqual(ids('climate'),[3]);
  assert.deepEqual(ids('A区的灯'),[0]);
  assert.deepEqual(ids('a'),[0,1]);
});

test('environmental search ignores malformed domestic readings and devices without a measurement',()=>{
  for(const state of ['0xff','0b11','', 'NaN','42 °C'])assert.equal(measurement({state,attributes:{unit_of_measurement:'°C'}},'temperature'),null);
  assert.deepEqual(readings(cfg,initial(),'哪个屋子最热').rows.map(r=>r.room.id),['atelier','lounge']);
  assert.deepEqual(readings(cfg,initial(),'哪个区域最潮湿').rows.map(r=>r.room.id),['lounge']);
});
