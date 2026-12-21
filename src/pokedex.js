// ===== 图鉴模块 =====
import { ITEM_NAMES } from './config.js';
import { gameData, allPokemon, getPokemonByIndex, _pokedexSortBy, _pokedexSortDir, pad, pushNav, setPokedexInLogView, setPokedexSortBy, setPokedexSortDir, dexUnlocked, dexShinyOwned, isPokemon } from './state.js';
import { $, showView, getCurrentView, tryLoadPokemonImage, tryLoadImage, setupFoodTooltip, logicViewport, popupBounds, watchOutsidePress } from './ui.js';
import { TYPE_COLORS, BERRY_ICONS, BERRY_NAMES } from './items.js';
import { startShinySparkleOn, stopShinySparkleLoop } from './animation.js';
import { acquireEntries, loadAcquire } from './acquire.js';

const REGION_OPTIONS = ['全部地区', '关都', '城都', '丰缘', '神奥', '合众', '卡洛斯', '阿罗拉', '伽勒尔', '帕底亚'];
const STAR_OUTLINE = '<svg class="pokedex-star-svg" viewBox="2 2 20.2 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6.77272 14.5899L5.24822 20.9745C5.1866 21.2304 5.28549 21.498 5.49671 21.6536C5.70873 21.8087 5.99207 21.8238 6.21922 21.6891L11.9527 18.2844L17.6835 21.6891C17.787 21.7505 17.9027 21.7812 18.0178 21.7812C18.1547 21.7812 18.2907 21.7387 18.406 21.6543C18.6173 21.4985 18.7162 21.231 18.6545 20.9752L17.13 14.5905L22.1907 10.3017C22.3931 10.131 22.4721 9.85483 22.3911 9.60288C22.3106 9.35093 22.0855 9.17223 21.8217 9.15074L15.1466 8.59969L12.5534 2.54696C12.4506 2.30605 12.2138 2.15039 11.952 2.15039C11.6902 2.15039 11.4534 2.30605 11.3507 2.54696L8.7555 8.59969L2.08241 9.14997C1.81862 9.17165 1.59348 9.35026 1.51299 9.60226C1.43185 9.85421 1.51107 10.1304 1.7133 10.301L6.77272 14.5899ZM9.25537 9.87121C9.49689 9.85157 9.70763 9.69973 9.80309 9.47651L11.952 4.46477L14.0984 9.47589C14.1938 9.69898 14.4045 9.85095 14.646 9.87044L20.1387 10.3234L15.9763 13.851C15.7878 14.0102 15.7055 14.262 15.763 14.5023L17.022 19.7731L12.2871 16.9599C12.0816 16.837 11.8244 16.837 11.6189 16.9599L6.88149 19.7737L8.14037 14.5023C8.19791 14.262 8.11557 14.0102 7.92708 13.851L3.76593 10.3234L9.25537 9.87121Z" fill="currentColor"></path></svg>';
const STAR_FILLED = '<svg class="pokedex-star-svg" viewBox="2 2 20.2 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6.77272 14.5899L5.24822 20.9745C5.1866 21.2304 5.28549 21.498 5.49671 21.6536C5.70873 21.8087 5.99207 21.8238 6.21922 21.6891L11.9527 18.2844L17.6835 21.6891C17.787 21.7505 17.9027 21.7812 18.0178 21.7812C18.1547 21.7812 18.2907 21.7387 18.406 21.6543C18.6173 21.4985 18.7162 21.231 18.6545 20.9752L17.13 14.5905L22.1907 10.3017C22.3931 10.131 22.4721 9.85483 22.3911 9.60288C22.3106 9.35093 22.0855 9.17223 21.8217 9.15074L15.1466 8.59969L12.5534 2.54696C12.4506 2.30605 12.2138 2.15039 11.952 2.15039C11.6902 2.15039 11.4534 2.30605 11.3507 2.54696L8.7555 8.59969L2.08241 9.14997C1.81862 9.17165 1.59348 9.35026 1.51299 9.60226C1.43185 9.85421 1.51107 10.1304 1.7133 10.301L6.77272 14.5899Z" fill="currentColor"></path></svg>';
// 「拥有数量」tab 卡右侧箭头（点它跳仓库查看精确筛选结果）
const OWNED_ARROW_SVG = '<svg class="pokedex-owned-arrow" viewBox="0 0 1024 1024" width="10" height="10" aria-hidden="true"><path d="M777.216 479.232H167.936c-9.556992 0-17.408 3.072-23.552 9.216s-9.216 13.995008-9.216 23.552 3.072 17.408 9.216 23.552 13.995008 9.216 23.552 9.216h609.28L537.6 783.36c-6.144 6.827008-9.216 14.676992-9.216 23.552s3.243008 16.555008 9.728 23.04c6.484992 6.484992 14.164992 9.728 23.04 9.728s16.724992-3.072 23.552-9.216l294.912-294.912c6.144-6.827008 9.216-14.676992 9.216-23.552s-3.072-16.724992-9.216-23.552L584.704 193.536c-6.827008-6.144-14.676992-9.216-23.552-9.216s-16.555008 3.243008-23.04 9.728c-6.484992 6.484992-9.728 14.164992-9.728 23.04s3.072 16.724992 9.216 23.552l239.616 238.592z" fill="currentColor"></path></svg>';

// 图鉴解锁/稀有度/闪光筛选：与仓库多级筛选一致
// 解锁=已捕获过；普通/神兽按 legend；闪光=抓到过闪光（shinyCaught>0）
let _pokedexStatus = '';   // 一级：''=全部 | unlock | lock
let _pokedexLegend = 'all'; // 二级：all=不限 | normal(普通) | legend(神兽)
let _pokedexShiny = 'all';  // 二级：all=不限 | normal(非闪光) | shiny(闪光)
let _pokedexType = '';     // 属性筛选（''=全部）
let _pokedexBoxView = false; // 盒子（网格）视图：右键菜单切换，选择记到 localStorage
let _pokedexRenderSeq = 0;  // 列表分片渲染的序号：新一轮渲染要顶掉上一轮没跑完的分片
try { _pokedexBoxView = localStorage.getItem('pokedexBoxView') === '1'; } catch (e) {}

// 「图鉴认不认这一条」：遇到过，或已经获得过——孵蛋 / 交换 / 彩蛋 / 进化得到的常常没在野外遇见过
function dexKnown(idx, seen) {
  return (seen || 0) > 0 || dexUnlocked(idx);
}

// 性别比例文案（genderRate: -1 无性别；0-8 雌性概率/8）
function genderRatioText(poke) {
  const rate = poke?.genderRate;
  if (rate === undefined || rate === null) return '';
  if (rate === -1) return '性别：无性别';
  const m = 8 - rate; // 雄性份数
  const f = rate;     // 雌性份数
  if (m === 0) return '性别：全雌性';
  if (f === 0) return '性别：全雄性';
  const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
  const g = gcd(m, f);
  return `性别：♂:♀ ${m / g}:${f / g}`;
}

