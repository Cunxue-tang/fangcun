// Shared gesture boundary for device markers and the underlying 3D model.
// Never switch a lamp while the user is rotating, zooming or looking up a name.
export function watchStage(stage,signal,resolve,pick) {
  const points=new Set();
  const listen=(el,type,fn)=>el.addEventListener(type,fn,{capture:true,signal});
  let start=null,handle;
  const cancel=()=>{clearTimeout(handle);start=null;};
  const reset=()=>{cancel();points.clear();};
  listen(window,'pointerdown',e=>{
    points.add(e.pointerId);cancel();
    const node=e.composedPath()[0],marker=node.closest?.('[data-pick]');
    if(!stage.contains(node)||(!marker&&node.tagName!=='CANVAS')||
        points.size!==1||e.button!==0||!e.isPrimary)return;
    start={index:marker?Number(marker.dataset.pick):resolve(e),id:e.pointerId,x:e.clientX,y:e.clientY};
    if(start.index>=0)handle=setTimeout(()=>{
      const a=start;cancel();
      if(a&&stage.isConnected&&!document.hidden)pick(a.index,true);
    },480);
  });
  const travelled=e=>Math.hypot(start.x-e.clientX,start.y-e.clientY)>7;
  listen(window,'pointermove',e=>{
    if(start&&e.pointerId===start.id&&travelled(e))cancel();
  });
  listen(window,'pointerup',e=>{
    points.delete(e.pointerId);
    if(!start || e.pointerId!==start.id)return;
    const {index}=start,ok=!travelled(e);
    cancel();
    if(ok)queueMicrotask(()=>{if(!signal.aborted&&!document.hidden&&stage.isConnected)pick(index,false);});
  });
  listen(window,'pointercancel',e=>{points.delete(e.pointerId);cancel();});
  listen(stage,'lostpointercapture',e=>{if(start?.id===e.pointerId)cancel();});
  listen(stage,'contextmenu',e=>e.preventDefault());
  listen(window,'blur',reset);
  listen(window,'pagehide',reset);
  listen(document,'visibilitychange',reset);
  signal.addEventListener('abort',reset,{once:true});
  return cancel;
}
