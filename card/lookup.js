// Search never generates an action. Use only mapped names and state already in the card.
import {domain,isOnline} from './model.js';

const strip = s => String(s ?? '').normalize('NFKC').toLowerCase()
  .replace(/[\s·,，。、?!！？的_\-\/]/g,'');
const terms = {
  fan:['风扇','电扇','fan'], light:['灯','照明','light'], cover:['窗帘','帘','cover','curtain'],
  climate:['空调','冷气','空调器','climate','aircon']
};
// Short room ids such as a or ac are useful. Do not consume them inside fan or curtain.
const roomMatch=(name,q)=>{
  if(!name)return false;
  if(!/^[a-z0-9]+$/.test(name))return q.includes(name);
  for(let i=q.indexOf(name);i>=0;i=q.indexOf(name,i+1)){
    if(!/[a-z0-9]/.test(q[i-1]||'')&&!/[a-z0-9]/.test(q[i+name.length]||''))return true;
  }
  return false;
};
const inRoom = (names,text) => names.some(v=>v&&text.includes(v));
const aliases = (d,states) => [d.name,...(d.aliases||[]),states[d.entity]?.attributes?.friendly_name,
  d.lamp && states[d.lamp]?.attributes?.friendly_name].filter(Boolean).map(strip);

export function lookupRows(cfg,states,snapshots) {
  const rooms=new Map(cfg.rooms.map(r=>[r.id,r]));
  return cfg.devices.map((d,i)=>{
    const room=rooms.get(d.room), s=snapshots[i], kind=domain(d.entity);
    const type=kind==='switch'?'light':kind;
    const main=states[d.entity], lamp=d.lamp ? states[d.lamp] : type==='light'?main:null;
    const lampKnown=isOnline(lamp)&&['on','off'].includes(lamp.state);
    const isLamp=type==='light'||!!d.lamp;
    const motor=type==='fan', cover=type==='cover', ac=type==='climate';
    const lit=lampKnown&&lamp.state==='on';
    const moving=cover&&['opening','closing'].includes(s.state);
    const running=s.online&&(motor?s.state==='on':ac?s.state!=='off':cover?moving:lit);
    const opened=cover&&s.online&&s.state==='open'&&!s.cover.conflict;
    const issue=!s.online || (isLamp&&!lampKnown) || !!s.cover?.conflict;
    const labels=aliases(d,states);
    const space=[room.name,...(room.aliases||[]),room.id].map(strip);
    const details=[...(terms[type]||[]),...labels,...space];
    if(d.lamp)details.push(...terms.light,'风扇灯','吊扇灯');
    if(motor)details.push(d.lamp?'吊扇':'落地扇','扇叶');
    if(cover)details.push(d.sheer?'纱帘':'窗帘');
    if(motor&&main?.attributes?.oscillating===true&&running)details.push('摇头');
    const airflow=s.air&&({cool:'制冷',heat:'制热',dry:'除湿',fan_only:'送风'}[s.air]||'自动');
    if(airflow)details.push(airflow,airflow==='除湿'?'抽湿':'');
    const presence=states[room.presence]?.state;
    if(states[room.presence]?.state==='on')details.push('有人');
    if(states[room.presence]?.state==='off')details.push('无人');
    return {i,d,room,labels,space,details,type,isLamp,lampKnown,lit,issue,active:lit||running,
      running,spinning:motor&&s.fan?.speed>0,opened,moving,presence,airflow,oscillating:s.oscillating,state:s.state,online:s.online,unavailable:!s.online||isLamp&&!lampKnown,
      unknown:!!s.cover?.conflict||main?.state==='unknown'||lamp?.state==='unknown'};
  });
}

function queryParts(value,rows) {
  let q=strip(value).replace(/有没有人|有没人/g,'有人').replace(/没有关|未关/g,'没关')
    .replace(/请帮我|帮我|帮忙|只看|找一下|我想看|有哪些|哪些房间|哪些|哪个房间|显示|找出|查找|有没有|看看|一下|现在|目前|所有|全部|设备|还有|那个|房间里|家里|有哪几台|有多少|吗$|呢$/g,'');
  const room=[...new Set(rows.flatMap(r=>r.space))].filter(s=>roomMatch(s,q))
    .sort((a,b)=>b.length-a.length)[0];
  if(room)q=q.replace(room,'').replace(/^(区里|区|里)/,'');
  const present=/有人|无人|没人/.exec(q)?.[0];
  if(present)q=q.replace(present,'');
  const flow=/制冷|制热|送风|除湿|抽湿|摇头/.exec(q)?.[0];
  if(flow)q=q.replace(flow,'').replace(/正在|在|模式/g,'');
  const rotation=/扇.*(?:转|停)|(?:在转|转着|转动|停转|没转|不转).*扇/.test(q);
  if(rotation) {
    q=q.replace(/没在转|不转了|没转|停转|停止转动|没有转|不转/g,'关闭').replace(/还在转|正在转|在转|转动|转着/g,'开启');
  }
  let state='';
  for(const [id,pattern] of [
    ['unknown',/状态未知|未知/],['issue',/待同步|未同步|异常|离线|掉线|不在线|不可用/],
    ['online',/在线/],['opening',/正在打开|正在拉开|打开中|拉开中/],
    ['closing',/正在关闭|正在合上|关闭中|合上中/],['moving',/正在动|移动中|开合中/],
    ['unlit',/没亮|不亮|熄灭/],['lit',/还亮着|亮着|还亮|亮了|亮$/],
    ['active',/没关好|没关/],
    ['inactive',/没开|未开|没在用|关着|关闭|关了|合上|已关|关好|停了/],
    ['active',/开启|开着|打开|开了|已开|运行中|在用|运行/]
  ]) {
    if(pattern.test(q)){state=id;q=q.replace(pattern,'');break;}
  }
  q=q.replace(/^(还|在|有|是|着)+/,'').replace(/(有|着|中|了|是|还|正在|在)+$/,'');
  if(q==='房间')q='';
  const explicitLamp=/照明|灯|light/.test(q);
  const explicitFan=/风扇|吊扇|循环扇|电扇|fan/.test(q)&&!explicitLamp;
  return {room,state,q,explicitLamp,explicitFan,flow,present,rotation};
}