export function formatLogTime(ts) {
  const d = new Date(ts);
  return `${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function describeLogEntry(log) {
  // 统计使用的球种
  const ballTypes = [];
  for (const [type, count] of Object.entries(log.balls || {})) {
    if (count > 0) ballTypes.push({ type, count });
  }
  const multi = ballTypes.length > 1;
  const ballParts = () => ballTypes.map((b) => `${b.count} 颗${ITEM_NAMES[b.type]}`).join('、');

  // 先看捕获结果：没有丢球记录的捕获（孵化/交换/后台入袋）不能被读成逃跑
  if (log.result === 'caught') {
    if (!ballTypes.length) {
      return log.source === 'trade' ? (log.gave ? `用${log.gave}交换而来` : '通过交换获得') : '通过孵化获得';
    }
    return multi ? `先后消耗 ${ballParts()}后成功捕获` : `仅消耗 ${ballTypes[0].count} 颗${ITEM_NAMES[ballTypes[0].type]}就抓住了`;
  }
  if (log.manual !== undefined) {
    if (!ballTypes.length) return '你直接逃跑了';
    return multi ? `先后消耗 ${ballParts()}后，你选择了逃跑` : `消耗 ${ballTypes[0].count} 颗${ITEM_NAMES[ballTypes[0].type]}后，你选择了逃跑`;
  }
  if (!ballTypes.length) {
    return log.source === 'trade' ? (log.gave ? `用${log.gave}交换而来` : '通过交换获得') : '精灵逃走了';
  }
  return multi ? `消耗 ${ballParts()}，精灵最终逃跑了` : `消耗 ${ballTypes[0].count} 颗${ITEM_NAMES[ballTypes[0].type]}后精灵逃跑了`;
}

// 图鉴详情放大查看：把贴图铺满所在屏（同个体详情页的做法）
function setPokedexZoom(on) {
  const pl = $('pokedexList');
  if (pl) pl.classList.toggle('pokedex-zoom', !!on);
}

// 相遇日志正文（独立页用；详情页只留右上角入口）
function logsContentHtml(logs) {
  if (!logs || logs.length === 0) {
    return '<div style="padding:20px 4px;text-align:center;">暂无任何遭遇日志</div>';
  }
  const sorted = [...logs].sort((a, b) => b.time - a.time);
  let content = '<div style="padding:0 4px;">';
  for (const log of sorted) {
    // 孵化与交换都不消耗球（balls 为空对象），需排除交换来源避免误判为孵化
    const isHatch = log.result === 'caught' && log.source !== 'trade' && Object.values(log.balls).every(v => v === 0);
    let label;
    if (isHatch) {
      label = '☆ 孵化获得';
    } else if (log.result === 'caught') {
      label = log.source === 'fishing' ? '☆ 钓鱼捕获' : (log.source === 'trade' ? (log.npcName ? `和${log.npcName}交换获得` : '☆ 交换获得') : '☆ 捕获成功');
    } else if (log.manual !== undefined) {
      label = log.source === 'fishing' ? '钓鱼遭遇后逃跑' : '主动逃跑';
    } else {
      label = log.source === 'fishing' ? '钓鱼遭遇后逃脱' : '精灵逃跑';
    }
    const typeLabel = (() => {
      // 孵化与交换都不消耗球：不标注「未丢球」
      if (isHatch || log.source === 'trade') return '';
      const cnt = Object.values(log.balls).filter(v => v > 0).length;
      if (cnt <= 1) {
        const bt = Object.entries(log.balls).find(([,v]) => v > 0);
        return bt ? `仅${ITEM_NAMES[bt[0]]}` : '未丢球';
      }
      return '多种球混用';
    })();
    const shinyIcon = '<svg viewBox="0 0 1024 1024" width="10" height="10" style="vertical-align:-1px;color:var(--ui-color);"><use xlink:href="#icon-star"/></svg>';
    content += `<div style="padding:4px 0;border-bottom:1px solid rgba(var(--ui-color-rgb),0.06);">
      <div style="font-size:9px;opacity:0.4;line-height:1.4;">${formatLogTime(log.time)}</div>
      <div >${label}${log.shiny ? ' ' + shinyIcon : ''}${typeLabel ? '，' + typeLabel : ''}</div>
      <div style="font-size:10px;line-height:1.4;">${describeLogEntry(log)}</div>
    </div>`;
  }
  content += '</div>';
  return content;
}

// 详情页当前正在看的编号：获取方式表懒加载回来时，确认还在这一页才补进去
let _curDetailIdx = null;

// 获取途径块：锁着 → 灰显占位；表没到 → 加载中；到了 → 一行小标签
function acqBlockHtml(entries, locked) {
  const head = '<div class="pokedex-acq-title">获取途径</div>';
  if (locked) return head + '<div class="pokedex-acq-locked">？？？（获得后解锁）</div>';
  if (entries == null) return head + '<div class="pokedex-acq-locked">加载中…</div>';
  if (!entries.length) return head + '<div class="pokedex-acq-locked">暂无已知途径</div>';
  return head + '<div class="pokedex-acq-list">' + entries.map((e) =>
    `<span class="pokedex-acq-tag"><b>${e.label}</b>${e.text ? `<span class="pokedex-acq-text">${e.text}</span>` : ''}</span>`).join('') + '</div>';
}
function fillAcqBox(idx, locked) {
  const box = $('pokedexAcqBox');
  if (!box) return;
  if (locked) { box.innerHTML = acqBlockHtml(null, true); return; }
  const rows = acquireEntries(idx);
  if (rows) { box.innerHTML = acqBlockHtml(rows, false); return; }
  box.innerHTML = acqBlockHtml(null, false);
  loadAcquire().then(() => { if (_curDetailIdx === idx && $('pokedexAcqBox')) fillAcqBox(idx, false); }).catch(() => {});
}

// 相遇日志独立页：图鉴详情右上角「相遇日志」进入，返回回到该详情。
// 页内不画标题/返回：接管 appTitle（照孵蛋记录的写法），返回走全局返回链。
let _logsIdx = null;
let _logsPrevTitle = null;
function enterLogsTitle() {
  const t = $('appTitle');
  if (!t || _logsPrevTitle != null) return;
  _logsPrevTitle = { html: t.innerHTML, action: t.dataset.action || '' };
  t.innerHTML = '<svg style="width:16px;height:16px;vertical-align:middle;fill:var(--ui-color);transform:translateY(-1px);" viewBox="0 0 1024 1024"><use xlink:href="#icon-back"/></svg> 相遇日志';
  t.dataset.action = 'back';
}
function leaveLogsTitle() {
  const t = $('appTitle');
  if (t && _logsPrevTitle != null) { t.innerHTML = _logsPrevTitle.html; t.dataset.action = _logsPrevTitle.action; }
  _logsPrevTitle = null;
}
let _detailScroll = 0;
export function isPokedexLogsPage() { return _logsIdx != null; }
export function backFromPokedexLogs() {
  if (_logsIdx == null) return false;
  const i = _logsIdx;
  _logsIdx = null;
  leaveLogsTitle();
  showEncounterLogs(i, true);
  return true;
}
function renderPokedexLogsPage(idx) {
  const list = $('pokedexList');
  if (!list) return;
  stopShinySparkleLoop($('pokedexView')); // 离开详情进日志页：停掉闪光粒子
  _pokedexRenderSeq++;   // 顶掉还没跑完的列表分片：这个容器现在归日志页
  _logsIdx = idx;
  enterLogsTitle();
  let html = '';
    // 进化记录：形态变了不算"新遇见一只"，单独一块放在相遇日志上方
    const evoRows = (gameData.systemLogs || []).filter((g) => g && g.type === 'evolve' && g.details && String(g.details.to) === idx);
    if (evoRows.length) {
      const roster = gameData.roster || [];
      const rows = [...evoRows].reverse().slice(0, 10).map((g) => {
        const from = getPokemonByIndex(g.details.from);
        const me = roster.find((r) => r.id === g.details.id);
        const who = me && me.nickname ? `「${me.nickname}」` : '';
        return `<div style="padding:4px 0;border-bottom:1px solid rgba(var(--ui-color-rgb),0.06);">
          <div style="font-size:9px;opacity:0.4;line-height:1.4;">${formatLogTime(g.time)}</div>
          <div style="font-size:10px;line-height:1.4;">${who}由 ${from ? (from.form || from.name) : g.details.from} 进化而来</div>
        </div>`;
      }).join('');
      html += `<div style="font-size:10px;font-weight:700;padding:6px 4px 2px;">进化记录</div><div style="padding:0 4px;">${rows}</div>`;
    }
  
  html += logsContentHtml((gameData.encounterLogs || {})[idx]);
  list.innerHTML = html;
  list.scrollTop = 0;
}

export function showEncounterLogs(pokemonIndex, fromLogsBack = false) {
  setupFoodTooltip();
  bindPokedexDetailSwipe(); // 详情页手势切上下一只（只需绑一次）
  const idx = String(pokemonIndex);
  if (!gameData.encounterLogs) gameData.encounterLogs = {};
  const poke = getPokemonByIndex(pokemonIndex);
  const caughtEntry = gameData.pokedex[idx];
  const seenCount = caughtEntry?.seen || 0;
  const known = dexKnown(idx, seenCount);
  // 详情页标题显示全名（变体用 form，如"风速狗-洗翠"）；没见过也没获得过才显示？？？
  const displayName = known ? (poke?.form || poke?.name || `#${pokemonIndex}`) : '？？？';
  const list = $('pokedexList');
  if (!list) return;
  stopShinySparkleLoop($('pokedexView')); // 切只/重进详情：先停上一只的闪光粒子
  _pokedexRenderSeq++;   // 顶掉还没跑完的列表分片：这个容器现在归详情页

  setPokedexInLogView(true);
  // 从详情进日志页：记住详情滚动位置，返回时回到原处；从列表进详情：保存列表滚动并滚到顶部
  const pl = $('pokedexList');
  if (pl) {
    if (fromLogsBack) pl.scrollTop = _detailScroll;
    else { pl.dataset.savedScroll = pl.scrollTop; pl.scrollTop = 0; }
  }
  _logsIdx = null;
  // 详情内容直接铺在 #pokedexList 里，网格类必须摘掉，否则详情被排成格子
  $('pokedexView')?.classList.remove('pokedex-box');
  // 隐藏搜索框、表头和进度
  document.querySelector('.pokedex-search').style.display = 'none';
  document.querySelector('.pokedex-header').style.display = 'none';
  const progEl = $('pokedexProgress');
  if (progEl) progEl.style.display = 'none';

  // 构建 HTML：宝可梦素材 + 日志列表
  // 未解锁：组件照常摆出来，数值灰显占位（获得过就解锁，进化得到的算解锁、不算捕获数）
  const locked = !dexUnlocked(idx);
  let html = `<div style="display:flex;align-items:center;justify-content:space-between;gap:1px;padding:6px 5px 2px;">
    <div style="font-size:14px;font-weight:700;min-width:0;display:flex;align-items:center;gap:5px;">
      <span id="pokedexDetailName" class="dex-name-trigger" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="点击查看图鉴编号">${displayName}</span>
      <span id="pokedexDetailDexNo" class="dex-no-reveal">#${idx}</span>
    </div>
    <button class="incubator-log-btn" id="pokedexLogsBtn">相遇日志</button>
  </div>`;
  // 没见过也没获得过：不展示素材
  if (known) {
    html += `<div class="pokedex-detail-head" style="display:flex;gap:8px;padding:2px 3px;align-items:center;">
      <div style="display:flex;flex-direction:column;align-items:center;gap:3px;flex-shrink:0;">
        <div class="poke-img-grid" title="点击放大">
          <img id="logPokeImg" class="poke-img-in-grid" />
          <button class="poke-img-shiny" id="logShinyBtn" type="button" title="切换闪光"><svg viewBox="0 0 1024 1024" width="11" height="11"><use xlink:href="#icon-star"/></svg></button>
        </div>
        ${(poke && poke.genus) ? `<div style="font-size:9px;${locked ? 'opacity:.4;' : ''}">${locked ? '？？？' : poke.genus}</div>` : ''}
        ${(poke && ((poke.eggGroup && poke.eggGroup.length) || poke.noEggGroup)) ? `<div style="font-size:9px;white-space:nowrap;${locked ? 'opacity:.4;' : ''}">${locked ? '？？？' : (poke.noEggGroup ? '未发现蛋组' : poke.eggGroup.join(' '))}</div>` : ''}
      </div>
      <div style="min-width:0;">
        <div style="display:flex;gap:2px;flex-wrap:wrap;margin-bottom:2px;">
          ${(poke && poke.types || []).map(t => `<span class="type-badge" style="background:${TYPE_COLORS[t]||'#888'}">${t}</span>`).join('')}
        </div>
        <div style="font-size:9px;line-height:1.5;">${poke && poke.region ? `<div>地区：${poke.region}</div>` : ''}
        ${genderRatioText(poke) ? `<div>${genderRatioText(poke)}</div>` : ''}
        ${(() => {
          const r = (poke && poke.catchRate !== undefined) ? poke.catchRate : 0.5;
          const rarity = (poke && poke.rarity !== undefined) ? poke.rarity : 0.5;
          if (!locked) {
            return `<div>捕获率：${(r * 100).toFixed(0)}%</div><div>稀有度：${rarity.toFixed(2)}</div>`;
          } else {
            let crLabel;
            if (r <= 0.1) crLabel = '极低';
            else if (r <= 0.25) crLabel = '低';
            else if (r <= 0.45) crLabel = '中低';
            else if (r <= 0.65) crLabel = '中';
            else if (r <= 0.85) crLabel = '中高';
            else crLabel = '高';
            let rLabel;
            if (rarity <= 0.2) rLabel = '常见';
            else if (rarity <= 0.4) rLabel = '一般';
            else if (rarity <= 0.6) rLabel = '稀有';
            else if (rarity <= 0.8) rLabel = '罕见';
            else rLabel = '极稀有';
            return `<div>捕获率：${crLabel}</div><div>稀有度：${rLabel}</div>`;
          }
        })()}
        ${(poke && poke.height != null) ? `<div>身高：${(poke.height/10).toFixed(1)}m</div>` : ''}
        ${(poke && poke.weight != null) ? `<div>体重：${(poke.weight/10).toFixed(1)}kg</div>` : ''}
      </div>
      </div>
      ${(poke && poke.stats && poke.stats.length) ? `<div style="font-size:9px;flex:1;min-width:0;overflow:hidden;">${(() => {
        // stats 为固定顺序数字数组：0=HP, 1=物攻, 2=物防, 3=特攻, 4=特防, 5=速度
        const statNames = ['HP', '攻击', '防御', '特攻', '特防', '速度'];
        const maxStat = 255;
        return poke.stats.map((v, i) => `<div style="display:flex;align-items:center;gap:2px;line-height:1.4;">
          <span style="width:24px;flex-shrink:0;">${statNames[i]||i}</span>
          <span style="width:16px;text-align:right;flex-shrink:0;">${locked ? '？' : v}</span>
          <div style="flex:1;height:4px;background:rgba(var(--ui-color-rgb),0.12);border-radius:2px;overflow:hidden;">
            <div style="height:100%;width:${locked ? 100 : (v/maxStat*100).toFixed(0)}%;background:rgba(var(--ui-color-rgb),${locked ? 0.18 : 0.5});border-radius:2px;"></div>
          </div>
        </div>`).join('') +
        `<div style="display:flex;align-items:center;gap:2px;line-height:1.4;">
          <span style="width:24px;flex-shrink:0;">总和</span>
          <span style="width:16px;text-align:right;flex-shrink:0;">${locked ? '？' : poke.stats.reduce((s, v) => s + v, 0)}</span>
        </div>`;
      })()}</div>` : ''}
    </div>`;
    // 描述文本
    if (poke && poke.description) {
      html += locked
        ? `<div style="font-size:10px;line-height:1.5;padding:2px 0 4px;opacity:.4;">？？？（获得后解锁）</div>`
        : `<div style="font-size:10px;line-height:1.5;padding:2px 0 4px;">${poke.description}</div>`;
    }
    // 喜欢的食物
    if (poke && poke.foods && poke.foods.length && locked) {
      html += `<div style="font-size:10px;line-height:1.6;padding:1px 0 4px;display:flex;align-items:center;opacity:.4;"><span style="flex-shrink:0;">爱吃的食物：</span><span>？？？</span></div>`;
    }
    if (!locked && poke && poke.foods && poke.foods.length) {
      const foodIcons = poke.foods.map(i =>
        `<img class="berry-icon" data-berry="${i}" data-tip="${BERRY_NAMES[BERRY_ICONS[i]]}" alt="树果${i + 1}" style="width:16px;height:16px;vertical-align:middle;cursor:pointer;" />`).join('');
      html += `<div style="font-size:10px;line-height:1.6;padding:1px 0 4px;display:flex;align-items:center;"><span style="flex-shrink:0;">爱吃的食物：</span><span style="display:flex;align-items:center;">${foodIcons}</span></div>`;
    }
    // 拥有数量：仓库中现存个体（含队伍/培育中的）。做成小 tab 卡，点击跳仓库并精确筛出本物种（同交换页「仓库情况」）
    const ownedCount = (gameData.roster || []).filter(p => p.inRoster && isPokemon(p) && String(p.species) === idx).length;
    html += `<button type="button" id="pokedexOwnedTab" class="pokedex-owned-tab" title="查看仓库中拥有的个体"${locked ? ' style="opacity:.4;"' : ''}><span>拥有数量：${ownedCount}</span>${OWNED_ARROW_SVG}</button>`;
    // 获取途径
    html += '<div id="pokedexAcqBox" class="pokedex-acq"></div>';
  }


  list.innerHTML = html;
  _curDetailIdx = idx;
  const detailNameEl = $('pokedexDetailName');
  const detailDexNoEl = $('pokedexDetailDexNo');
  detailNameEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    detailNameEl.style.display = 'none';
    detailDexNoEl?.classList.add('show');
  });
  detailDexNoEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    detailDexNoEl.classList.remove('show');
    if (detailNameEl) detailNameEl.style.display = '';
  });
  fillAcqBox(idx, locked);

  // 右上角「相遇日志」：收进独立页（返回回到本详情）
  $('pokedexLogsBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _detailScroll = $('pokedexList')?.scrollTop || 0;
    renderPokedexLogsPage(idx);
  });

  // 「拥有数量」tab 卡：跳仓库并精确筛出本物种（同交换页「仓库情况」），返回回到本详情页并保留滚动位置
  $('pokedexOwnedTab')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const savedScroll = $('pokedexList')?.scrollTop || 0;
    import('./roster.js').then(m => m.showRosterSearch(idx, () => {
      showView('pokedexView');
      const pl = $('pokedexList');
      if (!pl) return;
      const restore = () => { if (pl.isConnected && _curDetailIdx === idx) pl.scrollTop = savedScroll; };
      restore();
      requestAnimationFrame(restore);
    }));
  });

  // 树果图标走降级链加载（中文文件名直接 <img> 在部分 WebView 下会失败）
  list.querySelectorAll('.berry-icon').forEach(icon => {
    const bi = Number(icon.dataset.berry);
    tryLoadImage(icon, `./items/berries/${BERRY_ICONS[bi]}`);
  });

  // 加载宝可梦素材；点贴图放大查看（再点收起，点放大后的空白处也收起），
  // 右上角星标按钮切换闪光；闪光形态循环播放星星粒子（与个体详情页同款）
  const img = $('logPokeImg');
  if (img && poke) {
    img.dataset.shiny = 'false';
    tryLoadPokemonImage(img, poke, '');
    const shinyBtn = $('logShinyBtn');
    if (shinyBtn) {
      shinyBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const on = img.dataset.shiny !== 'true';
        // 短暂隐藏，用完整 fallback 链加载，加载完再显示
        img.style.visibility = 'hidden';
        const detailIdx = idx;
        tryLoadPokemonImage(img, poke, on ? '_shiny' : '').then(() => {
          // 加载期间可能已经翻到别的条目：旧图已脱离 DOM，别再给新详情起粒子
          if (!img.isConnected || _curDetailIdx !== detailIdx) return;
          img.style.visibility = 'visible';
          img.dataset.shiny = on ? 'true' : 'false';
          shinyBtn.classList.toggle('on', on);
          if (on) startShinySparkleOn($('pokedexView'), img, { cls: 'sm', scale: 0.6 });
          else stopShinySparkleLoop($('pokedexView'));
        });
      });
    }
    const zoomGrid = img.closest('.poke-img-grid');
    const head = list.querySelector('.pokedex-detail-head');
    zoomGrid?.addEventListener('click', (e) => { e.stopPropagation(); setPokedexZoom(!list.classList.contains('pokedex-zoom')); });
    head?.addEventListener('click', () => setPokedexZoom(false));
  }
}

