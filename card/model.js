import { fanVisualSpeed } from './fan.js';

const entityPattern = /^(light|switch|fan|cover|climate)\.[a-z0-9_]+$/;
const within = (value, a, b) => typeof value === 'number' && Number.isFinite(value) && value >= a && value <= b;
const label = v => typeof v === 'string' && v.trim().length > 0 && v.length <= 64;
const names = v=>v===undefined || (Array.isArray(v) && v.length<=12 && v.every(label));
const requireOK = (ok, hint) => { if (!ok) throw new Error(hint); };
export const domain = id => id?.split('.')[0];
export const escapeText = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
export const isOnline = s => !!s && typeof s.state === 'string' && !['', 'unknown', 'unavailable'].includes(s.state);
export const available = h => !!h && h.connected !== false && h.connection?.connected !== false;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const hasFeature = (s, mask) => !!((s?.attributes?.supported_features ?? 0) & mask);
export const modeName = m => ({
  heat:'制热', cool:'制冷', dry:'除湿', fan_only:'送风', heat_cool:'冷暖', auto:'自动',
  off:'关闭', on:'开启', low:'低风', medium:'中风', high:'高风', quiet:'静音',
  open:'已打开', closed:'已关闭', opening:'打开中', closing:'关闭中'
})[m] || String(m ?? '未知');

export function parseConfig(c) {
  requireOK(c && Array.isArray(c.rooms) && c.rooms.length && Array.isArray(c.devices), '请提供 rooms 和 devices');
  const rooms = new Set(), bound = new Set();
  for (const r of c.rooms) {
    requireOK(r && typeof r.id === 'string' && /^[a-z][a-z0-9_]{0,40}$/.test(r.id) &&
      !rooms.has(r.id) && label(r.name), '区域需要唯一的英文 id 和名称');
    requireOK(Array.isArray(r.rect) && r.rect.length === 4 &&
      r.rect.every((v,i)=>within(v,i < 2 ? -500 : 1, i < 2 ? 500 : 60)), 'rect 请填写 [左, 上, 宽, 深]，单位为米');
    requireOK(!r.decor || ['empty','lounge','atelier'].includes(r.decor), '未知陈设类型');
    for (const key of ['temperature','humidity','presence']) {
      if (r[key] != null) requireOK(typeof r[key] === 'string' &&
        (key === 'presence' ? /^binary_sensor\./ : /^sensor\./).test(r[key]) &&
        /^[a-z_]+\.[a-z0-9_]+$/.test(r[key]), '环境标签只能绑定相应传感器');
    }
    requireOK(names(r.aliases),'区域 aliases 请使用不超过 12 个短名称');
    rooms.add(r.id);
  }
  for(const [i, a] of c.rooms.entries()) {
    const [x,z,w,d] = a.rect;
    for(const b of c.rooms.slice(i + 1)) {
      const [u,v,s,t] = b.rect;
      requireOK(x+w<=u+1e-6 || u+s<=x+1e-6 || z+d<=v+1e-6 || v+t<=z+1e-6, '区域的地板重叠了');
    }
  }
  for(const d of c.devices) {
    requireOK(d && label(d.name) && rooms.has(d.room), '设备需要名称和已存在的区域');
    requireOK(Array.isArray(d.at) && d.at.length === 2 && d.at.every(n=>within(n,0,1)), '设备 at 是区域内两个 0 到 1 的相对坐标');
    requireOK(typeof d.entity === 'string' && entityPattern.test(d.entity), '仅支持 light、照明 switch、fan、窗帘 cover 和 climate');
    if(d.lamp != null) requireOK(domain(d.entity)==='fan' && typeof d.lamp === 'string' &&
      /^(light|switch)\.[a-z0-9_]+$/.test(d.lamp), '组合灯只能关联风扇和照明');
    if(d.speed != null) requireOK(domain(d.entity)==='fan' && typeof d.speed==='string' &&
      /^number\.[a-z0-9_]+$/.test(d.speed), '风速反馈只能来自 number 实体');
    requireOK(names(d.aliases),'设备 aliases 请使用不超过 12 个短名称');
    if(d.side != null) requireOK(domain(d.entity)==='cover' && ['left','right','both'].includes(d.side),'请核对帘布收拢方向');
    if(d.sheer != null) requireOK(domain(d.entity)==='cover' && typeof d.sheer==='boolean','纱帘选项只能用于窗帘');
    for(const id of [d.entity,d.lamp].filter(Boolean)){
      requireOK(!bound.has(id), '设备实体不可重复绑定'); bound.add(id);
    }
  }
  return {
    title: label(c.title) ? c.title : '我的家',
    control: c.control === true,
    rooms: c.rooms.map(r=>({...r,rect:[...r.rect]})),
    devices: c.devices.map(d=>({...d,at:[...d.at]})),
    theme: ['day','night'].includes(c.theme) ? c.theme : 'auto',
    view: c.view === 'orbit' ? 'orbit' : 'plan'
  };
}

export function daylight(mode, sun, hour) {
  const e = sun?.attributes?.elevation;
  if (mode === 'day' || mode === 'night') return mode === 'day' ? 1 : 0;
  if (isOnline(sun) && within(e,-90,90)) return clamp((e+6)/18,0,1);
  if (sun?.state === 'above_horizon') return 1;
  if (sun?.state === 'below_horizon') return 0;
  return (hour >= 7 && hour < 19) ? 1 : 0;
}