export function filterRows(rows,query='',tab='all',stars=new Set()) {
  const {room,state,q,explicitLamp,explicitFan,flow,present,rotation}=queryParts(query,rows);
  return rows.filter(r=>{
    if(room&&!r.space.includes(room))return false;
    if(tab==='saved'&&!stars.has(r.d.entity) || tab==='active'&&!r.active || tab==='issue'&&!r.issue)return false;
    if(present&&r.presence!==(present==='有人'?'on':'off'))return false;
    if(flow&&(flow==='摇头'?!r.oscillating:r.airflow!==(flow==='抽湿'?'除湿':flow)))return false;
    if(q&&!r.details.some(x=>x.includes(q)))return false;
    if(explicitLamp&&!r.isLamp || explicitFan&&r.type!=='fan')return false;
    if(!state)return true;
    if(state==='issue')return r.issue;
    if(state==='unknown')return r.unknown;
    if(state==='online')return !r.issue;
    if(state==='lit')return r.lit;
    if(state==='unlit')return r.lampKnown&&!r.lit;
    if(state==='opening'||state==='closing')return r.type==='cover'&&r.state===state;
    if(state==='moving')return r.moving;
    if(rotation)return r.type==='fan'&&r.online&&r.spinning===(state==='active');
    if(explicitLamp)return r.lampKnown&&r.lit===(state==='active');
    if(r.type==='cover')return state==='inactive'?r.state==='closed':r.opened;
    if(explicitFan)return r.online&&r.running===(state==='active');
    return state==='active'?r.active:!r.issue&&!r.active;
  }).sort((a,b)=>score(b)-score(a)||a.i-b.i);
  function score(r){return q&&r.labels.includes(q)?3:q&&inRoom([q],r.labels[0])?1:0;}
}

// Names, room geometry and live states never enter storage. A new device list
// gets a distinct namespace. Preference loss in private browsing is harmless.
export function favorites(cfg,simulation) {
  const ids=cfg.devices.map(d=>d.entity);
  let scope=2166136261;
  for(const ch of ids.join('|'))scope=Math.imul(scope^ch.charCodeAt(0),16777619);
  const key='fangcun.star.2.'+(simulation?'demo.':'card.')+(scope>>>0).toString(36);
  const saved=new Set();
  try{
    const list=JSON.parse(localStorage.getItem(key)||'[]');
    if(Array.isArray(list))for(const i of list)if(Number.isInteger(i)&&i>=0&&i<ids.length)saved.add(ids[i]);
  }catch{}
  return {saved,toggle(id){
    if(!ids.includes(id))return false;
    if(saved.has(id))saved.delete(id);else saved.add(id);
    try{localStorage.setItem(key,JSON.stringify([...saved].map(item=>ids.indexOf(item))));return true;}catch{return false;}
  }};
}

// Return null for ordinary device queries. Do not rank a set point as a room reading.
export function measurement(s,key) {
  if(!isOnline(s)||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s.state.trim()))return null;
  const value=Number(s.state);
  if(!Number.isFinite(value))return null;
  const u=String(s.attributes?.unit_of_measurement||'').normalize('NFKC').toUpperCase();
  if(key==='humidity')return u==='%'&&value>=0&&value<=100?{value,unit:'%',order:value}:null;
  if(!['°C','°F'].includes(u))return null;
  const order=u==='°F'?(value-32)*5/9:value;
  return order>=-90&&order<=100?{value,unit:u,order}:null;
}
export function readings(cfg,states,query){
  const q=strip(query), key=/温度|室温|最冷|最热|最暖|最凉/.test(q)?'temperature':
    /湿度|最潮|最湿|最干/.test(q)?'humidity':null;
  if(!key)return null;
  const names=r=>[r.name,...(r.aliases||[]),r.id].map(strip);
  const room=cfg.rooms.flatMap(names).filter(s=>roomMatch(s,q)).sort((a,b)=>b.length-a.length)[0];
  const rest=(room?q.replace(room,''):q).replace(/查找|帮我|哪些|哪里|显示|现在|看一下|看看|家里|房间|屋子|区域|排行|排序|排名|哪个|最高|最低|最潮湿|最潮|最湿|最干燥|最干|最暖|最冷|最热|最凉快|最凉|温度|湿度|室温|是多少|多少|是|高低|列表|全部|最/g,'');
  if(rest)return null;
  const direction=/最低|最冷|最干|最凉/.test(q)?1:-1;
  const rows=cfg.rooms.flatMap(r=>{
    if(room&&!names(r).includes(room))return [];
    const m=measurement(states[r[key]],key);
    return m?[{room:r,...m}]:[];
  }).sort((a,b)=>direction*(a.order-b.order));
  return {key,rows,direction};
}