// ---- 详情页切上一只 / 下一只 ----
// 与列表同一筛选池、同一排序顺序取相邻个体，到头 / 到尾不动。
// 只走「认得」的条目：没解锁的详情页是空的，滑进去没意义
function canNavPokedexDetail() {
  return _curDetailIdx != null && _logsIdx == null
    && getCurrentView() === 'pokedexView' && $('pokedexView')?.style.display !== 'none';
}
function navPokedexDetail(dir) {
  if (!canNavPokedexDetail()) return false;
  const pool = pokedexFilteredSorted().sorted
    .filter(p => dexKnown(p.index, (gameData.pokedex?.[p.index]?.seen) || 0));
  const i = pool.findIndex(p => p.index === _curDetailIdx);
  if (i < 0) return false;
  const j = i + dir;
  if (j < 0 || j >= pool.length) return false;
  // 切只不改动「返回列表时的滚动位置」：showEncounterLogs 会按从列表进入重记一次，先存后还原
  const list = $('pokedexList');
  const saved = list?.dataset.savedScroll;
  showEncounterLogs(pool[j].index);
  if (list && saved != null) list.dataset.savedScroll = saved;
  return true;
}

// 手机：详情页左右滑动切上下一只（电脑端走方向键，鼠标拖拽不参与）
// 用 touch 事件：详情内容纵向可滚动，指针事件会被浏览器判定成滚动后发 pointercancel，收不到收尾
let _dexDetailSwipeBound = false;
let _dexSwipeNavAt = 0; // 刚滑动切过只：吞掉紧随其后的一次 click，避免顺带把大图放大
function bindPokedexDetailSwipe() {
  const list = $('pokedexList');
  if (!list || _dexDetailSwipeBound) return;
  _dexDetailSwipeBound = true;
  let sx = 0, sy = 0, st = 0, tracking = false;
  list.addEventListener('touchstart', (e) => {
    tracking = false;
    if (e.touches.length !== 1) return; // 双指缩放不参与
    if (!canNavPokedexDetail()) return;
    if (list.classList.contains('pokedex-zoom')) return; // 大图放大态：这一下是收起
    if (e.target.closest('input, textarea, button')) return; // 从输入框 / 按钮起手不当滑动
    const t = e.touches[0];
    sx = t.clientX; sy = t.clientY; st = Date.now(); tracking = true;
  }, { passive: true });
  list.addEventListener('touchend', (e) => {
    if (!tracking) return;
    tracking = false;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Date.now() - st > 800) return; // 长按不是滑动
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.5) return; // 纵向滚动 / 位移太小
    if (navPokedexDetail(dx < 0 ? 1 : -1)) _dexSwipeNavAt = Date.now();
  }, { passive: true });
  list.addEventListener('touchcancel', () => { tracking = false; }, { passive: true });
  // 滑动收尾的那一下 click 不进详情内容，否则滑到大图上会顺手把图放大
  list.addEventListener('click', (e) => {
    if (Date.now() - _dexSwipeNavAt < 400) { e.stopPropagation(); e.preventDefault(); }
  }, true);
}

