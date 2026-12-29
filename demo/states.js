// Independent local simulator. No credentials, Home Assistant connection or network calls.
const state=(state,attributes={})=>({state,attributes});
const lamp={supported_color_modes:['color_temp'],min_color_temp_kelvin:2200,max_color_temp_kelvin:6400,
  color_temp_kelvin:3000, brightness:202};
export const initial = () => ({
  'light.demo_pendant':state('on',{...lamp}),
  'fan.demo_breeze':state('off',{supported_features:51,percentage:0,percentage_step:1,oscillating:false}),
  'cover.demo_shade':state('open',{current_position:67,device_class:'curtain',supported_features:15}),
  'climate.demo_air':state('cool',{temperature:24,current_temperature:26.5,min_temp:16,max_temp:30,
    target_temp_step:0.5,hvac_modes:['off','auto','cool','dry','heat','fan_only'],fan_mode:'low',
    fan_modes:['auto','low','medium','high'],supported_features:393}),
  'fan.demo_ceiling':state('on',{percentage:33,percentage_step:100/6,supported_features:49}),
  'light.demo_disc':state('off',{...lamp,color_temp_kelvin:4100}),
  'sensor.demo_ambient':state('23.5',{unit_of_measurement:'°C'}),
  'sensor.demo_atelier':state('26.5',{unit_of_measurement:'°C'}),
  'sensor.demo_moisture':state('52',{unit_of_measurement:'%'}),
  'binary_sensor.demo_presence':state('on')
});

export function simulator(card) {
  let states=initial();
  const timers=new Map();
  function publish(id,value) {
    if(id)states={...states,[id]:value};
    card.hass={states,connected:true,config:{unit_system:{temperature:'°C'}},callService:async(domain,service,data)=>{
      const key=data.entity_id, current=states[key];
      if(!current || !key.startsWith(domain+'.demo_'))throw Error('Unknown simulated entity');
      const a={...current.attributes};let v=current.state;
      if(domain==='cover') {
        clearInterval(timers.get(key));
        if(service==='stop_cover'){
          publish(key,state(a.current_position===0?'closed':'open',a));return;
        }
        const target=service==='open_cover'?100:service==='close_cover'?0:data.position;
        const step=()=>{
          const diff=target-a.current_position;
          a.current_position+=Math.sign(diff)*Math.min(3,Math.abs(diff));
          const end=target===a.current_position;
          publish(key,state(end?(target?'open':'closed'):diff>0?'opening':'closing',{...a}));
          if(end)clearInterval(timers.get(key));
        };
        timers.set(key,setInterval(step,85));step();return;
      }
      switch(service) {
        case 'turn_on':
          v=domain==='climate'?'cool':'on';
          if(domain==='fan')a.percentage=a.percentage||33;
          if(data.brightness_pct!=null)a.brightness=Math.round(data.brightness_pct*2.55);
          if(data.color_temp_kelvin!=null)a.color_temp_kelvin=data.color_temp_kelvin;
          break;
        case 'turn_off':v='off';break;
        case 'oscillate':a.oscillating=data.oscillating;break;
        case 'set_percentage':a.percentage=data.percentage;v='on';break;
        case 'set_temperature':a.temperature=data.temperature;break;
        case 'set_hvac_mode':v=data.hvac_mode;break;
        case 'set_fan_mode':a.fan_mode=data.fan_mode;break;
        default:throw Error('Unsupported simulation');
      }
      publish(key,state(v,a));
    }};
  }
  publish();
  return ()=>{for(const t of timers.values())clearInterval(t);};
}
