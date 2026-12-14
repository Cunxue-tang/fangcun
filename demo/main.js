import '../card/fangcun-card.js';
import { simulator } from './states.js';

const start = document.querySelector('#start');
try {
  const cfg = await (await fetch(new URL('./loft.json',import.meta.url))).json();
  const card = document.createElement('fangcun-card');
  card.setAttribute('data-simulation','');
  card.setConfig(cfg);
  simulator(card);
  start.replaceWith(card);
} catch (error) {
  start.textContent = '加载失败，请检查浏览器版本和本地示例文件。';
  console.error(error);
}