// 电脑：详情页左右方向键切上下一只
document.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  if (navPokedexDetail(e.key === 'ArrowRight' ? 1 : -1)) e.preventDefault();
});

export function restorePokedex() {
  stopShinySparkleLoop($('pokedexView')); // 离开图鉴详情：停止闪光粒子循环
  _logsIdx = null;
  leaveLogsTitle();
  _curDetailIdx = null;
  setPokedexZoom(false);  // 并收起放大态
  setPokedexInLogView(false);
  // 恢复搜索框、表头和进度
  document.querySelector('.pokedex-search').style.display = '';
  document.querySelector('.pokedex-header').style.display = '';
  const progEl = $('pokedexProgress');
  if (progEl) progEl.style.display = '';
  showPokedex();
  // 恢复滚动位置（见 restorePokedexScroll）
  restorePokedexScroll(Number($('pokedexList')?.dataset.savedScroll || 0));
}

// 恢复图鉴列表滚动位置：showPokedex 是分片渲染（每帧 120 行），高度没长出来前写 scrollTop 会被浏览器夹住，
// 只能逐帧重写；为了不让用户看到列表一帧帧往下挪，先在恢复期间把列表隐掉，位置站住后再显示
function restorePokedexScroll(top) {
  const list = $('pokedexList');
  if (!list || !(top > 0)) return;
  list.style.visibility = 'hidden';
  let tries = 0;
  const apply = () => {
    const next = $('pokedexList');
    if (!next) return;
    next.scrollTop = top;
    if (Math.abs(next.scrollTop - top) > 1 && ++tries < 60) {
      requestAnimationFrame(apply);
      return;
    }
    next.style.visibility = '';
  };
  requestAnimationFrame(apply);
}

