export const style = `
:host {display:block; position:relative; font:500 14px/1.45 -apple-system,BlinkMacSystemFont,"PingFang SC","Segoe UI","Microsoft YaHei",sans-serif; letter-spacing:0; -webkit-tap-highlight-color:transparent; color-scheme:dark; container-type:inline-size}
* {box-sizing:border-box}
[hidden]{display:none!important}
.app {
  --pad:12px; --gap:12px; --bar:46px; --side:312px;
  --fg:#f7fbff; --dim:#c7d5e4; --pane:rgba(38,59,80,.66); --thin:#f2f7ff14;
  --edge:#e0eaff42; --line:#e0eaff26; --accent:#b4edff; --on:#4e849990; --error:#ffb8a6;
  --pill-shadow:inset 0 1px 1px #ffffff18,0 6px 20px #02163013;
  position:relative; isolation:isolate; display:grid; overflow:hidden; width:100%;
  height:var(--fangcun-height,clamp(470px,calc(100dvh - 60px),1100px)); min-height:310px;
  grid-template-rows:var(--bar) minmax(0,1fr) 52px; grid-template-columns:minmax(0,1fr) auto;
  padding:var(--pad); row-gap:var(--gap); color:var(--fg);
  background:radial-gradient(ellipse at 38% 86%,#8294a0a6,transparent 65%),linear-gradient(160deg,#091324,#15263c 43%,#36516b 76%,#607583);
  font-variant-numeric:tabular-nums; container-type:size; border-radius:var(--fangcun-radius,18px);
}
.app.day {
  color-scheme:light; --fg:#183047; --dim:#465d70; --edge:#ffffffd9; --line:#36577933; --thin:#3d546511;
  --on:#c6e4edcf; --accent:#075b73; --error:#862d1b;
  --pane:rgba(245,251,255,.72); --pill-shadow:inset 0 1px 0 #fff,0 4px 16px #2b3f5616;
  background:radial-gradient(ellipse at 32% 28%,#eff3f5a1,transparent 62%),linear-gradient(148deg,#e1e9ee,#bdced8 62%,#8fa6b6);
}
.aurora {position:absolute;inset:0;pointer-events:none;z-index:-1;overflow:clip}
.aurora::before,.aurora::after {content:"";position:absolute;z-index:-1;pointer-events:none;width:52%;height:68%;border-radius:100%;
  background:radial-gradient(ellipse,#d1edff35,#a8d7ff13 27%,transparent 68%);animation:drift 18s ease-in-out infinite alternate}
.aurora::before{left:-27%;top:12%}
.aurora::after{right:-19%;bottom:-27%;animation-delay:-10s}
@keyframes drift{from{transform:translate(-3%,-8%) scale(.91);opacity:.52}to{transform:translate(15%,9%) scale(1.11);opacity:.99}}
@media(prefers-reduced-motion:reduce){.aurora::before,.aurora::after{animation:none}*{transition:none!important}}
button,input {font:inherit; color:inherit}
button {border:1px solid transparent; background:none; cursor:pointer; padding:0 12px; min-height:44px;
  border-radius:14px; display:inline-flex; align-items:center; justify-content:center; gap:7px; text-align:center;
  font-size:14px; line-height:1.15; white-space:nowrap; touch-action:manipulation; box-shadow:none; transition:background .16s, color .16s}
button:hover:not(:disabled){background-color:var(--thin)}
button:focus-visible, input:focus-visible {outline:2px solid var(--accent);outline-offset:1px}
button:active:not(:disabled){transform:scale(.977)}
button:disabled, input:disabled {opacity:.5; cursor:default}
button[aria-pressed=true], button.selected {background:var(--on);color:var(--accent);border-color:var(--edge);box-shadow:inset 0 1px 1px #fff2}
svg {width:20px; height:20px; display:block; flex:none}
.glass,.pin,.tag{background:var(--pane);border:1px solid var(--edge);box-shadow:var(--pill-shadow);
  -webkit-backdrop-filter:blur(19px) saturate(135%); backdrop-filter:blur(19px) saturate(135%)}
header,nav,.row,.track,.pair,.topline,.slot,.switches{display:flex;align-items:center}
header {grid-column:1/-1; justify-content:space-between; gap:8px; z-index:3}
.brand {min-width:0}
.brand b,.brand small, .topline b {display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.brand b{font-size:18px;line-height:1.3}
small{font-size:12px;color:var(--dim);line-height:1.4}
.summary {padding:9px 16px;border-radius:22px;font-size:13px;white-space:nowrap;display:flex;gap:8px;align-items:center}
.dot{width:7px;height:7px;border-radius:50%;background:#79dbc0;display:inline-block;flex:none}
.day .dot{background:#16745a}
.dot.unknown{background:#dfad6c}
.switches {gap:9px}
.switches button,.pair {border-radius:999px}
.switches>button{height:46px;min-width:44px}
.pair{padding:0}
.pair button {min-width:47px;padding:0;min-height:44px}
.pair button[aria-pressed=true]{color:var(--fg);background:linear-gradient(135deg,#fff3,#ffffff09);box-shadow:inset 2px 2px 5px #fff3,inset -2px -3px 4px #dce5fc24}
.day .pair button[aria-pressed=true]{background:#fffd}
time{font-size:23px;font-weight:600;letter-spacing:-.7px;line-height:1;min-width:65px;text-align:center}
.stage {position:relative;min-width:0; min-height:0; grid-row:2; grid-column:1;overflow:hidden}
.stage canvas {display:block;position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab;
  mask-image:linear-gradient(to bottom,transparent,#000 3%,#000 97%,transparent),linear-gradient(to right,transparent,#000 3%,#000 97%,transparent);
  mask-composite:intersect}
.stage canvas:active{cursor:grabbing}
.fallback{max-width:28em;margin:28px auto;text-align:center;color:var(--dim);padding:20px}
.pin,.tag {position:absolute;left:0;top:0;pointer-events:none;border-radius:15px;z-index:1}
.pin {pointer-events:auto;min-width:44px;width:44px;height:44px;padding:0;background:#17283ade;color:#ecf3f8}
.day .pin{background:#f9fbf7ed;color:#37596c}
.pin.lit,.day .pin.lit{background:#fff1c8;color:#82520c;box-shadow:0 0 20px #ffc26655}
.pin.live:not(.lit){color:#9fe0ff;background:#234566e6}
.pin.offline{border-style:dashed}
.pin.offline::after{content:'';position:absolute;top:2px;right:2px;width:8px;height:8px;border-radius:50%;background:#df945a}
.pin.focused{outline:2px solid var(--accent);outline-offset:2px}
.tag {padding:7px 12px;font-size:13px;text-align:center;line-height:1.42;white-space:nowrap;max-width:145px}
.tag b,.tag span{display:block;overflow:hidden;text-overflow:ellipsis}
.tag span{font-size:12px;color:var(--dim)}
.clean .pin,.clean .tag{display:none}
nav {grid-row:3;grid-column:1;gap:2px;place-self:center; padding:3px; border-radius:999px;max-width:100%}
nav button {border-radius:999px}
aside {width:var(--side);margin-left:var(--gap);grid-row:2/4;grid-column:2;max-height:100%;align-self:start;display:flex;
  flex-direction:column;min-height:0;border-radius:24px;padding:12px; gap:6px;overflow:hidden}
.topline{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;text-align:center;flex:none}
.topline b {grid-column:2;font-weight:600;font-size:16px;line-height:1.3}
.topline button{padding:0;background:var(--thin);border-radius:50%;border:1px solid var(--edge);width:44px}
.content{padding:0 2px 2px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
.content section{display:grid;gap:12px;padding:4px 0 8px}
.content section+section, .list+.list {border-top:1px solid var(--line);margin-top:8px;padding-top:12px}
.row{justify-content:space-between;gap:8px;min-height:24px;flex-wrap:wrap}
.content button {background:var(--thin); border-radius:12px; min-height:44px; margin:0; font-size:14px}
.content button.selected {background:var(--on);border:1px solid var(--edge);color:var(--accent)}
.content button:hover:not(:disabled) {border-color:var(--edge)}
.content h3,.content p {margin:0;font:inherit}
.content h3 {font-weight:600;font-size:14px; color:var(--dim); margin-bottom:7px}
.list button {width:100%;display:grid;grid-template-columns:20px minmax(0,1fr) auto;gap:10px;text-align:left;min-height:52px;margin:6px 0}
.list button span{overflow:hidden;text-overflow:ellipsis}
.list button small{max-width:93px;overflow:hidden;text-overflow:ellipsis}
.grid {display:flex; gap:6px;flex-wrap:wrap}
.grid button {flex:1 1 27%;padding:0 6px;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.track {justify-content:space-between;gap:8px}
.track output{font-size:14px}
input[type=range]{width:100%;display:block;accent-color:var(--accent);min-height:40px;margin:0}
.grid button:first-child:nth-last-child(4), .grid button:first-child:nth-last-child(4)~button{flex-basis:40%}
.thermo {border:1px solid var(--edge);border-radius:20px;padding:12px;background:linear-gradient(110deg,#cdf4ff1f,transparent);text-align:center}
.thermo .slot {justify-content:space-between;gap:4px;margin:8px auto}
.thermo strong {font-size:39px;font-weight:400;line-height:1.35;letter-spacing:-1.6px}
.thermo sup {font-size:16px;letter-spacing:0;vertical-align:super}
.thermo button {width:44px;height:44px;padding:0;border-radius:50%;border-color:var(--line)}
.note{color:var(--dim);border-radius:14px;background:var(--thin);padding:10px 12px}
.warn{color:var(--error)}
.notice{position:absolute;left:50%;transform:translateX(-50%);bottom:84px; border-radius:20px;
  z-index:6; max-width:90%;width:max-content;padding:10px 16px;text-align:center;pointer-events:none}
@container(max-width:980px){
  .summary{display:none}
  .app{--pad:12px;--side:288px}
  .switches{gap:6px}
  nav button{padding-inline:10px}
}
@container(max-width:730px){
  .app{--pad:10px;--gap:10px;grid-template-rows:46px minmax(0,1fr) auto 52px}
  .app.inspecting{grid-template-rows:46px minmax(0,1fr) min(43%,355px) 52px}
  .app:not(.inspecting){grid-template-rows:46px minmax(0,1fr) 0px 52px;row-gap:5px}
  aside{width:100%;margin:0;grid-column:1;grid-row:3;align-self:stretch;border-radius:20px;padding:7px 10px 10px}
  nav{grid-row:4}
  .switches>button{padding-inline:11px}
  .clean-label,time{display:none}
  .brand b{font-size:16px}
  .tag {display:none}
  nav button {min-width:45px;padding:0 8px}
}
@container(max-width:465px){
  .switches>button{padding:0 10px}
  .pair button{min-width:44px}
  .brand b{font-size:15px}
  .brand small{font-size:11px}
  .switches{gap:5px}
  nav button{padding:0 9px}
  nav .extra{display:none}
}
@container(max-width:355px){
  .switches>button{padding-inline:5px;min-width:44px}
  .switches .dot{display:none}
  nav button{padding:0 6px}
}
@container(max-height:500px){
  .app{--pad:8px;--gap:8px}
  .tag{display:none}
}
@container(min-width:731px) and (max-width:870px){
  .app{--side:268px}
  nav button{padding:0 8px}
}
`;
