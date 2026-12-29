export const style = `
:host {display:block; position:relative; font:500 14px/1.45 -apple-system,BlinkMacSystemFont,"PingFang SC","Segoe UI","Microsoft YaHei",sans-serif; letter-spacing:0; -webkit-tap-highlight-color:transparent; color-scheme:dark}
/* Keep size queries on .frame only. Giving the fullscreen host containment
   can leave its backdrop above the card after an ancestor leaves fullscreen. */
* {box-sizing:border-box}
[hidden]{display:none!important}
.frame{height:var(--fangcun-height,clamp(470px,calc(100dvh - 60px),1100px));min-height:310px;container-type:size}
:host(:fullscreen) .frame{height:100dvh}
:host([data-fit]){position:fixed!important;inset:0!important;z-index:1000;width:100%!important;max-width:none!important;margin:0!important}
:host([data-fit]) .frame{height:100vh;height:100dvh}
.app {
  --pad:12px; --gap:12px; --bar:46px; --side:312px;
  --fg:#f7fbff; --dim:#c7d5e4; --pane:rgba(38,59,80,.66); --thin:#f2f7ff14;
  --edge:#e0eaff42; --line:#e0eaff26; --accent:#b4edff; --on:#4e849990; --error:#ffb8a6;
  --pill-shadow:inset 0 1px 1px #ffffff18,0 6px 20px #02163013;
  position:relative; isolation:isolate; display:grid; overflow:hidden; width:100%;
  height:100%;
  grid-template-rows:var(--bar) minmax(0,1fr) 52px; grid-template-columns:minmax(0,1fr) auto;
  padding:var(--pad); row-gap:var(--gap); color:var(--fg);
  background:radial-gradient(ellipse at 38% 86%,#8294a0a6,transparent 65%),linear-gradient(160deg,#091324,#15263c 43%,#36516b 76%,#607583);
  font-variant-numeric:tabular-nums; border-radius:var(--fangcun-radius,18px);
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
button:not(.pin):active:not(:disabled){transform:scale(.977)}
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
.stage[aria-busy=true] :is(.pin,.tag,canvas){visibility:hidden;pointer-events:none}
.stage .restore{position:absolute;inset:0;display:grid;place-items:center;padding:1rem;line-height:1.65;font-size:15px;color:var(--dim);text-align:center}
.fallback{max-width:28em;margin:28px auto;text-align:center;color:var(--dim);padding:20px}
.pin,.tag {position:absolute;left:0;top:0;pointer-events:none;border-radius:15px;z-index:1}
.pin {pointer-events:auto;min-width:44px;width:44px;height:44px;padding:0;background:#17283ade;color:#ecf3f8}
.day .pin{background:#f9fbf7ed;color:#37596c}
.pin.lit,.day .pin.lit{background:#fff1c8;color:#82520c;box-shadow:0 0 20px #ffc26655}
.pin.live:not(.lit){color:#9fe0ff;background:#234566e6}
.pin.offline{border-style:dashed}
.pin.offline::after{content:'';position:absolute;top:2px;right:2px;width:8px;height:8px;border-radius:50%;background:#df945a}
.pin[data-stem=below]::before,.pin[data-stem=above]::before{content:"";position:absolute;left:50%;top:100%;height:10px;width:1px;background:currentColor;opacity:.66;pointer-events:none}
.pin[data-stem=above]::before{top:auto;bottom:100%}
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
.response{display:block;font-size:12px;color:var(--accent)}
button.requested{outline:1px solid var(--accent);outline-offset:-2px}
.pin,.stage{-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}
.topline [data-ui="close"]{grid-column:3;grid-row:1}
.content{padding:0 2px 2px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
.content section{display:grid;gap:12px;padding:4px 0 8px}
.content section+section, .list+.list {border-top:1px solid var(--line);margin-top:8px;padding-top:12px}
.row{justify-content:space-between;gap:8px;min-height:24px;flex-wrap:wrap}
.content button {background:var(--thin); border-radius:12px; min-height:44px; margin:0; font-size:14px}
.content button.selected {background:var(--on);border:1px solid var(--edge);color:var(--accent)}
.content button:hover:not(:disabled) {border-color:var(--edge)}
.content h3,.content p {margin:0;font:inherit}
.content h3 {font-weight:600;font-size:14px; color:var(--dim); margin-bottom:7px}
.list [data-show]{width:100%;display:grid;grid-template-columns:20px minmax(0,1fr);gap:10px;text-align:left;min-height:54px}
.device-row{display:grid;grid-template-columns:minmax(0,1fr) 44px;gap:5px;align-items:center;margin:5px 0}
.content button.star{width:44px;min-width:44px;padding:0;font-size:22px;border-radius:50%}
.content button.star[aria-pressed=true]{color:#865610;background:#fff1c8}
.quick{display:flex;gap:5px;flex-wrap:wrap;margin:3px 0 12px}
.quick button{flex:1 1 auto;font-size:13px;border-radius:14px;padding:0 8px;background:var(--thin);border:1px solid var(--line)}
.metric{display:flex;gap:14px;align-items:center;justify-content:space-between;padding:16px 10px;border-bottom:1px solid var(--line)}
.metric strong{font-size:25px;font-weight:500;white-space:nowrap}
.metric strong small{margin-left:4px}
.metric span{overflow-wrap:anywhere}
.drape{position:relative;height:68px;display:flex;justify-content:space-between;overflow:hidden;
  border:1px solid var(--edge);border-radius:15px;background:linear-gradient(174deg,#637a94,#b3c7cb 80%,#f3d5b6);box-shadow:inset 0 4px 10px #20394855}
.day .drape{background:linear-gradient(170deg,#95c6eb,#fff5dd)}
.drape:before{content:'';position:absolute;inset:0;background:linear-gradient(120deg,transparent 30%,#ffffff40 31% 38%,transparent 39%),
  linear-gradient(90deg,transparent 49.5%,#233c5b88 50%,transparent 50.5%)}
.drape i{position:relative;height:100%;width:calc(50% - var(--open)*.44);background:repeating-linear-gradient(90deg,#465a72,#9babb9 5px,#485d79 11px);box-shadow:0 0 9px #10274380}
.drape.left i:last-child,.drape.right i:first-child{display:none}
.drape.left i,.drape.right i{width:calc(100% - var(--open)*.88)}
.drape.right{justify-content:end}
.finder{display:grid;gap:7px;flex:none;padding:0 2px}
.finder input{min-width:0;width:100%;height:44px;background:var(--thin);border:1px solid var(--edge);border-radius:15px;padding:0 13px;font-size:16px}
.finder input::placeholder{color:var(--dim);font-size:13px}
.filters{display:grid;grid-template-columns:repeat(4,minmax(44px,1fr));gap:2px;background:var(--thin);border-radius:15px}
.filters button{padding:0;font-size:13px}
.pin.muted{opacity:.32}
.pin.matched{outline:2px solid var(--accent);outline-offset:2px}
.app .pin:active:not(:disabled){filter:brightness(1.15)}
.glass{background-image:linear-gradient(145deg,#ffffff0e,transparent 48%,#bde1ff0a);box-shadow:inset 0 1px 1px #ffffff26,inset 0 -1px 1px #bbd9ff1c,0 8px 30px #091c3414}
.app.day .glass{box-shadow:inset 0 1px 1px #fff,0 8px 26px #253c5114}
.app .topline{align-items:center}
.app .topline b{letter-spacing:.015em}
.app .pin.live:not(.lit){border-color:#9de2ff7a}
.app .glass,.app .pin{background-image:linear-gradient(143deg,#f2fbff14,transparent 46%,#fcfeff07)}
.app .content section label{display:grid;gap:2px}
.app .content input[type=range]{--fill:#a8e2fb;-webkit-appearance:none;appearance:none;display:block;cursor:pointer;background:transparent}
.app.day .content input[type=range]{--fill:#207089}
.app .content input[type=range]:disabled{cursor:default}
.app input[type=range]::-webkit-slider-runnable-track{height:6px;border-radius:10px;background:var(--strip,var(--thin));box-shadow:inset 0 0 0 1px var(--line)}
.app input[type=range]::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;border-radius:50%;width:25px;height:25px;background:linear-gradient(#fff,#e9f4fc);box-shadow:0 1px 6px #0f233849,0 0 0 1px #192b4014;margin-top:-9.5px}
.app input[type=range]::-moz-range-track{height:6px;border-radius:10px;background:var(--strip,var(--thin))}
.app input[type=range]::-moz-range-thumb{border:0;border-radius:50%;width:25px;height:25px;background:#f8fbff;box-shadow:0 1px 6px #0f233849}
.app input[data-op=kelvin]{--strip:linear-gradient(90deg,#e7a047,#ffedcf,#86caff)}
.app input[data-op=brightness]{--fill:#edb668}
.app .content .track output{font-size:13px;letter-spacing:0}
.app .content .track{height:20px}
.app .content section{gap:8px}
.app .content section>small{overflow-wrap:anywhere}
.app .grid button{min-width:44px}
.app .content button{border:1px solid var(--line)}
.app.day .content button.selected{border-color:#73aaba6b;color:#0f5768}
.app .topline button:hover,.app .content button:not(:disabled):hover{box-shadow:inset 0 0 0 1px var(--edge)}

.app .row>span{min-width:0;overflow-wrap:anywhere}
.app .pair svg{margin:auto}
.app .content input[type=range]{min-height:44px}
@container(max-height:565px){.finder{gap:2px}}
.list button span{overflow:hidden;text-overflow:ellipsis}
.list button small{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;margin-top:3px}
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
  .app.inspecting:has(.finder:not([hidden])){grid-template-rows:46px minmax(0,1fr) clamp(238px,51%,390px) 52px}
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
@container(max-width:730px) and (max-height:475px){
  .app.inspecting, .app.inspecting:has(.finder:not([hidden])){grid-template-rows:46px minmax(0,1fr) 52px;grid-template-columns:minmax(0,1fr) 246px}
  .app.inspecting aside{grid-row:2/4;grid-column:2;margin-left:6px;width:auto}
  .app.inspecting nav{grid-row:3}
  .app.inspecting nav span{display:none}
  .app.inspecting .finder input::placeholder{font-size:12px}
  .app.inspecting:has(.finder:not([hidden])) .topline b{font-size:14px}
}
@container(max-width:485px) and (max-height:475px) {
  .app.inspecting, .app.inspecting:has(.finder:not([hidden])){grid-template-columns:minmax(0,1fr);grid-template-rows:46px minmax(0,1fr) 52px}
  .app.inspecting aside{grid-row:2/3;grid-column:1;margin-left:0}
  .app.inspecting .stage{visibility:hidden}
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