export function matchPinyinPartial(query, pinyin) {
  const q = query.toLowerCase();
  // 按大写字母拆分音节
  const syllables = [];
  let cur = '';
  for (let i = 0; i < pinyin.length; i++) {
    const ch = pinyin[i];
    if (i > 0 && ch >= 'A' && ch <= 'Z' && cur.length > 0) {
      syllables.push(cur.toLowerCase());
      cur = ch.toLowerCase();
    } else {
      cur += ch.toLowerCase();
    }
  }
  if (cur) syllables.push(cur.toLowerCase());
  if (syllables.length === 0) return false;

  // DFS：从 query 第 qIdx 位开始在音节上匹配
  function dfs(sylIdx, qIdx) {
    if (qIdx >= q.length) return true;
    if (sylIdx >= syllables.length) return false;
    const syl = syllables[sylIdx];
    if (q[qIdx] !== syl[0]) return false;
    // 尝试匹配 1~n 个字符（首字母或前半截）
    for (let len = 1; len <= syl.length && qIdx + len <= q.length; len++) {
      if (q.substring(qIdx, qIdx + len) === syl.substring(0, len)) {
        if (dfs(sylIdx + 1, qIdx + len)) return true;
      }
    }
    return false;
  }
  return dfs(0, 0);
}

export function setupPokedexSearch() {
  const input = $('pokedexSearchInput');
  const dropdown = $('pokedexSearchDropdown');
  const clearBtn = $('pokedexSearchClear');
  if (!input || !dropdown) return;

  // 清空按钮只在有输入时显示
  const syncClear = () => {
    if (clearBtn) clearBtn.style.display = input.value.trim() ? '' : 'none';
  };
  syncClear();

  let hideTimer = null;
  let activeIdx = -1; // 键盘高亮的下拉项索引

  // 跳转到目标条目（鼠标点击 / 键盘回车共用）
  const gotoIndex = (idx) => {
    const target = document.querySelector(`.pokedex-entry[data-index="${idx}"]`);
    if (target) {
      target.scrollIntoView({ block: 'center', behavior: 'instant' });
      target.classList.remove('flash');
      void target.offsetHeight; // reflow 让动画重新触发
      target.classList.add('flash');
    }
    input.value = '';
    dropdown.style.display = 'none';
    syncClear();
  };

  // 同步键盘高亮，并让选中项在下拉中可见
  const syncActive = () => {
    const items = dropdown.querySelectorAll('.pokedex-dropdown-item');
    items.forEach((el, i) => el.classList.toggle('active', i === activeIdx));
    items[activeIdx]?.scrollIntoView({ block: 'nearest' });
  };

  input.addEventListener('input', () => {
    syncClear();
    const q = input.value.trim();
    if (!q) { dropdown.style.display = 'none'; return; }

    const upper = q.toUpperCase();
    const seenOf = p => gameData.pokedex?.[p.index]?.seen || 0;
    // 只搜「遇见过或获得过」的条目：没解锁的一律不进下拉，编号也不行
    const matched = allPokemon.filter(p =>
      dexKnown(p.index, seenOf(p)) && (
        p.index.includes(q) ||
        p.name.includes(q) ||
        (p.form || '').includes(q) ||
        p.pinyin.toUpperCase().includes(upper) ||
        p.pinyinInitials.toUpperCase().includes(upper) ||
        matchPinyinPartial(q, p.pinyin)
      )
    ).slice(0, 50); // 最多50条

    if (matched.length === 0) {
      dropdown.style.display = 'none';
      return;
    }

    let html = '';
    for (const p of matched) {
      html += `<div class="pokedex-dropdown-item" data-index="${p.index}">
        <span class="dd-idx">#${p.index}</span>
        <span class="dd-name">${p.form || p.name}</span>
      </div>`;
    }
    dropdown.innerHTML = html;
    dropdown.style.display = '';
    activeIdx = -1;

    // 点击下拉项跳转到目标
    dropdown.querySelectorAll('.pokedex-dropdown-item').forEach(el => {
      el.addEventListener('click', () => gotoIndex(el.dataset.index));
    });
  });

  input.addEventListener('blur', () => {
    hideTimer = setTimeout(() => { dropdown.style.display = 'none'; }, 200);
  });
  input.addEventListener('focus', () => {
    if (hideTimer) clearTimeout(hideTimer);
    if (input.value.trim() && dropdown.children.length > 0) {
      dropdown.style.display = '';
    }
  });

  // 键盘导航：上下方向键选择，回车确定
  input.addEventListener('keydown', (e) => {
    const items = dropdown.querySelectorAll('.pokedex-dropdown-item');
    if (dropdown.style.display === 'none' || items.length === 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); // 阻止输入框光标移动
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      activeIdx = Math.min(Math.max(activeIdx + dir, 0), items.length - 1);
      syncActive();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const idx = items[Math.max(activeIdx, 0)].dataset.index;
      gotoIndex(idx);
    }
  });

  // 清空按钮：清空输入并收起下拉
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      input.value = '';
      dropdown.style.display = 'none';
      syncClear();
      input.focus();
    });
  }
}

