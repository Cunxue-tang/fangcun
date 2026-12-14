import {domain,isOnline,capabilities,escapeText as esc, modeName,clamp,hasFeature} from './model.js';

const paths = {
  day:'<circle cx="12" cy="12" r="4.3"/><path d="M12 1.5V4m0 16v2.5M1.5 12H4m16 0h2.5M4.6 4.6l1.8 1.8m11.2 11.2 1.8 1.8m0-14.8-1.8 1.8M6.4 17.6l-1.8 1.8"/>',
  night:'<path d="M20.9 14.6A9.2 9.2 0 1 1 9.36 3.1a8.6 8.6 0 0 0 11.54 11.5Z"/>',
  clean:'<path d="M10 3c.9 6.8 2.2 8.2 9 9-6.8.8-8.1 2.2-9 9-.9-6.8-2.2-8.2-9-9 6.8-.8 8.1-2.2 9-9ZM19 2v5m-2.5-2.5h5"/>',
  plan:'<path d="M3 4h18v16H3zM11 4v9h5m-5 7v-2m-8-7h4"/>',
  orbit:'<path d="m2 8 10-5 10 5-10 5L2 8Zm0 4 10 5 10-5M2 16l10 5 10-5"/>',
  list:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>', minus:'<path d="M6 12h12"/>', plus:'<path d="M6 12h12M12 6v12"/>',
  full:'<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
  cover:'<path d="M2 4h20M4 4v16l6-3V4m10 0v16l-6-3V4M7 4v8m10-8v8"/>',
  light:'<path d="M9 17c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8H9Zm0 2.5h6M11 22h2"/>',
  fan:'<circle cx="12" cy="12" r="2"/><path d="M10.4 10.7C4 2.5 15 .2 15 5.2c0 2.5-2 2.3-2.1 5M14 11.4c10.3-1.4 6.9 9 2.5 6.5-2.2-1.3-.9-3-3.1-4.3M11.5 14c-4 9.6-11.4 1.4-7-1.1 2.1-1.3 2.9.6 5.4-.7"/>',
  climate:'<rect x="2" y="4" width="20" height="11" rx="3"/><path d="M6 11h12M7 18v2m5-2v4m5-4v2"/>'
};
export const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths[key] || paths.light}</svg>`;
const num = n=>Number.isFinite(n) ? String(+n.toFixed(2)) : '—';
const disabled=off => off?'disabled':'';
const choice=(op,text,v,selected=false,off=false)=>`<button data-op="${op}" ${v===undefined?'':`data-value="${esc(v)}"`} ${disabled(off)} class="${selected?'selected':''}">${esc(text)}</button>`;
function slider(op,label,v,min,max,unit,step=1) {
  const valid=typeof v==='number' && Number.isFinite(v);
  return `<label><span class="track"><span>${label}</span><output>${valid?num(v)+unit:'未回报'}</output></span>
   <input type="range" min="${min}" max="${max}" step="${step}" value="${valid?v:min}" data-op="${op}" data-unit="${unit}" aria-label="${label}"></label>`;
}
export function statusText(s,snapshot,unit='°C') {
  if(!isOnline(s))return s?.state==='unknown'?'状态未知':'暂不可用';
  const base=modeName(s.state);
  if(snapshot?.cover?.live)return base+' · '+snapshot.cover.position+'%';
  if(snapshot?.fan?.tier)return base+' · '+['','慢','中','快'][snapshot.fan.tier];
  if(snapshot?.air && Number.isFinite(s.attributes?.temperature))return base+' · '+num(s.attributes.temperature)+unit;
  return base;
}
function panel(s,entity,snapshot,unit,subhead) {
  const k=domain(entity), a=s?.attributes||{}, cap=capabilities(s);
  const title=subhead ? `<b>${subhead}</b> · ` : '';
  let note='';
  if(k==='cover' && !snapshot.cover.live){
    const val=snapshot.cover.position;
    note=`<small>${val==null?'开度未知，半开仅供示意。':'上次回报 '+val+'%，等待新开度。'}</small>`;
  }
  if(!isOnline(s))return `<section><div class="warn">${title}${!s?'未收到状态':s.state==='unknown'?'状态未知':'暂时离线'}</div>${note}</section>`;
  const on=s.state==='on',power=choice('power',on?'关闭':'开启',undefined,on);
  let body='',primary='', status=esc(statusText(s,snapshot,unit));
  if(k==='light'||k==='switch') {
    primary=power;
    if(k==='light' && cap.brightness)
      body+=slider('brightness','亮度',Number.isFinite(a.brightness)?Math.round(a.brightness*100/255):null,1,100,'%');
    if(k==='light' && cap.kelvin)body+=slider('kelvin','色温',a.color_temp_kelvin,a.min_color_temp_kelvin,a.max_color_temp_kelvin,' K');
  }
  if(k==='cover'){
    if(![null,undefined,'curtain','shade','shutter','blind'].includes(a.device_class))
      return '<section>已停用非窗帘类控制。</section>';
    const controls=[['open','打开'],['stop','暂停'],['close','关闭']].filter(([op])=>cap[op]);
    if(controls.length)body=`<div class="grid">${controls.map(([op,t])=>choice(op,t)).join('')}</div>`;
    if(cap.position)body+=slider('position','打开比例',snapshot.cover.live?snapshot.cover.position:null,0,100,'%');
    if(!body)body='<small>设备没有报告支持的窗帘动作。</small>';
  }
  if(k==='fan'){
    primary=power;
    if(cap.speed){
      const step=Number(a.percentage_step),levels=Math.round(100/step);
      if(levels>=2 && levels<=8 && Math.abs(100/step-levels)<.02) {
        const speeds=Array.from({length:levels},(_,i)=>choice('speed',(i+1)+' 档',Math.round((i+1)*100/levels),on && Math.round(a.percentage/step)===i+1));
        body=`<div><h3>风速</h3><div class="grid">${speeds.join('')}</div></div>`;
      } else body=slider('speed','风速',a.percentage,1,100,'%');
    }
  }
  if(k==='climate') {
    const off=s.state==='off';
    if(off?hasFeature(s,256):hasFeature(s,128)||cap.modes.includes('off'))primary=choice('power',off?'开启空调':'关闭空调',undefined,!off);
    if(cap.target){
      const step=(dir)=>`<button data-op="temperature" aria-label="${dir>0?'升温':'降温'}" data-value="${num(clamp(a.temperature+dir*cap.step,a.min_temp,a.max_temp))}" ${disabled(dir>0?a.temperature>=a.max_temp:a.temperature<=a.min_temp)}>${icon(dir>0?'plus':'minus')}</button>`;
      body+=`<div class="thermo"><small>设定温度</small><div class="slot">${step(-1)}<strong>${num(a.temperature)}<sup>${esc(unit)}</sup></strong>${step(1)}</div><small>室内 ${num(a.current_temperature)}${esc(unit)}</small></div>`;
    } else if(Number.isFinite(a.current_temperature))body+=`<small>室内 ${num(a.current_temperature)}${esc(unit)}</small>`;
    for(const [op,title,values,current] of [['mode','模式',cap.modes.filter(m=>m!=='off'),s.state],['fanmode','风速',cap.fans,a.fan_mode]]){
      if(values.length)body+=`<div><h3>${title}</h3><div class="grid">${values.map(v=>choice(op,modeName(v),v,v===current)).join('')}</div></div>`;
    }
  }
  return `<section data-entity="${esc(entity)}"><div class="row"><span>${title}${status}</span>${primary}</div>${note}${body}</section>`;
}

export function details(d,states,snapshot,unit){
  const light=d.lamp?panel(states[d.lamp],d.lamp,{},unit,'照明'):'';
  return light+panel(states[d.entity],d.entity,snapshot,unit,d.lamp?'风扇':'');
}

export function catalogue(cfg,states,snapshots,unit){
  return cfg.rooms.map(r=>{
    const rows=cfg.devices.map((d,i)=>d.room!==r.id?'':`<button data-show="${i}">${icon(domain(d.entity))}<span>${esc(d.name)}</span><small>${esc(statusText(states[d.entity],snapshots[i],unit))}</small></button>`).join('');
    return `<div class="list"><h3>${esc(r.name)}</h3>${rows||'<small>暂无绑定</small>'}</div>`;
  }).join('');
}
export function environment(room,states){
  const info=[];
  const presence=states[room.presence]?.state;
  if(['on','off'].includes(presence)) info.push(presence==='on'?'有人':'无人');
  for(const key of ['temperature','humidity']){
    const s=states[room[key]];
    if(isOnline(s) && s.state.trim() && Number.isFinite(Number(s.state)))
      info.push(num(Number(s.state))+(s.attributes?.unit_of_measurement??''));
  }
  return `<b>${esc(room.name)}</b>${info.length?`<span>${esc(info.join(' · '))}</span>`:''}`;
}
export function shell(cfg){
  const view=(key,text)=>`<button data-ui="${key}" aria-label="${text}">${icon(key)}<span>${text}</span></button>`;
  return `<div class="app"><div class="aurora" aria-hidden="true"></div>
   <header>
    <div class="brand"><b>${esc(cfg.title)}</b><small></small></div>
    <div class="summary glass"></div>
    <div class="switches">
      <button class="glass" data-ui="auto" aria-label="自动日夜"><i class="dot"></i>自动</button>
      <div class="pair glass"><button data-ui="day" aria-label="白天">${icon('day')}</button><button data-ui="night" aria-label="夜间">${icon('night')}</button></div>
      <button class="glass" data-ui="clean" aria-label="干净模式" aria-pressed="false">${icon('clean')}<span class="clean-label">干净模式</span></button>
      <time></time>
    </div>
   </header>
   <div class="stage">
    ${cfg.devices.map((d,i)=>`<button data-pick="${i}" class="pin" title="${esc(d.name)}" aria-label="${esc(d.name)}">${icon(domain(d.entity))}</button>`).join('')}
    ${cfg.rooms.map(()=>'<div class="tag"></div>').join('')}
   </div>
   <nav class="glass" aria-label="视图">${view('list','设备')}${view('plan','俯视')}${view('orbit','斜视')}<button data-ui="full" aria-label="切换全屏">${icon('full')}<span class="extra">全屏</span></button></nav>
   <aside class="glass" hidden aria-label="设备控制">
     <div class="topline"><b></b><button data-ui="close" aria-label="关闭面板">${icon('close')}</button></div>
     <div class="content"></div>
   </aside>
   <div class="notice glass" hidden role="status"></div>
  </div>`;
}