// A moving cover can report opening/closing without reporting a position.
// Only previously confirmed feedback may be reused, and only for display.
export function coverFeedback(st, previous) {
  const p = st?.attributes?.current_position;
  if (st?.state === 'closed') return {position:0,live:true};
  if (st?.state === 'open' && p===0) return {position:within(previous,0,100)?previous:null,live:false,conflict:true};
  if (['open','opening','closing'].includes(st?.state) && within(p,0,100)) return {position:p,live:true};
  if (within(previous,0,100)) return {position:previous,live:false};
  return {position:null,live:false};
}

export function snapshot(d, states, cache) {
  const state = states[d.entity], kind = domain(d.entity);
  const lamp = d.lamp ? states[d.lamp] : ['light','switch'].includes(kind) ? state : null;
  const lit = lamp?.state === 'on';
  const power = lit ? (within(lamp.attributes?.brightness, 0,255) ? lamp.attributes.brightness/255 : 1) : 0;
  const out = {online:isOnline(state), state:state?.state, power,
    kelvin: within(lamp?.attributes?.color_temp_kelvin,1000,12000) ? lamp.attributes.color_temp_kelvin : 3100};
  if(kind==='cover'){
    out.side=d.side||'both';out.cover=coverFeedback(state,cache.get(d.entity));
    if (out.cover.live) cache.set(d.entity,out.cover.position);
  }
  if(kind==='fan') {
    out.fan=fanVisualSpeed(state,states[d.speed]);
    out.oscillating=out.fan.speed>0 && !d.lamp && state?.attributes?.oscillating===true;
  }
  if(kind==='climate') {
    const action = state?.attributes?.hvac_action;
    out.air = !out.online || state.state==='off' || action==='idle' || action==='off' ? null :
      ({cooling:'cool',heating:'heat',drying:'dry',fan:'fan_only'}[action] || state.state);
  }
  return out;
}

export function capabilities(s) {
  const a = s?.attributes || {}, colors = Array.isArray(a.supported_color_modes) ? a.supported_color_modes : [];
  return {
    brightness: colors.some(m=>['brightness','color_temp','hs','xy','rgb','rgbw','rgbww','white'].includes(m)),
    kelvin: colors.includes('color_temp') && within(a.min_color_temp_kelvin,1000,12000) &&
      within(a.max_color_temp_kelvin,a.min_color_temp_kelvin+1,12000),
    swing: hasFeature(s,2) && typeof a.oscillating==='boolean',
    speed: hasFeature(s,1), open: hasFeature(s,1), close:hasFeature(s,2),
    position:hasFeature(s,4), stop:hasFeature(s,8),
    target: !['off','fan_only','dry'].includes(s?.state) && hasFeature(s,1) && within(a.temperature,-100,200) && within(a.min_temp,-100,200) &&
      within(a.max_temp,a.min_temp,200),
    step: within(a.target_temp_step,0.01,10) ? a.target_temp_step : 1,
    modes: Array.isArray(a.hvac_modes) ? a.hvac_modes.filter(v=>typeof v==='string' && v.length <= 50) : [],
    fans: hasFeature(s,8) && Array.isArray(a.fan_modes) ? a.fan_modes.filter(v=>typeof v==='string' && v.length <= 50) : []
  };
}

// Translate UI intent here only. No raw action, domain or target from the DOM.
export function command(cfg, hass, entity, op, v) {
  requireOK(cfg.control && cfg.devices.some(d=>d.entity===entity || d.lamp===entity), '当前为只读或设备未绑定');
  const s = hass?.states?.[entity], k = domain(entity);
  requireOK(available(hass) && isOnline(s), '设备暂不可用');
  const a = s.attributes || {}, cap = capabilities(s);
  const send = (service, data={}) => [k, service, {...data,entity_id:entity}];
  if(['switch','light','fan'].includes(k) && op==='power' && ['on','off'].includes(s.state))
    return send(s.state==='on'?'turn_off':'turn_on');
  if(k==='light') {
    if(op==='brightness' && cap.brightness && within(v,1,100)) return send('turn_on',{brightness_pct:Math.round(v)});
    if(op==='kelvin' && cap.kelvin && within(v,a.min_color_temp_kelvin,a.max_color_temp_kelvin))
      return send('turn_on',{color_temp_kelvin:Math.round(v)});
  }
  if(k==='fan' && op==='swing' && cap.swing && s.state==='on' && typeof v==='boolean')
    return send('oscillate',{oscillating:v});
  if(k==='fan' && op==='speed' && cap.speed && within(v,1,100)) return send('set_percentage',{percentage:Math.round(v)});
  if(k==='cover' && [undefined,null,'curtain','blind','shade','shutter'].includes(a.device_class)) {
    if(['opening','closing'].includes(s.state)&&op!=='stop')throw new Error('窗帘移动中，请先暂停');
    if(['open','close','stop'].includes(op) && cap[op]) return send(op+'_cover');
    if(op==='position' && cap.position && within(v,0,100)) return send('set_cover_position',{position:Math.round(v)});
  }
  if(k==='climate') {
    if(op==='temperature' && cap.target && within(v,a.min_temp,a.max_temp) &&
      Math.abs((v-a.min_temp)/cap.step-Math.round((v-a.min_temp)/cap.step))<1e-5) return send('set_temperature',{temperature:v});
    if(op==='mode' && cap.modes.includes(v)) return send('set_hvac_mode',{hvac_mode:v});
    if(op==='fanmode' && s.state!=='off' && cap.fans.includes(v)) return send('set_fan_mode',{fan_mode:v});
    if(op==='power'){
      if(s.state==='off' && hasFeature(s,256)) return send('turn_on');
      if(s.state!=='off' && hasFeature(s,128)) return send('turn_off');
      if(s.state!=='off' && cap.modes.includes('off')) return send('set_hvac_mode',{hvac_mode:'off'});
    }
  }
  throw new Error('当前设备未报告此能力，或参数超出允许范围');
}