// 地区筛选自定义下拉（原为 IIFE，现改为可导出的函数）
export function setupRegionDropdown() {
  const trigger = $('pokedexRegionFilter');
  const label = $('pokedexRegionLabel');
  const dd = $('pokedexRegionDropdown');
  if (!trigger || !label || !dd) return;

  function buildOptions() {
    dd.innerHTML = REGION_OPTIONS.map(r =>
      `<div class="region-dropdown-item${r === label.textContent ? ' active' : ''}" data-region="${r}">${r}</div>`
    ).join('');

    dd.querySelectorAll('.region-dropdown-item').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        label.textContent = el.dataset.region;
        dd.style.display = 'none';
        trigger.classList.remove('open');
        if ($('pokedexView').style.display !== 'none') showPokedex();
      });
    });
  }

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = dd.style.display !== 'none';
    // 关闭所有其它下拉
    document.querySelectorAll('.region-dropdown').forEach(d => d.style.display = 'none');
    document.querySelectorAll('.pokedex-region-select').forEach(s => s.classList.remove('open'));

    if (!open) {
      buildOptions();
      dd.style.display = '';
      trigger.classList.add('open');
    }
  });

  // 点击外部关闭
  document.addEventListener('click', () => {
    dd.style.display = 'none';
    trigger.classList.remove('open');
  });
}

// 图鉴解锁/稀有度/闪光多级筛选下拉：一级=全部/已解锁/未解锁，
// 二级=普通/神兽（hover 弹出三级"闪光"），逻辑与仓库筛选一致
export function setupStatusDropdown() {
  const trigger = $('pokedexStatusFilter');
  const label = $('pokedexStatusLabel');
  const dd = $('pokedexStatusDropdown');
  if (!trigger || !label || !dd) return;

  const STATUS_ORDER = [['', '全部'], ['unlock', '已解锁'], ['lock', '未解锁']];
  // 二级：普通/神兽直接选中；「闪光」hover 展开三级；「非闪」= 不闪光（不限普/神）
  const COMBO_ORDER = [
    ['normal', 'normal', '普通'],
    ['legend', 'normal', '神兽'],
    ['all', 'normal', '非闪'],
  ];
  const SHINY_ORDER = [
    ['normal', 'shiny', '普通闪光'],
    ['legend', 'shiny', '神兽闪光'],
  ];

  function buildOptions() {
    dd.innerHTML = STATUS_ORDER.map(([k, name]) => {
      // 一级：点击即选中该状态全部（legend/shiny 均不区分，用 all 标记）
      if (!k) {
        return `<div class="region-dropdown-item${!_pokedexStatus ? ' active' : ''}" data-status="" data-legend="all" data-shiny="all">全部</div>`;
      }
      // 二级：已解锁完整组合；未解锁只提供普通/神兽（未解锁=未捕获过，肯定非闪，
      // 无需「非闪」/「闪光」子项）
      const comboItems = k === 'lock' ? COMBO_ORDER.slice(0, 2) : COMBO_ORDER;
      const baseCombo = comboItems.map(([lk, shk, cname]) => `
        <div class="region-dropdown-item${_pokedexStatus === k && _pokedexLegend === lk && _pokedexShiny === shk ? ' active' : ''}"
             data-status="${k}" data-legend="${lk}" data-shiny="${shk}">${cname}</div>`).join('');
      const comboHtml = k === 'lock'
        ? baseCombo
        : baseCombo + `
        <div class="roster-filter-item">
          <span class="roster-filter-leaf${_pokedexStatus === k && _pokedexShiny === 'shiny' && _pokedexLegend === 'all' ? ' active' : ''}"
                data-status="${k}" data-legend="all" data-shiny="shiny">闪光</span>
          <span class="roster-filter-arrow">▸</span>
          <div class="roster-sub-menu">
            ${SHINY_ORDER.map(([lk, shk, cname]) => `
            <div class="region-dropdown-item${_pokedexStatus === k && _pokedexLegend === lk && _pokedexShiny === shk ? ' active' : ''}"
                 data-status="${k}" data-legend="${lk}" data-shiny="${shk}">${cname}</div>`).join('')}
          </div>
        </div>`;
      return `<div class="roster-filter-item">
        <span class="roster-filter-src${_pokedexStatus === k && _pokedexLegend === 'all' && _pokedexShiny === 'all' ? ' active' : ''}"
              data-status="${k}">${name}</span>
        <span class="roster-filter-arrow">▸</span>
        <div class="roster-sub-menu">${comboHtml}</div>
      </div>`;
    }).join('');
  }

  function pickItem(el) {
    _pokedexStatus = el.dataset.status || '';
    _pokedexLegend = el.dataset.legend || '';
    _pokedexShiny = el.dataset.shiny || '';
    if (!_pokedexStatus) label.textContent = '全部';
    else {
      // 简化标签：解/锁 · 组合短名
      const statusShort = { unlock: '解', lock: '锁' };
      const comboShort = { 'all|all': '全部', 'normal|normal': '普', 'legend|normal': '神', 'all|normal': '非闪', 'all|shiny': '闪', 'normal|shiny': '普闪', 'legend|shiny': '神闪' };
      label.textContent = `${statusShort[_pokedexStatus]}·${comboShort[`${_pokedexLegend}|${_pokedexShiny}`]}`;
    }
    dd.style.display = 'none';
    trigger.classList.remove('open');
    if ($('pokedexView').style.display !== 'none') showPokedex();
  }

  dd.addEventListener('click', (e) => {
    e.stopPropagation();
    const el = e.target.closest('[data-status][data-legend]');
    if (el) { pickItem(el); return; }
    // 触摸端没有 hover：点这一行（箭头 / 行内空白）就地展开收起子菜单，同一层只留一个展开
    const row = e.target.closest('.roster-filter-item');
    if (row && !e.target.closest('.roster-filter-src') && !e.target.closest('.roster-filter-leaf')) {
      const open = row.classList.contains('open');
      row.parentElement?.querySelectorAll(':scope > .roster-filter-item.open').forEach(r => { r.classList.remove('open', 'flip-left'); });
      row.classList.toggle('open', !open);
      if (!open) {
        // 子菜单向右飞出：放不下就翻到左边
        const sub = row.querySelector(':scope > .roster-sub-menu');
        const panel = row.closest('.screen')?.getBoundingClientRect();
        const r = row.getBoundingClientRect(), sw = sub?.getBoundingClientRect().width || 0;
        row.classList.toggle('flip-left', !!panel && r.right + sw > panel.right - 4);
      } else {
        row.classList.remove('flip-left');
      }
      return;
    }
    // 点一级标题（已解锁 / 未解锁）：直接筛该状态全部，不限普/神/闪
    const srcEl = e.target.closest('.roster-filter-src');
    if (srcEl) pickItem({ dataset: { status: srcEl.dataset.status || '', legend: 'all', shiny: 'all' } });
  });
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = dd.style.display !== 'none';
    document.querySelectorAll('.region-dropdown').forEach(d => d.style.display = 'none');
    document.querySelectorAll('.pokedex-region-select').forEach(s => s.classList.remove('open'));
    if (!open) {
      buildOptions();
      dd.style.display = '';
      trigger.classList.add('open');
    }
  });
  document.addEventListener('click', () => {
    dd.style.display = 'none';
    trigger.classList.remove('open');
  });
}

// 图鉴属性筛选下拉（同仓库）：选项带属性色圆点，选中后标签同步显示属性
export function setupTypeFilter() {
  const trigger = $('pokedexTypeFilter');
  const label = $('pokedexTypeFilterLabel');
  const dd = $('pokedexTypeFilterDropdown');
  if (!trigger || !label || !dd) return;
  const typeList = Object.keys(TYPE_COLORS); // 18 属性
  function typeOption(t) {
    return `<div class="region-dropdown-item${t === _pokedexType ? ' active' : ''}" data-type="${t}">
      <span class="roster-type-dot" style="background:${TYPE_COLORS[t]}"></span>${t}
    </div>`;
  }
  function buildOptions() {
    dd.innerHTML = `<div class="region-dropdown-item${!_pokedexType ? ' active' : ''}" data-type="">全部</div>`
      + typeList.map(typeOption).join('');
    dd.querySelectorAll('.region-dropdown-item').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        _pokedexType = el.dataset.type || '';
        if (_pokedexType) {
          label.innerHTML = `<span class="roster-type-dot" style="background:${TYPE_COLORS[_pokedexType]}"></span>${_pokedexType}`;
        } else {
          label.textContent = '属性';
        }
        dd.style.display = 'none';
        trigger.classList.remove('open');
        if ($('pokedexView').style.display !== 'none') showPokedex();
      });
    });
  }
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = dd.style.display !== 'none';
    document.querySelectorAll('.region-dropdown').forEach(d => d.style.display = 'none');
    document.querySelectorAll('.pokedex-region-select').forEach(s => s.classList.remove('open'));
    if (!open) {
      buildOptions();
      dd.style.display = '';
      trigger.classList.add('open');
    }
  });
  document.addEventListener('click', () => {
    dd.style.display = 'none';
    trigger.classList.remove('open');
  });
}

// ===== 图鉴列表 =====
// 挂机抓到的宝可梦：停在图鉴列表时就地重刷，保留搜索与滚动；详情/相遇日志子页不打扰
window.addEventListener('roster-changed', () => {
  if ($('pokedexView')?.style.display === 'none') return;
  if (isPokedexLogsPage()) return;
  const search = document.querySelector('.pokedex-search');
  if (search && search.style.display === 'none') return; // 在详情页
  const ae = document.activeElement;
  if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) return;
  const list = $('pokedexList');
  const top = list ? list.scrollTop : 0;
  showPokedex();
  // 重刷也是分片渲染，同样用隐藏 + 逐帧回位，避免看到列表自己滚动
  restorePokedexScroll(top);
});

// ===== 盒子（网格）视图 =====
// 格子为正方形，边长 =（容器宽 - 列间距）/ 6。
// grid 的 fr 轨道下 aspect-ratio 推不出高度会让格子塌陷，这里显式写入行高。
function pokedexBoxCellSize(list) {
  const w = list.clientWidth;
  if (!w) return 0;
  const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
  return (w - gap * 5) / 6;
}
function syncPokedexBoxRows() {
  const list = $('pokedexList');
  if (!list) return;
  if (!_pokedexBoxView) { list.style.gridAutoRows = ''; return; }
  const size = pokedexBoxCellSize(list);
  if (size > 0) { list.style.gridAutoRows = size + 'px'; return; }
  // 刚切进页面时容器可能还没布局，下一帧再量
  requestAnimationFrame(() => {
    if (!_pokedexBoxView) return;
    const l = $('pokedexList');
    if (!l) return;
    const s = pokedexBoxCellSize(l);
    if (s > 0) l.style.gridAutoRows = s + 'px';
  });
}
window.addEventListener('resize', () => { if (_pokedexBoxView) syncPokedexBoxRows(); });

// 边框色：神兽金黄（未解锁用淡金，见样式）→ 未解锁灰显 → 已解锁深色 → 仅遇见过浅色。
// 深色按「已解锁」而非「捕获数」判断：进化/孵化/交换获得的没抓到过，但数据已解锁，得跟捕获过的一致
function pokedexBoxFrameClass(p, seen) {
  if (p.legend) return 'dex-frame-legend';
  if (!dexKnown(p.index, seen)) return 'dex-frame-locked';
  if (dexUnlocked(p.index)) return 'dex-frame-caught';
  return 'dex-frame-seen';
}

// 盒子视图单格：只有图标；未解锁用 unknown 灰显，捉到闪光才在右上角挂实心星
function pokedexBoxHtml(p, caughtMap) {
  const entry = caughtMap[p.index];
  const seen = entry?.seen || 0;
  const known = dexKnown(p.index, seen);
  const poke = getPokemonByIndex(p.index);
  const frame = pokedexBoxFrameClass(p, seen);
  const shiny = dexShinyOwned(p.index) ? STAR_FILLED : '';
  const icon = known && poke?.icon
    ? `<img class="pokedex-box-icon" data-icon="${p.index}" alt="" />`
    : `<img class="pokedex-box-icon" data-unknown alt="" />`;
  return `<div class="pokedex-entry pokedex-box-cell ${frame}${known ? '' : ' disabled'}" data-index="${p.index}" data-seen="${known ? '1' : '0'}">${icon}<span class="pokedex-box-idx">#${p.index}</span><span class="pokedex-box-star">${shiny}</span></div>`;
}

// 图标懒加载：进入视口（含预载带）才请求；未解锁的直接挂 unknown
let _pokedexIconObs = null;
function observePokedexIcon(img) {
  if (img.hasAttribute('data-unknown')) { tryLoadImage(img, 'pokemon-data/icon/unknown.png'); return; }
  const list = $('pokedexList');
  if (!('IntersectionObserver' in window) || !list) {
    const poke = getPokemonByIndex(img.dataset.icon);
    if (poke?.icon) tryLoadImage(img, poke.icon);
    return;
  }
  if (!_pokedexIconObs) {
    _pokedexIconObs = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        _pokedexIconObs.unobserve(en.target);
        const poke = getPokemonByIndex(en.target.dataset.icon);
        if (poke?.icon) tryLoadImage(en.target, poke.icon);
      }
    }, { root: list, rootMargin: '200px 0px' });
  }
  _pokedexIconObs.observe(img);
}

// 右键菜单：列表 / 盒子（网格）视图切换，选择持久化
function togglePokedexBoxView() {
  _pokedexBoxView = !_pokedexBoxView;
  try { localStorage.setItem('pokedexBoxView', _pokedexBoxView ? '1' : '0'); } catch (e) {}
  showPokedex();
}

let _pokedexCtxUnwatch = null;
function hidePokedexContextMenu() {
  const menu = document.getElementById('pokedexCtxMenu');
  if (menu) menu.style.display = 'none';
  _pokedexCtxUnwatch?.();
  _pokedexCtxUnwatch = null;
}
function showPokedexContextMenu(x, y) {
  let menu = document.getElementById('pokedexCtxMenu');
  if (!menu) {
    menu = document.createElement('div');
    menu.id = 'pokedexCtxMenu';
    menu.className = 'shop-ctx-menu';
    document.body.appendChild(menu);
  }
  menu.innerHTML = `<div class="shop-ctx-item" data-action="boxView">${_pokedexBoxView ? '列表视图' : '盒子视图'}</div>`;
  const { x: lx, y: ly } = logicViewport(x, y); // zoom 下还原逻辑坐标
  const b = popupBounds(); // 夹紧在机身内
  menu.style.left = Math.min(lx, b.right - 120) + 'px';
  menu.style.top = Math.min(ly, b.bottom - 40) + 'px';
  menu.style.display = 'block';
  menu.onclick = (e) => {
    const act = e.target.closest('[data-action]')?.dataset.action;
    hidePokedexContextMenu();
    if (act === 'boxView') togglePokedexBoxView();
  };
  _pokedexCtxUnwatch?.();
  _pokedexCtxUnwatch = watchOutsidePress(menu, hidePokedexContextMenu);
}

// 图鉴列表当前的筛选 + 排序结果；列表渲染与详情页切上下一只共用同一池子，保证顺序一致
function pokedexFilteredSorted() {
  const caughtMap = gameData.pokedex || {};
  const regionLabel = $('pokedexRegionLabel')?.textContent || '';
  const regionFilter = regionLabel === '全部地区' ? '' : regionLabel;
  let filtered = regionFilter ? allPokemon.filter(p => p.region === regionFilter) : allPokemon;
  // 多级筛选：解锁/未解锁 → 完整组合（全部/普通/神兽/闪光/普通闪光/神兽闪光）
  // legend/shiny 用 all=不限，normal=非，legend/shiny=是
  const st = _pokedexStatus, lg = _pokedexLegend, sh = _pokedexShiny;
  if (st === 'unlock') filtered = filtered.filter(p => dexUnlocked(p.index));
  else if (st === 'lock') filtered = filtered.filter(p => !dexUnlocked(p.index));
  if (lg === 'legend') filtered = filtered.filter(p => p.legend === true);
  else if (lg === 'normal') filtered = filtered.filter(p => p.legend !== true);
  if (sh === 'shiny') filtered = filtered.filter(p => dexShinyOwned(p.index));
  else if (sh === 'normal') filtered = filtered.filter(p => !dexShinyOwned(p.index));
  // 属性筛选：含有目标属性的宝可梦都筛出来（单属性/双属性均可命中）
  if (_pokedexType) filtered = filtered.filter(p => (p.types || []).includes(_pokedexType));
  // 排序（by=null 时按默认图鉴编号 index 升序）
  const sortBy = _pokedexSortBy;
  const sorted = [...filtered].sort((a, b) => {
    let va, vb;
    if (sortBy === null || sortBy === 'index') { va = a.index; vb = b.index; }
    else if (sortBy === 'name') { va = a.name; vb = b.name; }
    else { va = caughtMap[a.index]?.[sortBy] || 0; vb = caughtMap[b.index]?.[sortBy] || 0; }
    if (typeof va === 'string') {
      // index 按「编号-变体号」分段数字比较，避免 0493-1 → 0493-10 → 0493-2
      if (sortBy === null || sortBy === 'index') {
        const pa = va.split('-').map(Number);
        const pb = vb.split('-').map(Number);
        for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
          const diff = (pa[i] || 0) - (pb[i] || 0);
          if (diff !== 0) return diff * _pokedexSortDir;
        }
        return 0;
      }
      return va.localeCompare(vb) * _pokedexSortDir;
    }
    return (va - vb) * _pokedexSortDir;
  });
  return { filtered, sorted };
}

export function showPokedex() {
  pushNav('pokedexView');
  const list = $('pokedexList');
  if (!list) return;
  // 盒子 / 列表视图：容器类驱动表头与网格布局
  $('pokedexView')?.classList.toggle('pokedex-box', _pokedexBoxView);
  syncPokedexBoxRows();
  const caughtMap = gameData.pokedex || {};
  const { filtered, sorted } = pokedexFilteredSorted();
  // 更新捕获进度
  const progEl = $('pokedexProgress');
  if (progEl) {
    const total = filtered.length;
    const seen = filtered.filter(p => (caughtMap[p.index]?.seen||0) > 0).length;
    const unlocked = filtered.filter(p => dexUnlocked(p.index)).length;
    progEl.textContent = `已相遇 ${seen}/${total}  ·  已解锁 ${unlocked}/${total}`;
  }
  const rowHtmlFor = (p) => {
    const entry = caughtMap[p.index];
    const seen = entry?.seen || 0;
    const caught = entry?.caught || 0;
    const shinySeen = entry?.shinySeen || 0;
    const shinyCaught = entry?.shinyCaught || 0;
    // 星标按「持有过」给：进化得到的形态也算拥有
    const shinyTag = dexUnlocked(p.index) ? (dexShinyOwned(p.index) ? STAR_FILLED : STAR_OUTLINE) : '';
    // 获得过（哪怕没在野外遇见过）就显示真名——与详情页同一口径
    const known = dexKnown(p.index, seen);
    return `<div class="pokedex-entry${known ? '' : ' disabled'}" data-index="${p.index}" data-seen="${known ? '1' : '0'}">
      <span class="pokedex-star">${shinyTag}</span>
      <span class="pokedex-idx">#${p.index}</span>
      <span class="pokedex-name">${known ? p.name : '？？？'}</span>
      <span class="pokedex-stat">${seen}</span>
      <span class="pokedex-stat">${caught}</span>
      <span class="pokedex-stat">${shinySeen}</span>
      <span class="pokedex-stat">${shinyCaught}</span>
    </div>`;
  };
  // 分片渲染：上千行一次 innerHTML 会在切页那一刻占住主线程（双屏下上屏跟着掉帧）
  const seq = ++_pokedexRenderSeq;
  const box = _pokedexBoxView;
  list.innerHTML = '';
  let i = 0;
  const step = () => {
    if (seq !== _pokedexRenderSeq || !list.isConnected) return;
    const rows = [];
    const end = Math.min(i + 120, sorted.length);
    for (; i < end; i++) rows.push(box ? pokedexBoxHtml(sorted[i], caughtMap) : rowHtmlFor(sorted[i]));
    const tmp = document.createElement('div');
    tmp.innerHTML = rows.join('');
    for (const el of Array.from(tmp.children)) {
      list.appendChild(el);
      if (box) {
        const img = el.querySelector('.pokedex-box-icon');
        if (img) observePokedexIcon(img);
      }
    }
    if (i < sorted.length) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  // 点击条目弹出遭遇日志（仅已看到过的）
  list.onclick = (e) => {
    const entry = e.target.closest('.pokedex-entry');
    if (entry && entry.dataset.seen === '1') showEncounterLogs(entry.dataset.index);
  };
  // 右键菜单：切换列表 / 盒子视图
  list.oncontextmenu = (e) => {
    e.preventDefault();
    showPokedexContextMenu(e.clientX, e.clientY);
  };
  // 表头点击排序
  sortHeaderClick();
  // 标记当前排序列
  const header = document.querySelector('.pokedex-header');
  if (header) {
    header.querySelectorAll('[data-sort]').forEach(el => el.classList.remove('sort-asc', 'sort-desc'));
    const cur = header.querySelector(`[data-sort="${_pokedexSortBy}"]`);
    if (cur) cur.classList.add(_pokedexSortDir === 1 ? 'sort-asc' : 'sort-desc');
  }
  showView('pokedexView');
}

export function sortHeaderClick() {
  const header = document.querySelector('.pokedex-header');
  if (!header) return;
  header.onclick = (e) => {
    const span = e.target.closest('[data-sort]');
    if (!span) return;
    const field = span.dataset.sort;
    // 3 段 toggle：升序 → 降序 → 回到默认（index 升序）
    if (_pokedexSortBy === field) {
      if (_pokedexSortDir === 1) setPokedexSortDir(-1);        // 升序 → 降序
      else { setPokedexSortBy(null); setPokedexSortDir(1); }   // 降序 → 回到默认
    } else {
      setPokedexSortBy(field);
      setPokedexSortDir(1);   // 新字段默认升序
    }
    // 更新表头指示符（null=默认时不标记任何列）
    header.querySelectorAll('[data-sort]').forEach(el => el.classList.remove('sort-asc', 'sort-desc'));
    const cur = header.querySelector(`[data-sort="${_pokedexSortBy}"]`);
    if (cur) cur.classList.add(_pokedexSortDir === 1 ? 'sort-asc' : 'sort-desc');
    showPokedex();
  };
}
