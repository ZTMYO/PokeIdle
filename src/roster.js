// ===== 宝可梦仓库 =====
// 查看当前拥有的每只宝可梦个体（个体值/闪光/来源/在仓状态），
// 交互与图鉴对齐：搜索 / 来源筛选 / 表头排序 / 点击进入个体详情，详情页可返回列表。
import { $, showView, getCurrentView, getAppChannelView, tryLoadImage, tryLoadPokemonImage, showConfirmBar, hideConfirmBar, updateBackpack, updateStats, logicViewport, viewportToLogic, popupBounds, isDualLayout, isStageView, closeAppArea, watchOutsidePress } from './ui.js';
import { gameData, allPokemon, getPokemonByIndex, isTmUnlocked, getNature, pushNav, resetNav, saveGame, addSystemLog, setPokedexInLogView, ensureGender, genderBadge, isPokemon, phase, dexUnlocked, ivOf, effIvTotal, effPerfectCount, applyCrown, IV_STATS } from './state.js';
import { TYPE_COLORS, typeIconColor, itemIconSrc, MINT_KEYS } from './items.js';
import { pokemonSourceBadge } from './badges.js';
import { createRainbowSprite } from './rainbow-fx.js';
import { playPurify } from './purify-view.js';
import { evolutionRows, applyEvolution, condItems, moveCondText, evoPreEvos, evolutionData, loadEvolution, stoneSources } from './evolution.js';
import { playEvolution } from './evo-view.js';
import { playStir } from './stir-view.js';
import { matchPinyinPartial, describeLogEntry } from './pokedex.js';
import { REGION_CYCLE, EXP_CANDY_XP, RELEASE_XP_RATE, MAX_LEVEL, MINT_NATURES, ITEM_NAMES, alcremieSuffix, evoShortName, ALCREMIE_DECOS, ALCREMIE_FORM_INDEX } from './config.js';
import { showGoodbyeConfirm, startShinySparkleOn, stopShinySparkleLoop } from './animation.js';
import { chooseMoves, fallbackMoves } from './moves.js';
import { NATURES } from './battle-core.js';
import { setupSourceFilter } from './filters.js';
import { openShareCard } from './share-card.js';

// 获得来源 → 中文
// 大量出没（mass）本质也是野生遭遇，显示与筛选均归入「野生」，不单列筛选项
const SOURCE_NAMES = { normal: '野生', mass: '大量出没', twist: '时空扭曲', fishing: '钓鱼', egg: '孵蛋', honey: '甜甜蜜', trade: '交换' };

// 个体当前被哪些玩法占用：训练 / 饲育屋 / 队伍 / 派遣（可多状态并存）
const OCCUPY_TAGS = { training: '训练中', nursery: '繁育中', team: '队伍中', dispatch: '派遣中' };
function pokemonOccupancy(p) {
  const keys = [];
  if ((gameData.training?.slots || []).some(s => s && s.id === p.id)) keys.push('training');
  const ew = gameData.activity?.['egg-week'];
  const ewBusy = ew && (!ew.eventTo || Date.now() < ew.eventTo)
    && (ew.parents || []).some(s => s && (s.id || s) === p.id);
  if ((gameData.nursery?.parents || []).some(s => s && s.id === p.id) || ewBusy) keys.push('nursery');
  if ((gameData.teams || []).some(t => (t.ids || []).includes(p.id))) keys.push('team');
  if ((gameData.dispatch?.slots || []).some(s => s && s.id === p.id)) keys.push('dispatch');
  return keys;
}
function memberStatusTags(p) {
  const keys = pokemonOccupancy(p);
  if (!keys.length) return '';
  return keys.map(k => `<span class="roster-status-tag">${OCCUPY_TAGS[k]}</span>`).join('');
}
// 六围个体值明细（键 → 显示名）
const IV_KEYS = [['hp', 'HP'], ['atk', '攻击'], ['def', '防御'], ['spa', '特攻'], ['spd', '特防'], ['spe', '速度']];

// 性格 key → 中文名
function natureText(key) {
  const n = getNature(key);
  return n ? n.cn : '未知';
}

// 性格 key → 增益说明（与 battle-core NATURES 一致：stats 下标 1 攻 2 防 3 特攻 4 特防 5 速，0=HP 不修正）
// 加/减效果各占一行，方便 tooltip 换行展示
const _NATURE_STAT_CN = ['HP', '攻击', '防御', '特攻', '特防', '速度'];
function natureBoostText(key) {
  const n = NATURES[key];
  if (!n) return '无性格修正';
  const parts = [];
  // 全角 ＋/－ 与中文等宽，保证换行两行对齐
  if (n.up) parts.push(`${_NATURE_STAT_CN[n.up]}＋10%`);
  if (n.down) parts.push(`${_NATURE_STAT_CN[n.down]}－10%`);
  return parts.join('\n');
}

// 六维个体值 → 六边形雷达图
function ivHexagon(p) {
  const cx = 50, cy = 50, r = 34;
  const pt = (i, ratio) => {
    const a = (Math.PI / 180) * (-90 + 60 * i);
    return [cx + r * ratio * Math.cos(a), cy + r * ratio * Math.sin(a)];
  };
  const poly = ratio => IV_KEYS.map((_, i) => pt(i, ratio).map(n => n.toFixed(1)).join(',')).join(' ');
  const data = IV_KEYS.map(([k], i) => {
    const v = ivOf(p, k);
    return pt(i, v / 31).map(n => n.toFixed(1)).join(',');
  }).join(' ');
  const axes = IV_KEYS.map((_, i) => {
    const [x, y] = pt(i, 1);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(var(--ui-color-rgb),0.15)" stroke-width="0.5"/>`;
  }).join('');
  const labels = IV_KEYS.map(([, label], i) => {
    // 纵向两轴（HP/特攻）的标签向顶/底角靠拢，压缩雷达图上下留白
    const [x, y] = pt(i, (i === 0 || i === 3) ? 1.16 : 1.32);
    return `<text x="${x.toFixed(1)}" y="${(y + 2).toFixed(1)}" text-anchor="middle" font-size="6.5" fill="var(--ui-color)">${label}</text>`;
  }).join('');
  const dots = IV_KEYS.map(([k], i) => {
    const v = ivOf(p, k);
    const [x, y] = pt(i, v / 31);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.7" fill="var(--ui-color)"/>`;
  }).join('');
  return `<svg viewBox="0 6 100 88" class="roster-hex">
    <polygon points="${poly(0.34)}" fill="none" stroke="rgba(var(--ui-color-rgb),0.18)" stroke-width="0.5"/>
    <polygon points="${poly(0.67)}" fill="none" stroke="rgba(var(--ui-color-rgb),0.18)" stroke-width="0.5"/>
    <polygon points="${poly(1)}" fill="none" stroke="rgba(var(--ui-color-rgb),0.18)" stroke-width="0.5"/>
    ${axes}
    <polygon points="${data}" fill="rgba(var(--ui-color-rgb),0.22)" stroke="var(--ui-color)" stroke-width="1.2"/>
    ${dots}
    ${labels}
  </svg>`;
}

let _sortBy = null;    // 当前排序列：null=默认时间降序 | index | name | iv | level
let _sortDir = -1;     // 1 升序 / -1 降序
let _srcFilter = '';    // 来源筛选：''=全部 | normal/fishing/egg/trade/twist
let _legendFilter = ''; // 稀有度：''=不限 | normal(普通) | legend(神兽)
let _shinyFilter = '';  // 闪光：''=不限 | normal(非闪光) | shiny(闪光)
let _variantFilter = ''; // 外观变体（时空扭曲）：''=不限 | any(全部变体) | rgb | polluted
let _typeFilter = '';  // 属性筛选（''=全部）
let _regionFilter = ''; // 地区筛选（''=全部）
let _advFilter = null;  // 高级筛选配置（null=未启用）：{ poke, q, src, legend, shiny, variant, type, region, lvMin, lvMax, ivMin, ivMax, ivCount, gender, evolvable, lock, ball }
let _advFromSearch = false; // 当前高级筛选是「仓库情况」借用来做精确匹配的（离开时还原 _advPrevForSearch）
let _advPrevForSearch = null;
let _detailId = null;  // 当前详情个体 id（非空=处于详情页）
let _detailFromView = null; // 详情跳转来源（捕获/孵蛋后“查看详情”进入时记录，返回列表后再返回时优先回来源）
let _detailReturnFn = null; // 从悬赏提交/交换选择列表进入详情时注册的返回回调（返回时恢复来源列表）
let _detailJumpedToPokedex = false; // 详情页跳转图鉴中（返回键应先回详情页，再按来源返回）
let _detailEvoAllowed = false; // 详情页是否允许「改性格 / 点进化」：只有从宝可梦 app 列表点行进来才允许；进化链本身各处都展示，挑一只来用的入口只是不给操作
let _picker = null; // 选取模式：配队/训练/限时活动点击空位跳转仓库选择，{ mode:'team'|'train'|'activity', slot, from, exclude[] }
let _crownPickFrom = null; // 背包王冠入口：选中个体进详情后，返回要回到「选择宝可梦使用王冠」列表而非仓库列表
let _featherPickFrom = null; // 背包虹色之羽入口：返回要回到「选择污染宝可梦」列表
let _rosterIconObs = null; // 列表图标懒加载观察器：滚动进入视口（含预载带）才加载，避免大仓库并发请求打爆资源
let _boxView = false;      // 盒子（网格）视图：右键菜单切换，选择记到 localStorage
try { _boxView = localStorage.getItem('rosterBoxView') === '1'; } catch (e) {}

// 个体值总和 / V 数：都按有效值算（王冠练满的按 31，见 state.js ivOf）
function ivSum(p) { return effIvTotal(p); }
function perfectIvCount(p) { return effPerfectCount(p); }

function srcName(s) { return SOURCE_NAMES[s] || s || '野生'; }

// 详情大图放大：给 #rosterList 加类，隐掉本页其余内容、让图在所在屏内居中（再点收起）
function setDetailZoom(on) {
  const list = $('rosterList');
  if (list) list.classList.toggle('roster-zoom', !!on);
}

function fmtTime(ts) {
  const d = new Date(ts);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// 在仓个体列表（只含宝可梦：蛋条目不占仓库，仅孵蛋器「宝可梦蛋」列表可查看/放入）
function inRoster() {
  return (gameData.roster || []).filter(p => p.inRoster && isPokemon(p));
}

// 显示名：优先昵称，回退物种名
function rosterName(p) {
  if (p.nickname) return p.nickname;
  const poke = getPokemonByIndex(String(p.species));
  return poke ? poke.name : `#${p.species}`;
}

// 搜索词是否命中该个体（名称/拼音/首字母）
function matchesQuery(p, q) {
  if (!q) return true;
  const poke = getPokemonByIndex(String(p.species));
  if (!poke) return true;
  const upper = q.toUpperCase();
  return String(p.species).includes(q) ||   // 图鉴编号（含变体后缀）直接匹配
    poke.name.includes(q) ||
    (poke.form || '').includes(q) ||   // 形态全名（如「超级基格尔德」）也能直接搜到
    poke.pinyin.toUpperCase().includes(upper) ||
    poke.pinyinInitials.toUpperCase().includes(upper) ||
    matchPinyinPartial(q, poke.pinyin) ||
    (p.nickname && p.nickname.includes(q));  // 中文昵称匹配，拼音不参与
}

// 当前筛选后的个体池：普通工具筛选 或 高级筛选二选一（批量全选共用同一逻辑）
// 「可进化」筛选用：有进化空间的物种编号，含超级进化 / 超极巨，按表缓存
let _evoCapableSet = null;
function evoCapableSet() {
  const T = evolutionData();
  if (!T) return null;
  if (!_evoCapableSet) {
    _evoCapableSet = new Set(Object.keys(T.edges || {}));
    for (const f of Object.keys(T.stones || {})) for (const s of stoneSources(f)) _evoCapableSet.add(s);
  }
  return _evoCapableSet;
}
// 现在就能进化：至少有一条进化行的条件全齐，等级 / 道具 / 糖果币 / 地区 / 招式 / 性别都算
function canEvolveNow(p) {
  const cap = evoCapableSet();
  if (!cap || !cap.has(String(p.species))) return false;
  if (!_moveData || !_learnset) return false;   // 招式条件是判定的一部分，数据没到先不算"能进化"
  const carried = new Set(currentMoveIds(p).filter((m) => m != null).map(String));
  return evolutionRows(p, { moveIds: carried, moveData: _moveData }).some((r) => r.ok);
}
// 筛选要用进化表 + 招式表：没加载就补上、加载完自动重画，并清掉物种缓存
function ensureEvoDataForFilter() {
  if (evolutionData() && _moveData && _learnset) return;
  Promise.all([ensureMoveData(), loadEvolution()]).then(() => { _evoCapableSet = null; renderList(); }).catch(() => {});
}

function currentFilterPool() {
  let pool = inRoster();
  // 批量放生：锁定的个体和被训练/饲育/队伍/派遣占用的个体整个不参与——列表里不出现、搜索也搜不到、全选也选不上
  if (_batchRelease) pool = pool.filter(p => !p.locked && !pokemonOccupancy(p).length);
  const adv = _advFilter;
  if (adv) {
    // 高级筛选：名称/来源/稀有度/闪光/变体/属性/地区/等级/个体值/性别
    if (adv.poke) pool = pool.filter(p => String(p.species) === adv.poke); // 下拉点选精确到某一只
    else if (adv.q) pool = pool.filter(p => matchesQuery(p, adv.q));
    if (adv.src) pool = pool.filter(p =>
      adv.src === 'normal' ? p.source === 'normal'
        : adv.src === 'mass' ? p.source === 'mass' : p.source === adv.src);
    if (adv.ball) pool = pool.filter(p => p.ball === adv.ball);
    if (adv.legend) {
      pool = pool.filter(p => {
        const isLegend = getPokemonByIndex(String(p.species))?.legend === true;
        return adv.legend === 'legend' ? isLegend : !isLegend;
      });
    }
    if (adv.shiny) pool = pool.filter(p => adv.shiny === 'square' ? !!p.squareShiny : adv.shiny === 'shiny' ? !!p.shiny : !p.shiny);
    if (adv.variant) pool = pool.filter(p => {
      if (adv.variant === 'none') return !p.variant;
      return p.variant === adv.variant;
    });
    if (adv.type && adv.type.length) pool = pool.filter(p => {
      const poke = getPokemonByIndex(String(p.species));
      const ts = (poke && poke.types) || [];
      return adv.type.every(t => ts.includes(t));
    });
    if (adv.region) pool = pool.filter(p => {
      const poke = getPokemonByIndex(String(p.species));
      return poke?.region === adv.region;
    });
    if (adv.lvMin !== '') pool = pool.filter(p => (p.level || 1) >= Number(adv.lvMin));
    if (adv.lvMax !== '') pool = pool.filter(p => (p.level || 1) <= Number(adv.lvMax));
    if (adv.ivMin !== '') pool = pool.filter(p => ivSum(p) >= Number(adv.ivMin));
    if (adv.ivMax !== '') pool = pool.filter(p => ivSum(p) <= Number(adv.ivMax));
    if (adv.ivCount !== '' && adv.ivCount != null) pool = pool.filter(p => perfectIvCount(p) === Number(adv.ivCount));
    if (adv.gender) pool = pool.filter(p => ensureGender(p) === adv.gender);
    if (adv.evolvable) pool = pool.filter(canEvolveNow);
    if (adv.lock) pool = pool.filter(p => adv.lock === 'locked' ? !!p.locked : !p.locked);
  } else {
    // 普通模式：来源 → 稀有度 → 闪光 →（时空扭曲）变体 → 属性 → 地区 → 搜索词
    // 大量出没（mass）归入「野生」（normal）；时空扭曲（twist）单列来源
    const q = ($('rosterSearchInput')?.value || '').trim();
    if (_srcFilter) pool = pool.filter(p => _srcFilter === 'normal' ? (p.source === 'normal' || p.source === 'mass') : p.source === _srcFilter);
    if (_legendFilter) {
      pool = pool.filter(p => {
        const poke = getPokemonByIndex(String(p.species));
        const isLegend = poke?.legend === true;
        return _legendFilter === 'legend' ? isLegend : !isLegend;
      });
    }
    if (_shinyFilter) pool = pool.filter(p => _shinyFilter === 'shiny' ? p.shiny : !p.shiny);
    // 外观变体筛选：any=含任一变体，rgb/polluted=指定变体
    if (_variantFilter) {
      pool = pool.filter(p => _variantFilter === 'any' ? !!p.variant : p.variant === _variantFilter);
    }
    // 属性筛选：含有目标属性的宝可梦都筛出来（单属性/双属性均可命中）
    if (_typeFilter) pool = pool.filter(p => {
      const poke = getPokemonByIndex(String(p.species));
      return poke?.types?.includes(_typeFilter);
    });
    // 地区筛选
    if (_regionFilter) pool = pool.filter(p => {
      const poke = getPokemonByIndex(String(p.species));
      return poke?.region === _regionFilter;
    });
    // 搜索
    if (q) pool = pool.filter(p => matchesQuery(p, q));
  }
  // 选取模式：排除已在队伍/训练中的个体
  if (_picker?.exclude?.length) {
    const ex = new Set(_picker.exclude);
    pool = pool.filter(p => !ex.has(p.id));
  }
  // 选取模式（配队/训练）：蛋不可作为宝可梦使用（M3 全站过滤）
  if (_picker) pool = pool.filter(p => isPokemon(p));
  // 虹色之羽只作用于污染个体
  if (_picker?.mode === 'rainbow') pool = pool.filter(p => p.variant === 'polluted');
  return pool;
}

// 过滤 + 排序 + 渲染列表
// 挂机抓到的宝可梦：停在仓库列表时就地重刷，保留筛选与滚动；放入/详情/配招子流程中不打扰
window.addEventListener('roster-changed', () => {
  if ($('rosterView')?.style.display === 'none') return;
  if (isRosterPicking() || isRosterInDetail() || isRosterInMoveEdit()) return;
  const ae = document.activeElement;
  if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) return; // 正在搜索，别动
  const list = $('rosterList');
  const top = list ? list.scrollTop : 0;
  renderList();
  // 渲染过程中滚动会被重置，等两帧后高度成型再写回（同步写会被浏览器夹回 0）
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const next = $('rosterList');
    if (next) next.scrollTop = top;
  }));
});

// 盒子视图：格子为正方形，边长 =（容器宽 - 列间距）/ 6。
// grid 的 fr 轨道下 aspect-ratio 推不出高度会让格子塌陷，这里显式写入行高。
function boxCellSize(list) {
  const w = list.clientWidth;
  if (!w) return 0;
  const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
  return (w - gap * 5) / 6;
}
function syncBoxRows() {
  const list = $('rosterList');
  if (!list) return;
  if (!_boxView) { list.style.gridAutoRows = ''; return; }
  const size = boxCellSize(list);
  if (size > 0) { list.style.gridAutoRows = size + 'px'; return; }
  // 刚切进页面时容器可能还没布局，下一帧再量
  requestAnimationFrame(() => {
    if (!_boxView) return;
    const l = $('rosterList');
    if (!l) return;
    const s = boxCellSize(l);
    if (s > 0) l.style.gridAutoRows = s + 'px';
  });
}
window.addEventListener('resize', () => { if (_boxView) syncBoxRows(); });

// 当前池的排序结果：列表渲染与详情页「上一只 / 下一只」共用同一顺序
function sortPool(pool) {
  return [...pool].sort((a, b) => {
    let va, vb;
    if (_sortBy === 'index') {
      va = a.species; vb = b.species;
    } else if (_sortBy === 'name') {
      va = getPokemonByIndex(String(a.species))?.name || '';
      vb = getPokemonByIndex(String(b.species))?.name || '';
    } else if (_sortBy === 'iv') {
      va = ivSum(a); vb = ivSum(b);
    } else if (_sortBy === 'level') {
      va = a.level || 1; vb = b.level || 1;
    } else {
      va = a.obtainedAt; vb = b.obtainedAt;
    }
    if (typeof va === 'string') return va.localeCompare(vb) * _sortDir;
    return (va - vb) * _sortDir;
  });
}

function renderList() {
  const list = $('rosterList');
  if (!list) return;
  setDetailZoom(false);
  // 盒子 / 列表视图：容器类驱动表头隐藏与网格布局
  $('rosterView')?.classList.toggle('roster-box', _boxView);
  syncBoxRows();
  // 懒加载图标观察器：监听 #rosterList 视口（含预载带），回调加载后自动解除观察
  if ('IntersectionObserver' in window && !_rosterIconObs) {
    _rosterIconObs = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        _rosterIconObs.unobserve(en.target);
        const poke = getPokemonByIndex(en.target.dataset.icon);
        if (poke?.icon) tryLoadImage(en.target, poke.icon);
      }
    }, { root: list, rootMargin: '200px 0px' });
  }
  const pool = currentFilterPool();
  // 全选按钮仅在批量放生模式下显示（右上角）
  const selAllBtn = $('rosterSelectAll');
  if (selAllBtn) selAllBtn.style.display = _batchRelease ? '' : 'none';
  // 进度显示（与图鉴顶部统计一致的样式）
  const prog = $('rosterProgress');
  if (prog) {
    if (_picker) {
      prog.textContent = _picker.label
        ? `${_picker.label} · 共 ${pool.length} 只`
        : _picker.mode === 'team'
          ? `选择加入队伍 · 共 ${pool.length} 只`
          : _picker.mode === 'train'
            ? `选择放入训练 · 共 ${pool.length} 只`
            : _picker.mode === 'activity'
              ? `选择要上交的宝可梦 · 共 ${pool.length} 只`
              : _picker.mode === 'expcandy'
                ? `选择宝可梦使用经验糖果 · 共 ${pool.length} 只`
                : _picker.mode === 'crown'
                  ? `选择宝可梦使用王冠 · 共 ${pool.length} 只`
                  : _picker.mode === 'rainbow'
                    ? `选择污染宝可梦使用虹色之羽 · 共 ${pool.length} 只`
                    : `选择放入饲育屋 · 共 ${pool.length} 只`;
    } else if (_batchRelease) {
      prog.textContent = '请点击选中你要放生的宝可梦';
    } else {
      const total = inRoster().length;
      const shinyCount = inRoster().filter(p => p.shiny).length;
      const inAdv = !!_advFilter;
      const basicFilter = _srcFilter || _legendFilter || _shinyFilter || _variantFilter || _typeFilter || _regionFilter
        || ($('rosterSearchInput')?.value || '').trim();
      prog.textContent = inAdv || basicFilter
        ? `共 ${total} 只 · 匹配 ${pool.length} 只`
        : `共 ${total} 只 · 闪光 ${shinyCount} 只`;
    }
  }
  // 排序
  const sorted = sortPool(pool);
  list.innerHTML = '';
  if (sorted.length === 0) {
    _vRows = null;
    const hasFilter = _picker || _batchRelease || !!_advFilter
      || _srcFilter || _legendFilter || _shinyFilter || _variantFilter || _typeFilter || _regionFilter
      || !!($('rosterSearchInput')?.value || '').trim();
    list.innerHTML = `<div class="roster-empty">${hasFilter ? '没有匹配的宝可梦' : '仓库空空如也，去捕获一些宝可梦吧'}</div>`;
  } else if (!_boxView) {
    vStart(list, sorted);
  } else {
    vStartBox(list, sorted);
  }
  // 点击行：选取模式直接加入目标；批量模式切换选中；否则进详情
  list.onclick = (e) => {
    const row = e.target.closest('.roster-row');
    if (!row) return;
    if (_picker) { e.stopPropagation(); pickRow(row.dataset.rid); return; }
    if (_batchRelease) {
      toggleBatchRow(row);
      return;
    }
    _detailFromView = null;
    _detailReturnFn = null; // 从仓库列表点进来的详情就是仓库自己的层级，清掉来源列表的返回回调
    _detailEvoAllowed = true; // 从宝可梦列表点行进来：允许改性格和进化
    showRosterDetail(row.dataset.rid);
  };
  // 批量模式底部栏
  if (_batchRelease) updateBatchBar();
  // 右键菜单（详情页不触发，避免误操作）
  list.oncontextmenu = (e) => {
    e.preventDefault();
    if (_detailId) return;
    if (_batchRelease) { cancelBatchRelease(); return; }
    showContextMenu(e.clientX, e.clientY);
  };
  // 表头排序指示符（限定仓库视图，避免匹配到悬赏/交换列表的同名表头）
  const header = $('rosterView')?.querySelector('.roster-header');
  if (header) {
    header.querySelectorAll('[data-sort]').forEach(el => el.classList.remove('sort-asc', 'sort-desc'));
    const cur = header.querySelector(`[data-sort="${_sortBy}"]`);
    if (cur) cur.classList.add(_sortDir === 1 ? 'sort-asc' : 'sort-desc');
  }
}

// 列表懒加载图标：将当前行图标挂到观察器，进入视口（含预载带）才请求加载
function observeRosterIcon(img) {
  if (!('IntersectionObserver' in window) || !_rosterIconObs) {
    const poke = getPokemonByIndex(img.dataset.icon);
    if (poke?.icon) tryLoadImage(img, poke.icon);
    return;
  }
  _rosterIconObs.observe(img);
}

function observeRowIcon(el) {
  const img = el.querySelector('.roster-icon-img');
  if (!img) return;
  const poke = getPokemonByIndex(img.dataset.icon);
  if (poke?.icon) observeRosterIcon(img);
}

// ---------- 列表视图：虚拟滚动 ----------
// 只渲染滚动位置附近的行，上下留白撑出滚动条高度（总高度 = 行数 × 行高）
const ROW_OVERSCAN = 8;
let _vRows = null;                 // 当前列表数据
let _vPadTop = null, _vPadBot = null;
let _vStart = -1, _vEnd = -1;
let _vBoxStart = -1, _vBoxEnd = -1;
let _vRowH = 30;                   // 行高：首次渲染后按实测值校正（批量放生会切成 24px）
let _vProbed = false;
let _vBound = false;
let _vRaf = 0;

function rosterRowHtml(p) {
  const sel = _batchRelease && _batchSelected.has(p.id);
  const html = _boxView ? boxHtml(p) : rowHtml(p);
  return html.replace('<div class="pokedex-entry roster-row',
    `<div class="pokedex-entry roster-row${sel ? ' roster-batch-sel' : ''}`);
}

// 盒子视图的虚拟滚动：上下各放一个跨全列、跨行数的留白项，只渲染视口附近的格子。
// 行高 = 格子边长 + 行间距，上下留白项靠 grid-row: span N 占位。
function vFillBox(force) {
  const list = $('rosterList');
  if (!list || !_vRows || !_vRows.length) return;
  if (!_boxView) return;
  const size = boxCellSize(list);
  if (size <= 0) { requestAnimationFrame(() => vFillBox(true)); return; }
  const gap = parseFloat(getComputedStyle(list).rowGap) || 0;
  const rowH = size + gap;
  const cols = 6;
  const total = _vRows.length;
  const totalRows = Math.ceil(total / cols);
  const viewH = list.clientHeight || 300;
  const scrollTop = list.scrollTop;
  const startRow = Math.max(0, Math.floor(scrollTop / rowH) - ROW_OVERSCAN);
  const endRow = Math.min(totalRows, Math.ceil((scrollTop + viewH) / rowH) + ROW_OVERSCAN);
  const start = startRow * cols;
  const end = Math.min(total, endRow * cols);
  if (!force && start === _vBoxStart && end === _vBoxEnd) return;
  _vBoxStart = start;
  _vBoxEnd = end;
  list.innerHTML = '';
  if (startRow > 0) {
    const pad = document.createElement('div');
    pad.style.gridColumn = '1 / -1';
    pad.style.gridRow = `span ${startRow}`;
    list.appendChild(pad);
  }
  const rows = [];
  for (let i = start; i < end; i++) rows.push(rosterRowHtml(_vRows[i]));
  const tmp = document.createElement('div');
  tmp.innerHTML = rows.join('');
  for (const el of Array.from(tmp.children)) {
    list.appendChild(el);
    observeRowIcon(el);
  }
  const bottomRows = totalRows - endRow;
  if (bottomRows > 0) {
    const pad = document.createElement('div');
    pad.style.gridColumn = '1 / -1';
    pad.style.gridRow = `span ${bottomRows}`;
    list.appendChild(pad);
  }
  list.scrollTop = scrollTop;
}

function vFill(force) {
  if (_boxView) { vFillBox(force); return; }
  const list = $('rosterList');
  if (!list || !_vRows || !_vRows.length) return;
  // 详情页会把整个列表内容换掉：留白已不是列表的子节点，别再往里插行
  if (!_vPadTop || !_vPadBot || _vPadTop.parentNode !== list || _vPadBot.parentNode !== list) return;
  const total = _vRows.length;
  const viewH = list.clientHeight || 300;
  const start = Math.max(0, Math.floor(list.scrollTop / _vRowH) - ROW_OVERSCAN);
  const end = Math.min(total, Math.ceil((list.scrollTop + viewH) / _vRowH) + ROW_OVERSCAN);
  if (!force && start === _vStart && end === _vEnd) return;
  _vStart = start; _vEnd = end;
  // 只换两段留白之间的行节点
  let n = _vPadTop.nextSibling;
  while (n && n !== _vPadBot) { const next = n.nextSibling; n.remove(); n = next; }
  _vPadTop.style.height = (start * _vRowH) + 'px';
  _vPadBot.style.height = ((total - end) * _vRowH) + 'px';
  const rows = [];
  for (let i = start; i < end; i++) rows.push(rosterRowHtml(_vRows[i]));
  const tmp = document.createElement('div');
  tmp.innerHTML = rows.join('');
  for (const el of Array.from(tmp.children)) {
    list.insertBefore(el, _vPadBot);
    observeRowIcon(el);
  }
  // 行高按实测校正一次；视图藏着时量不到，留给下次可见
  if (!_vProbed) {
    const first = _vPadTop.nextElementSibling;
    const h = first && first !== _vPadBot ? first.getBoundingClientRect().height : 0;
    if (h > 0) {
      _vProbed = true;
      if (Math.abs(h - _vRowH) > 0.5) { _vRowH = h; _vStart = _vEnd = -1; vFill(true); }
    }
  }
}

function bindVRows(list) {
  if (_vBound) return;
  _vBound = true;
  list.addEventListener('scroll', () => {
    if (!_vRows || _vRaf) return;
    _vRaf = requestAnimationFrame(() => { _vRaf = 0; vFill(false); });
  }, { passive: true });
  window.addEventListener('resize', () => { if (_vRows) vFill(true); });
}

function vStart(list, sorted) {
  _vRows = sorted;
  _vStart = _vEnd = -1;
  _vProbed = false;
  bindVRows(list);
  list.innerHTML = '';
  _vPadTop = document.createElement('div');
  _vPadBot = document.createElement('div');
  list.appendChild(_vPadTop);
  list.appendChild(_vPadBot);
  vFill(true);
}

function vStartBox(list, sorted) {
  _vRows = sorted;
  _vBoxStart = _vBoxEnd = -1;
  bindVRows(list);
  vFillBox(true);
}

function rowHtml(p) {
  const poke = getPokemonByIndex(String(p.species));
  const gSpan = genderBadge(ensureGender(p));
  const icon = poke?.icon ? `<img class="roster-icon-img" data-icon="${p.species}" alt="" />` : '';
  return `
    <div class="pokedex-entry roster-row" data-rid="${p.id}">
      <span class="roster-icon">${icon}</span>
      <span class="pokedex-star">${pokemonSourceBadge(p)}</span>
      <span class="pokedex-idx">#${p.species}</span>
      <span class="pokedex-name">${rosterName(p)}</span>
      <span class="roster-lv-col">${gSpan}Lv${p.level || 1}</span>
      <span class="roster-iv">${ivSum(p)}</span>
    </div>`;
}

// 盒子视图边框类：变体优先，传说金框；变体神兽在变体框外再补一圈金
function boxFrameClass(p, poke) {
  const ring = poke?.legend ? ' legend-ring' : '';
  if (p.variant === 'rgb') return 'var-rgb' + ring;
  if (p.variant === 'polluted') return 'var-polluted' + ring;
  if (p.variant === 'rainbow') return 'var-rainbow' + ring;
  if (poke?.legend) return 'rar-legend';
  return '';
}

// 盒子视图单格：顶部个体值条 + 图标（右上角闪光/扭曲角标）+ 底部等级 / 性别
function boxHtml(p) {
  const poke = getPokemonByIndex(String(p.species));
  const icon = poke?.icon ? `<img class="roster-icon-img" data-icon="${p.species}" alt="" />` : '';
  const pct = Math.round((ivSum(p) / 186) * 100);
  const perfect = perfectIvCount(p) >= 6; // 6V：进度条用重色强调
  const frame = boxFrameClass(p, poke);
  return `
    <div class="pokedex-entry roster-row roster-box-cell ${frame}" data-rid="${p.id}">
      <div class="box-iv"><div class="box-iv-fill${perfect ? ' perfect' : ''}" style="width:${pct}%"></div></div>
      <div class="box-icon-wrap">${icon}<span class="box-badges">${pokemonSourceBadge(p)}</span></div>
      <div class="box-foot"><span class="box-lv">Lv${p.level || 1}</span><span class="box-gender">${genderBadge(ensureGender(p), 9)}</span></div>
    </div>`;
}

// ---------- 搜索 / 筛选 / 排序 ----------
function setupSearch() {
  const input = $('rosterSearchInput');
  if (!input) return;
  const clearBtn = $('rosterSearchClear');
  // 清空按钮只在有输入时显示
  const syncClear = () => {
    if (clearBtn) clearBtn.style.display = input.value.trim() ? '' : 'none';
  };
  syncClear();
  input.oninput = () => {
    if (!_detailId) renderList();
    syncClear();
  };
  // 清空按钮：清空输入并恢复完整列表
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      input.value = '';
      if (!_detailId) renderList();
      syncClear();
      input.focus();
    });
  }
}

// 来源筛选：一级=来源（全部/神兽/野生/钓鱼/孵蛋/交换/时空扭曲），
// 二级=完整组合（闪光/变体/普通/神兽/非闪），覆盖全部筛选情况。
// 神兽为独立入口（不限来源，子菜单仅「非闪光」「闪光」）；闪光与变体两个带三级展开的项置顶。
function setupFilter() {
  setupSourceFilter({
    trigger: $('rosterFilter'),
    label: $('rosterFilterLabel'),
    dd: $('rosterFilterDropdown'),
    state: {
      get src() { return _srcFilter; }, set src(v) { _srcFilter = v; },
      get legend() { return _legendFilter; }, set legend(v) { _legendFilter = v; },
      get shiny() { return _shinyFilter; }, set shiny(v) { _shinyFilter = v; },
      get variant() { return _variantFilter; }, set variant(v) { _variantFilter = v; },
    },
    onPick: renderList,
  });
}

// 属性筛选下拉（含目标属性的宝可梦都筛出来）：选项带属性色圆点，选中后标签同步显示属性
function setupTypeFilter() {
  const trigger = $('rosterTypeFilter');
  const label = $('rosterTypeFilterLabel');
  const dd = $('rosterTypeFilterDropdown');
  if (!trigger || !label || !dd) return;
  const typeList = Object.keys(TYPE_COLORS); // 18 属性
  function typeOption(t) {
    return `<div class="region-dropdown-item${t === _typeFilter ? ' active' : ''}" data-type="${t}">
      <span class="roster-type-dot" style="background:${TYPE_COLORS[t]}"></span>${t}
    </div>`;
  }
  function buildOptions() {
    dd.innerHTML = `<div class="region-dropdown-item${!_typeFilter ? ' active' : ''}" data-type="">全部</div>`
      + typeList.map(typeOption).join('');
    dd.querySelectorAll('.region-dropdown-item').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        _typeFilter = el.dataset.type || '';
        if (_typeFilter) {
          label.innerHTML = `<span class="roster-type-dot" style="background:${TYPE_COLORS[_typeFilter]}"></span>${_typeFilter}`;
        } else {
          label.textContent = '属性';
        }
        dd.style.display = 'none';
        trigger.classList.remove('open');
        renderList();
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

// 地区筛选下拉：按 REGION_CYCLE 顺序列出全部地区
function setupRegionFilter() {
  const trigger = $('rosterRegionFilter');
  const label = $('rosterRegionFilterLabel');
  const dd = $('rosterRegionFilterDropdown');
  if (!trigger || !label || !dd) return;
  function buildOptions() {
    dd.innerHTML = `<div class="region-dropdown-item${!_regionFilter ? ' active' : ''}" data-region="">全部</div>`
      + REGION_CYCLE.map(r =>
        `<div class="region-dropdown-item${r === _regionFilter ? ' active' : ''}" data-region="${r}">${r}</div>`
      ).join('');
    dd.querySelectorAll('.region-dropdown-item').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        _regionFilter = el.dataset.region || '';
        label.textContent = _regionFilter || '地区';
        dd.style.display = 'none';
        trigger.classList.remove('open');
        renderList();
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
// 表头点击排序（限定仓库视图，避免绑定到悬赏/交换列表的同名表头）
function setupHeaderSort() {
  const header = $('rosterView')?.querySelector('.roster-header');
  if (!header) return;
  header.onclick = (e) => {
    const span = e.target.closest('[data-sort]');
    if (!span) return;
    const field = span.dataset.sort;
    // 3 段 toggle：升序 → 降序 → 回到默认（时间降序）
    if (_sortBy === field) {
      if (_sortDir === 1) _sortDir = -1;      // 升序 → 降序
      else { _sortBy = null; _sortDir = -1; } // 降序 → 回到默认时间排序
    } else {
      _sortBy = field; _sortDir = 1;          // 新字段默认升序
    }
    renderList();
  };
}

// ---------- 配招 ----------
let _moveData = null;   // moves.json（id2name + moves 详情）
let _learnset = null;   // learnset.json（{ lv:[[等级,招式id]...], tm:[], egg:[] }）
let _moveEditId = null; // 当前手动配招的个体 id（非空=处于配招独立页）
let _moveSel = null;    // 配招页当前选中的候选招式 id
let _moveSort = 'default'; // 候选列表排序：default 学习等级 / type 属性 / cat 类别（右键菜单切换）

async function ensureMoveData() {
  if (_moveData && _learnset) return;
  const [d, l] = await Promise.all([
    fetch('./pokemon-data/moves.json').then((r) => r.json()),
    fetch('./pokemon-data/learnset.json').then((r) => r.json()),
  ]);
  _moveData = d;
  _learnset = l;
}

// 当前实际招式：已手动配过（p.moves）则直接使用（保留空位），否则按自动配招计算
function currentMoveIds(p) {
  if (Array.isArray(p.moves) && p.moves.length) {
    return [0, 1, 2, 3].map((i) => {
      const id = p.moves[i];
      return id != null && _moveData.moves[id] && _moveData.moves[id].effect.kind !== 'unimplemented' ? id : null;
    });
  }
  const pd = getPokemonByIndex(String(p.species));
  return chooseMoves(_learnset[p.species] || {}, p.level || 1, _moveData, { types: pd ? pd.types : [], tmIds: unlockedTmIds(), allowEgg: p.source === 'egg' });
}

// 可学习候选：升级习得、蛋招式、招式机、继承，过滤未实现招式，按学习等级升序，招式机和继承排最后
// 门禁：招式机要先在商店解锁，蛋招式只对孵蛋个体（source==='egg'）开放；同一招式有多条渠道时取可用的那条
function candidateMoves(p) {
  const ls = _learnset[p.species] || { lv: [], tm: [], egg: [] };
  const hatched = p.source === 'egg';
  const out = [];
  for (const [lv, m] of ls.lv || []) {
    if (lv <= (p.level || 1)) out.push({ id: m, lv, egg: false });
  }
  for (const m of ls.egg || []) out.push({ id: m, lv: null, egg: true, locked: !hatched });
  for (const m of ls.tm || []) out.push({ id: m, lv: null, tm: true, locked: !isTmUnlocked(m) });
  // 继承：进化线前形态独有的招；只有进化那一刻带过来的可选，其余永远灰着
  for (const m of lineInheritedIds(p.species)) out.push({ id: m, lv: null, inherited: true, locked: !(p.inherited || []).includes(m) });
  const byId = new Map();
  for (const c of out) {
    const prev = byId.get(c.id);
    if (!prev) { byId.set(c.id, c); continue; }
    if (prev.locked && !c.locked) byId.set(c.id, c); // 优先保留可用的渠道
  }
  const res = [];
  for (const c of byId.values()) {
    const mv = _moveData.moves[c.id];
    if (!mv || mv.effect.kind === 'unimplemented') continue;
    res.push(c);
  }
  // 学不到任何已实现招式（如百变怪只有变身、图图犬只有写生且均未实装）：
  // 候选列表补通用兜底攻击招，保证配招页有招可选、移除后可恢复
  if (res.length === 0) {
    const seen = new Set();
    for (const id of fallbackMoves(_moveData)) {
      if (seen.has(id)) continue;
      seen.add(id);
      res.push({ id, lv: null, egg: false });
    }
  }
  res.sort((a, b) => (a.lv ?? (a.tm ? 9999 : a.inherited ? 10000 : 999)) - (b.lv ?? (b.tm ? 9999 : b.inherited ? 10000 : 999)));
  return res;
}

function movesBlockHtml(p) {
  const ids = currentMoveIds(p);
  const slots = [0, 1, 2, 3].map((i) => {
    const mv = ids[i] ? _moveData.moves[ids[i]] : null;
    return `<div class="roster-move-slot${mv ? '' : ' empty'}" data-move="${mv ? ids[i] : ''}">
      ${mv
        ? `<span class="b-move-type" style="background:${TYPE_COLORS[mv.type] || '#888'};color:${typeIconColor(mv.type)}">
             <svg class="b-move-type-icon"><use xlink:href="#icon-type-${mv.type}"></use></svg>
           </span>
           <span class="roster-move-slot-name">${mv.name}</span>`
        : `<span class="roster-move-slot-name slot-empty">空</span>`}
    </div>`;
  }).join('');
  return `
    <div class="roster-move-title-row">
      <div class="roster-detail-title">招式 <span style="opacity:0.6;">${ids.filter(m => m != null).length}/4</span></div>
      <div class="roster-move-tools">
        <button class="roster-release roster-auto-btn" id="rosterAutoSet">自动配招</button>
        <button class="roster-release roster-auto-btn" id="rosterManualSet">手动配招</button>
      </div>
    </div>
    <div class="roster-moves-grid">
      ${slots}
    </div>`;
}

function renderMovesBlock(id) {
  const p = (gameData.roster || []).find((r) => r.id === id);
  const box = $('rosterMovesBox');
  if (!p || !box) return;
  box.innerHTML = movesBlockHtml(p);
  bindMovesBlock(id);
}

function bindMovesBlock(id) {
  const box = $('rosterMovesBox');
  if (!box) return;
  const p = (gameData.roster || []).find((r) => r.id === id);
  if (!p) return;
  box.querySelector('#rosterAutoSet')?.addEventListener('click', () => {
    const pd = getPokemonByIndex(String(p.species));
    p.moves = chooseMoves(_learnset[p.species] || {}, p.level || 1, _moveData, { types: pd ? pd.types : [], tmIds: unlockedTmIds(), allowEgg: p.source === 'egg' });
    saveGame();
    renderMovesBlock(id);
  });
  box.querySelector('#rosterManualSet')?.addEventListener('click', () => {
    openMoveEditor(id);
  });
  // 点击具体招式槽 → 跳转配招页并选中该招式
  box.querySelectorAll('.roster-move-slot').forEach((el) => {
    el.addEventListener('click', () => {
      const mid = parseInt(el.dataset.move, 10);
      if (mid) openMoveEditor(id, mid);
    });
  });
}

// ---------- 手动配招独立页 ----------
const MOVE_STATUS_CN = { sleep: '睡眠', poison: '中毒', paralysis: '麻痹', burn: '灼伤', confusion: '混乱', flinch: '畏缩', freeze: '冰冻' };

// 招式类别 → 中文名与 CSS 类（物理/特殊/变化；伤害类招式按 effect.cat 归类）
// 图形由 CSS mask 上色（源图是白色位图），颜色跟随 --ui-color-dark
const MOVE_CAT_CN = { phys: '物理', spec: '特殊', status: '变化' };
function moveCat(mv) {
  const ef = mv.effect || {};
  if (ef.kind === 'damage' || ef.kind === 'explode' || ef.kind === 'multihit' || ef.kind === 'drain' || ef.kind === 'recoil' || ef.kind === 'fixed' || ef.kind === 'finalGambit' || ef.kind === 'counter') {
    return ef.cat === 'spec' ? 'spec' : 'phys';
  }
  return 'status';
}
// 招式类别图标 / 招式描述：配招页与商店的招式机详情共用
export function catIconHtml(mv) {
  const c = moveCat(mv);
  return `<span class="move-cat-icon cat-${c}" data-tip="${MOVE_CAT_CN[c]}" aria-label="${MOVE_CAT_CN[c]}"></span>`;
}

// 按 effect.kind 生成招式描述
export function moveDesc(mv) {
  const ef = mv.effect || {};
  switch (ef.kind) {
    case 'damage': {
      if (mv.name === '击掌奇袭') return '出场后的第一回合才能成功使出，必定使目标畏缩。';
      if (mv.name === '迎头一击') return '出场后的第一回合才能成功使出，必定先手。';
      let d = '对目标造成伤害。';
      if (ef.stat) {
        const parts = (ef.stat.stats || []).map((s) => `${s.stat}${s.delta > 0 ? '+' : ''}${s.delta}`);
        const chance = ef.stat.chance ?? 100;
        const who = ef.stat.target === 'self' ? '使用者' : '目标';
        d += `使${who}${parts.join('、')}${chance < 100 ? `（几率 ${chance}%）` : ''}。`;
      }
      if (ef.attach) {
        const sts = ef.attach.statuses || [ef.attach.status];
        const stTxt = sts.map((s) => MOVE_STATUS_CN[s] || s).join('、');
        d += `有 ${ef.attach.chance ?? 100}% 几率使目标${stTxt}。`;
      }
      return d;
    }
    case 'multihit': return `连续攻击 ${ef.hits?.[0]}~${ef.hits?.[1]} 次。`;
    case 'status': return `使对手陷入「${MOVE_STATUS_CN[ef.status] || ef.status}」状态。`;
    case 'stat': {
      const parts = (ef.stats || []).map((s) => `${s.stat}${s.delta > 0 ? '+' : ''}${s.delta}`);
      return `${ef.target === 'self' ? '提升自身' : '降低对手'} ${parts.join('、')}。`;
    }
    case 'drain': return `造成伤害，并回复造成伤害${ef.ratio ? Math.round(ef.ratio * 100) + '%' : ''}的HP。`;
    case 'explode': return '对目标造成巨大伤害，但使用者会当场倒下。';
    case 'recoil': return ef.halfHp
      ? '造成伤害，但自身会承受最大HP一半的反伤伤害。'
      : `造成伤害，但自身也会承受${Math.round((ef.ratio || 0.25) * 100)}%的反噬伤害。`;
    case 'finalGambit': return '造成等于自身剩余HP的伤害，随后使用者倒下。';
    case 'fixed': return '无视对手防御，造成固定伤害。';
    case 'counter': return '本回合受到物理攻击后使用，可将该伤害翻倍返还给对手。';
    case 'heal': return `回复最大HP的${Math.round((ef.ratio || 0.5) * 100)}%。`;
    case 'sleepRest': return '回复全部HP，同时陷入睡眠状态。';
    case 'cure': return '治愈全队的异常状态。';
    case 'protect': return '本回合免疫所有招式造成的伤害，但连续使用容易失败。';
    case 'endure': return '本回合受到致命伤害时，保留至少 1 点 HP。';
    case 'leechSeed': return '在对手脚下种下寄生种子，每回合吸取其 HP 回复自己。对草系无效。';
    case 'substitute': return '消耗 1/4 最大 HP 制造替身，替身替自己承受伤害。';
    case 'unimplemented': return ef.note || '该招式暂未实装。';
    default: return ef.note || ''; // 其余已实现机制（场地/天气/吹飞/接棒等）直接展示官方描述
  }
}

// 把选中的招式装入指定槽位，已在别的槽则顺移；未解锁的招式机 / 蛋招式 / 继承招式在这里统一拦截
function assignMove(p, moveId, slot) {
  const cand = candidateMoves(p).find((c) => c.id === moveId);
  if (cand && cand.locked) {
    const why = cand.tm ? '该招式机还没解锁，去商店解锁'
      : cand.inherited ? '继承的招式只能靠进化时带过来'
      : '蛋招式只能由孵蛋获得的宝可梦学习';
    showConfirmBar(why, null, null, { singleButton: true });
    return;
  }
  const cur = currentMoveIds(p); // 手动配过则基于 p.moves，否则基于自动配招（避免首次操作清空自动配招）
  const arr = [0, 1, 2, 3].map((i) => cur[i] ?? null);
  if (arr[slot] === moveId) return;
  const oldIdx = arr.indexOf(moveId);
  if (oldIdx >= 0) arr[oldIdx] = null;
  arr[slot] = moveId;
  p.moves = arr;
}

// 已解锁招式机的 id 集合（传进 chooseMoves 控制自动配招能用的招）
function unlockedTmIds() {
  return new Set(Object.keys(gameData.tmUnlocked || {}).map(Number));
}

// 招式数据（moves.json + learnset.json）：商店的招式机区块读表用
export async function moveDataset() {
  await ensureMoveData();
  return { moves: _moveData, learnset: _learnset };
}

// 解锁招式机后调用：能给这招的个体全部学会。
// 已手动配过招的个体只在空槽里装（满 4 招的是玩家自己的配置，不覆盖）；没配过的走自动配招池，天然会带上这招。
export function learnTmForAll(moveId) {
  let n = 0;
  for (const p of gameData.roster || []) {
    if (!p.inRoster || (p.kind && p.kind === 'egg')) continue;
    const ls = _learnset && _learnset[String(p.species)];
    if (!ls || !(ls.tm || []).includes(moveId)) continue;
    const cur = currentMoveIds(p);
    if (cur.includes(moveId)) { n++; continue; }
    if (!Array.isArray(p.moves) || !p.moves.length) continue; // 未手动配招：自动配招没选上就不强塞
    const free = [0, 1, 2, 3].find((i) => cur[i] == null);
    if (free == null) continue;
    const arr = [0, 1, 2, 3].map((i) => cur[i] ?? null);
    arr[free] = moveId;
    p.moves = arr;
    n++;
  }
  return n;
}

export function isRosterInMoveEdit() {
  return _moveEditId != null;
}

export function openMoveEditor(id, moveId) {
  _moveEditId = id;
  _moveSel = moveId ?? null; // 从详情页招式槽跳入时选中该招式（在候选列表高亮并显示详情）
  _moveSort = 'default';     // 每次进入恢复默认排序
  renderMoveEditor();
  showView('moveEditView');
}

// 返回：刷新详情页配招块后回到个体详情
export function leaveMoveEditor() {
  const id = _moveEditId;
  _moveEditId = null;
  _moveSel = null;
  if (id != null) {
    renderMovesBlock(id);
    showView('rosterView');
  }
}

// ---------- 配招页拖拽：候选招式拖入槽位（鼠标）/ 槽位间交换（鼠标+触摸） ----------
// 与配招页原有点击逻辑并存：拖过（移动>6px）才走拖拽并吞掉收尾 click，纯点击仍按原逻辑
let _meDrag = null;       // { kind:'row'|'slot', slot, moveId, name, type }
let _meDragTarget = -1;   // 悬停目标槽位
let _meSuppress = false;  // 拖拽收尾抑制 click

function meDragGhost() {
  return $('moveEditView')?.querySelector('.move-edit-drag-ghost');
}
function meClearTarget() {
  $('moveEditView')?.querySelector(`.move-edit-slot[data-slot="${_meDragTarget}"]`)?.classList.remove('drag-over');
  _meDragTarget = -1;
}
function meMoveGhost(e) {
  const g = meDragGhost();
  if (!g) return;
  const r = $('moveEditView').getBoundingClientRect(); // 与幽灵同一坐标系（机身内逻辑像素）
  const { x: lx, y: ly } = viewportToLogic(e.clientX, e.clientY); // 指针坐标换算到同一坐标系
  g.style.left = (lx - r.left) + 'px';
  g.style.top = (ly - r.top) + 'px';
}

function bindMoveEditDrag(box) {
  const p = (gameData.roster || []).find((r) => r.id === _moveEditId);
  if (!p) return;
  let startX = 0, startY = 0, moved = false;
  function begin(e, src, info) {
    startX = e.clientX; startY = e.clientY; moved = false;
    _meDrag = info;
    _meDragTarget = -1;
    src.setPointerCapture(e.pointerId);
    src.classList.add('dragging');
    const g = document.createElement('div');
    g.className = 'move-edit-drag-ghost';
    if (info.type) {
      const t = document.createElement('span');
      t.className = 'b-move-type';
      t.style.background = TYPE_COLORS[info.type] || '#888';
      t.style.color = typeIconColor(info.type);
      t.innerHTML = `<svg class="b-move-type-icon"><use xlink:href="#icon-type-${info.type}"></use></svg>`;
      g.appendChild(t);
    }
    const n = document.createElement('span');
    n.className = 'move-edit-ghost-name';
    n.textContent = info.name;
    g.appendChild(n);
    $('moveEditView').appendChild(g);
    meMoveGhost(e);
  }
  function onMove(e) {
    if (!_meDrag) return;
    if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) > 6) moved = true;
    meMoveGhost(e);
    // 命中检测：指针下最近的招式槽（幽灵 pointer-events:none 不影响）
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.move-edit-slot[data-slot]');
    const t = el ? parseInt(el.dataset.slot, 10) : -1;
    if (t !== _meDragTarget) {
      meClearTarget();
      if (t >= 0 && !(_meDrag.kind === 'slot' && t === _meDrag.slot)) {
        _meDragTarget = t;
        el.classList.add('drag-over');
      }
    }
  }
  function end() {
    if (!_meDrag) return;
    const d = _meDrag;
    const to = _meDragTarget;
    _meDrag = null;
    meClearTarget();
    meDragGhost()?.remove();
    box.querySelector('.dragging')?.classList.remove('dragging');
    if (moved) { _meSuppress = true; setTimeout(() => { _meSuppress = false; }, 0); } // 拖过就吞掉收尾 click
    if (to < 0) return;
    if (d.kind === 'row') {
      // 候选招式拖入槽位：已在其它槽则顺移过来（assignMove 会清掉旧位置）
      assignMove(p, d.moveId, to);
      saveGame();
      renderMoveEditor();
    } else {
      // 槽位间交换（目标为空槽 = 移过去）
      const ids = currentMoveIds(p);
      const arr = [0, 1, 2, 3].map((i) => ids[i] ?? null);
      const a = d.slot, b = to;
      const tmp = arr[a]; arr[a] = arr[b]; arr[b] = tmp;
      p.moves = arr;
      saveGame();
      renderMoveEditor();
    }
  }
  // 已装招式槽 → 拖到另一槽交换/移动：鼠标/触摸都支持（槽位区不可滚动，touch-action:none 已放开拖拽）
  box.querySelectorAll('.move-edit-slot[data-slot]').forEach((slot) => {
    const slotIdx = parseInt(slot.dataset.slot, 10);
    const mid = currentMoveIds(p)[slotIdx];
    if (mid == null) return; // 空槽不能作为拖拽源
    const mv = _moveData.moves[mid];
    slot.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return; // 右键不拖
      if (e.target.closest('.move-edit-slot-x')) return; // 叉号不拖
      e.preventDefault();
      begin(e, slot, { kind: 'slot', slot: slotIdx, name: mv?.name || '', type: mv?.type || '' });
    });
    slot.addEventListener('pointermove', onMove);
    slot.addEventListener('pointerup', end);
    slot.addEventListener('pointercancel', end);
  });
  // 候选招式行 → 拖入槽位装招：仅鼠标（触摸用于滚动候选列表，装招仍走"点击选中→点空槽装入"）
  box.querySelectorAll('.move-edit-row').forEach((row) => {
    const moveId = parseInt(row.dataset.move, 10);
    const mv = _moveData.moves[moveId];
    row.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (e.button === 2) return;
      e.preventDefault();
      begin(e, row, { kind: 'row', slot: -1, moveId, name: mv?.name || '', type: mv?.type || '' });
    });
    row.addEventListener('pointermove', onMove);
    row.addEventListener('pointerup', end);
    row.addEventListener('pointercancel', end);
  });
}

// 候选列表排序：default 保持学习等级升序（TM 最后）/ type 按属性 / cat 按物理·特殊·变化 / power 按威力降序
const CAT_SORT_ORDER = { phys: 0, spec: 1, status: 2 };
function sortMoveCands(cands) {
  const list = cands.slice();
  if (_moveSort === 'type') {
    const order = new Map(Object.keys(TYPE_COLORS).map((t, i) => [t, i]));
    list.sort((a, b) => {
      const ta = order.get(_moveData.moves[a.id]?.type) ?? 99;
      const tb = order.get(_moveData.moves[b.id]?.type) ?? 99;
      return ta - tb || (a.lv ?? 999) - (b.lv ?? 999);
    });
  } else if (_moveSort === 'cat') {
    list.sort((a, b) => {
      const ca = CAT_SORT_ORDER[moveCat(_moveData.moves[a.id])] ?? 9;
      const cb = CAT_SORT_ORDER[moveCat(_moveData.moves[b.id])] ?? 9;
      return ca - cb || (a.lv ?? 999) - (b.lv ?? 999);
    });
  } else if (_moveSort === 'power') {
    // 威力降序；变化/回复类无威力视为 0 排最后，同威力按学习等级升序
    list.sort((a, b) => {
      const pa = _moveData.moves[a.id]?.power ?? 0;
      const pb = _moveData.moves[b.id]?.power ?? 0;
      return (pb - pa) || (a.lv ?? 999) - (b.lv ?? 999);
    });
  }
  return list;
}

// 候选列表右键排序菜单（样式复用商店批量购买菜单）
const MOVE_SORT_OPTIONS = [
  { key: 'default', label: '默认排序' },
  { key: 'type', label: '按属性排序' },
  { key: 'cat', label: '按类别排序' },
  { key: 'power', label: '按威力排序' },
];
function showMoveSortMenu(x, y) {
  hideMoveSortMenu();
  let menu = $('moveSortCtxMenu');
  if (!menu) {
    menu = document.createElement('div');
    menu.id = 'moveSortCtxMenu';
    menu.className = 'shop-ctx-menu';
    document.body.appendChild(menu);
  }
  menu.innerHTML = MOVE_SORT_OPTIONS.map((o) =>
    `<div class="shop-ctx-item${_moveSort === o.key ? ' sel' : ''}" data-sort="${o.key}"><span class="shop-ctx-qty">${o.label}</span></div>`
  ).join('');
  menu.style.display = '';
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  const { x: lx, y: ly } = logicViewport(x, y); // zoom 下还原逻辑坐标
  const b = popupBounds(); // 夹紧在机身内：手游双屏下机身只占屏幕中间一块
  menu.style.left = Math.max(b.left, Math.min(lx - 24, b.right - mw - 4)) + 'px';
  menu.style.top = Math.max(b.top, Math.min(ly, b.bottom - mh - 4)) + 'px';
  _sortUnwatch?.();
  _sortUnwatch = watchOutsidePress(menu, hideMoveSortMenu);
  menu.onclick = (e) => {
    const opt = e.target.closest('.shop-ctx-item');
    if (!opt) return;
    hideMoveSortMenu();
    _moveSort = opt.dataset.sort;
    renderMoveEditor();
  };
}
let _sortUnwatch = null; // 同上：候选排序菜单
function hideMoveSortMenu() {
  const menu = $('moveSortCtxMenu');
  if (menu) menu.style.display = 'none';
  _sortUnwatch?.();
  _sortUnwatch = null;
}

export function renderMoveEditor() {
  const p = (gameData.roster || []).find((r) => r.id === _moveEditId);
  const box = $('moveEditContent');
  if (!p || !box) return;
  // innerHTML 重建会重置候选列表滚动位置：先记住再还原，避免点选招式后列表跳回顶部
  const prevScroll = box.querySelector('.move-edit-list')?.scrollTop || 0;
  const ids = currentMoveIds(p); // 已配招（固定 4 格，空位为 null）
  const cands = sortMoveCands(candidateMoves(p));
  box.innerHTML = `
    <div class="move-edit-slots">
      ${Array.from({ length: 4 }, (_, i) => {
        const mv = ids[i] ? _moveData.moves[ids[i]] : null;
        return `<div class="move-edit-slot${mv ? '' : ' empty'}" data-slot="${i}"${mv ? '' : ' title="点击装入选中的招式"'}>
          ${mv
            ? `<span class="b-move-type" style="background:${TYPE_COLORS[mv.type] || '#888'};color:${typeIconColor(mv.type)}">
                 <svg class="b-move-type-icon"><use xlink:href="#icon-type-${mv.type}"></use></svg>
               </span>
               <span class="move-edit-slot-name">${mv.name}</span>
               <button class="move-edit-slot-x" data-slot="${i}" title="移出该招式">
                 <svg viewBox="0 0 1024 1024"><use xlink:href="#icon-close"></use></svg>
               </button>`
            : `<span class="move-edit-slot-name slot-empty">空</span>`}
        </div>`;
      }).join('')}
    </div>
    <div class="move-edit-main">
      <div class="move-edit-list">
        ${cands.map((c) => {
          const mv = _moveData.moves[c.id];
          const active = ids.includes(c.id);
          const sel = c.id === _moveSel;
          return `<button class="move-edit-row${active ? ' active' : ''}${sel ? ' sel' : ''}${c.locked ? ' locked' : ''}" data-move="${c.id}">
            <span class="b-move-type" style="background:${TYPE_COLORS[mv.type] || '#888'};color:${typeIconColor(mv.type)}">
              <svg class="b-move-type-icon"><use xlink:href="#icon-type-${mv.type}"></use></svg>
            </span>
            <span class="move-edit-row-name">${mv.name}</span>
            <span class="move-edit-row-lv">${c.inherited ? '继承' : c.tm ? '招式机' : c.egg ? '蛋招式' : c.lv ? `Lv${c.lv}` : ''}</span>
          </button>`;
        }).join('')}
      </div>
      <div class="move-edit-detail">${renderMoveDetail(p, ids)}</div>
    </div>`;
  // 还原候选列表滚动位置（内容重建后 scrollTop 已被清 0）
  const listEl = box.querySelector('.move-edit-list');
  if (listEl && prevScroll > 0) listEl.scrollTop = prevScroll;
  // 右键候选列表 → 弹出排序菜单（默认 / 属性 / 类别）
  listEl?.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    showMoveSortMenu(e.clientX, e.clientY);
  });
  // 点击候选行 → 仅查看详情，不自动配招
  box.querySelectorAll('.move-edit-row').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (_meSuppress) return; // 刚拖拽结束，本次点击只算收尾
      _moveSel = parseInt(btn.dataset.move, 10);
      renderMoveEditor();
    });
  });
  // 槽位叉号 → 清空该槽（保留位置）；点击槽位 → 已有招式查看详情 / 空槽装入选中招式
  box.querySelectorAll('.move-edit-slot-x').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const slot = parseInt(btn.dataset.slot, 10);
      const cur = currentMoveIds(p); // 首次进入（p.moves 未初始化）时基于自动配招，避免叉一下清空全部
      const arr = [0, 1, 2, 3].map((i) => cur[i] ?? null);
      arr[slot] = null;
      p.moves = arr;
      // 仅当被移出的招式恰是当前选中项时清空选中；否则保留选中，方便移除后直接点空槽装入
      if ((cur[slot] ?? null) === _moveSel) _moveSel = null;
      saveGame();
      renderMoveEditor();
    });
  });
  box.querySelectorAll('.move-edit-slot').forEach((el) => {
    el.addEventListener('click', () => {
      if (_meSuppress) return; // 刚拖拽结束，本次点击只算收尾
      const slot = parseInt(el.dataset.slot, 10);
      const mid = ids[slot];
      if (mid != null) {
        _moveSel = mid;
      } else if (_moveSel != null) {
        assignMove(p, _moveSel, slot);
        saveGame();
      }
      renderMoveEditor();
    });
  });
  bindMoveEditDrag(box);
}

function renderMoveDetail(p, ids) {
  const mv = _moveSel != null ? _moveData.moves[_moveSel] : null;
  if (!mv) {
    return `<div class="move-edit-detail-empty">从左侧选择招式查看</div>`;
  }
  return `
    <div class="move-edit-detail-head">
      <span class="b-move-type big" style="background:${TYPE_COLORS[mv.type] || '#888'};color:${typeIconColor(mv.type)}">
        <svg class="b-move-type-icon"><use xlink:href="#icon-type-${mv.type}"></use></svg>
      </span>
      <div class="move-edit-detail-name">${mv.name}</div>
    </div>
    <div class="move-edit-detail-stats">
      <div><span>类别</span><b>${catIconHtml(mv)}</b></div>
      <div><span>威力</span><b>${mv.power ?? '—'}</b></div>
      <div><span>命中</span><b>${mv.accuracy == null ? '—' : mv.accuracy === 0 ? '必中' : mv.accuracy}</b></div>
      <div><span>PP</span><b>${mv.pp ?? '—'}</b></div>
    </div>
    <div class="move-edit-detail-desc">${moveDesc(mv)}</div>`;
}

// 详情页数据就绪后渲染配招块 + 进化块；招式数据异步加载，不阻塞详情首帧
async function loadMovesBlock(id) {
  await ensureMoveData();
  if (_detailId !== id) return; // 已切走则放弃
  renderMovesBlock(id);
  renderEvoBlock(id);
}

// 从别的页面切回详情时等级与进化条件都可能变了，就地重算
window.addEventListener('view-changed', (e) => {
  if (e.detail !== 'rosterView' || _detailId == null) return;
  if (!$('rosterEvoBox')?.innerHTML) return; // 还没渲染过就交给正常流程
  const p = (gameData.roster || []).find((r) => r.id === _detailId);
  if (!p) return;
  const lvEl = $('rosterDetailLv');
  if (lvEl) lvEl.innerHTML = `${genderBadge(ensureGender(p))}Lv${p.level || 1}`;
  loadMovesBlock(_detailId);
});

// ---------- 进化链 ----------
// 各处入口都展示进化链（挑宝可梦时能顺手看值不值得培养），只有「进化」按钮跟 _detailEvoAllowed 走
function evoBlockHtml(p, rows) {
  const title = `<div class="roster-detail-title">进化</div>`;
  if (!rows.length) return `${title}<div class="evo-empty">该宝可梦没有进化形态</div>`;
  const rowsHtml = rows.map((r, i) => {
    // 一行一个目标；没见过也没获得过的用问号图占位（进化得到的也算获得过）
    const tid = String(r.targets[0]);
    const tp = getPokemonByIndex(tid);
    const known = (gameData.pokedex?.[tid]?.seen || 0) > 0 || dexUnlocked(tid);
    // 霜奶仙的形态名带着口味，这一栏只写到糖饰（霜奶仙-爱心糖饰）
    const name = known && tp ? (evoShortName(tp) || tp.form || tp.name) : '？？？';
    const iconId = known ? tid : null;
    const conds = [];
    if (r.cond.lv) conds.push({ text: `Lv${r.cond.lv}`, ok: !r.unmet.lv });
    for (const it of condItems(r.cond)) conds.push({ text: it, ok: !r.unmet.items.has(it) });
    if (r.cond.move) conds.push({ text: moveCondText(r.cond.move), ok: !r.unmet.move });   // 判定看的是"带着的 4 招"，不是学过
    if (r.cond.region) conds.push({ text: `${r.cond.region}地区`, ok: !r.unmet.region });
    if (r.cond.gender) conds.push({ text: r.cond.gender === 'female' ? '雌性' : '雄性', ok: !r.unmet.gender });
    if (r.cond.candy) conds.push({ text: `${r.cond.candy} 糖果`, ok: !r.unmet.candy });
    if (r.cond.coin) conds.push({ text: `${r.cond.coin} 游戏币`, ok: !r.unmet.coin });
    return `<div class="evo-row${r.ok ? '' : ' off'}" data-evo="${i}">
      <div class="evo-main">
        ${iconId ? `<img class="evo-icon" data-icon="${iconId}" alt="" />` : '<img class="evo-icon" data-unknown alt="" />'}
        <div class="evo-info">
          <div class="evo-name">${name}</div>
          <div class="evo-conds">${conds.map((c) => `<span class="evo-cond${c.ok ? '' : ' inert'}">${c.text}</span>`).join('')}</div>
        </div>
      </div>
      ${_detailEvoAllowed ? `<span class="evo-btn${r.ok ? '' : ' inert'}">进化</span>` : ''}
    </div>`;
  }).join('');
  return `${title}${rowsHtml}`;
}

async function renderEvoBlock(id) {
  const box = $('rosterEvoBox');
  if (!box) return;
  const p = (gameData.roster || []).find((r) => r.id === id);
  if (!p) return;
  box.style.display = '';
  const carried = new Set(currentMoveIds(p).filter((id) => id != null).map((id) => String(id)));
  const rows = evolutionRows(p, { moveIds: carried, moveData: _moveData });
  box.innerHTML = evoBlockHtml(p, rows);
  box.querySelectorAll('.evo-icon[data-icon]').forEach((im) => {
    const pd = getPokemonByIndex(im.dataset.icon);
    if (pd?.icon) tryLoadImage(im, pd.icon);
  });
  // 图鉴里还没见过的目标
  box.querySelectorAll('.evo-icon[data-unknown]').forEach((im) => tryLoadImage(im, 'pokemon-data/icon/unknown.png'));
  // 顺手预取进化目标的立绘并解掉首帧：点进化后演出要立刻换图、立刻起手，别等到那时候才加载/解码。
  // 不能点进化的入口（悬赏/交换/放入…）不预取，别白拉一堆图
  for (const t of _detailEvoAllowed ? rows.flatMap((r) => r.targets) : []) {
    const pd = getPokemonByIndex(String(t));
    if (!pd) continue;
    const warm = new Image();
    tryLoadPokemonImage(warm, pd, p.shiny ? '_shiny' : '').then(() => { try { warm.decode && warm.decode().catch(() => {}); } catch (_) {} });
  }
  // 只有点按钮才触发进化
  box.querySelectorAll('.evo-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const row = rows[Number(btn.closest('.evo-row')?.dataset.evo)];
      if (btn.classList.contains('inert') || !row?.ok) return;
      startEvolution(id, row);
    });
  });
}

// 这个形态在任何渠道都学不到这招吗：升级 / 招式机 / 蛋招式都翻一遍
function learnsAtAll(species, id) {
  const l = _learnset?.[species];
  if (!l) return true;
  return (l.lv || []).some(([, m]) => m === id) || (l.tm || []).includes(id) || (l.egg || []).includes(id);
}

// 进化线上前形态能学、本形态整个学不到的招，沿反向边逐级往上找
const _inheritCache = new Map();
function lineInheritedIds(species) {
  const key = String(species);
  const hit = _inheritCache.get(key);
  if (hit) return hit;
  const out = new Set();
  const walk = (idx, seen) => {
    if (seen.has(idx)) return;
    seen.add(idx);
    for (const { from } of evoPreEvos(idx)) {
      const l = _learnset?.[from];
      if (l) {
        for (const [, m] of l.lv || []) if (!learnsAtAll(key, m)) out.add(m);
        for (const m of l.tm || []) if (!learnsAtAll(key, m)) out.add(m);
        for (const m of l.egg || []) if (!learnsAtAll(key, m)) out.add(m);
      }
      walk(from, seen);
    }
  };
  walk(key, new Set());
  if (evolutionData()) _inheritCache.set(key, out); // 表还没加载时先不缓存，免得记下一份空结果
  return out;
}

// 二次确认后扣东西、改 species，再播进化演出
function startEvolution(id, row) {
  const p = (gameData.roster || []).find((r) => r.id === id);
  if (!p || !row.ok) return;
  // 一行一个目标；霜奶仙这条会在搅拌后按口味改写
  let to = row.targets[0];
  let target = getPokemonByIndex(String(to));
  const from = getPokemonByIndex(String(p.species));
  const costs = [...condItems(row.cond)];
  if (row.cond.candy) costs.push(`${row.cond.candy} 糖果`);
  if (row.cond.coin) costs.push(`${row.cond.coin} 游戏币`);
  const who = p.nickname || (from ? (from.form || from.name) : '这只宝可梦');
  const costText = costs.length ? `消耗 ${costs.join(' + ')}，` : '';
  // 目标没解锁就不点破名字，详情页里显示 ？？？
  const seenTarget = (gameData.pokedex?.[to]?.seen || 0) > 0 || dexUnlocked(to);
  const toName = target ? (evoShortName(target) || target.form || target.name) : String(to);
  const ask = seenTarget
    ? `${costText}${who}进化为${toName}？`
    : `${costText}确定进化${who}？`;
  showConfirmBar(ask, () => {
    const fromIdx = String(p.species);                 // 演出要按"进化前"的形态开场，先记下来
    const shiny = !!p.shiny;
    // 结算（扣道具 / 写图鉴 / 存档 / 重绘）放到演出结束：确认后立刻开演，起手那一帧不再被 saveGame 和界面刷新卡住
    const commit = () => {
      // 进化前这只解锁到哪就带过来哪些：新形态整个学不到的按「继承」留底，之后再练级也不会解锁新的
      const before = _learnset ? candidateMoves(p).filter((c) => !c.locked).map((c) => c.id) : [];
      const gone = before.filter((m) => !learnsAtAll(String(to), m));
      if (gone.length) p.inherited = [...new Set([...(p.inherited || []), ...gone])];
      applyEvolution(p, to, row.cond);
    };
    // 演出可点屏跳过；演完（或直接播不了）再结算，然后回到已经变了的那只详情
    const startShow = () => playEvolution({
      from: { idx: fromIdx, name: from ? (from.form || from.name) : fromIdx, types: (from && from.types) || [] },
      to: { idx: String(to), name: toName, types: (target && target.types) || [] },
      items: condItems(row.cond),
      shiny,
      variant: p.variant || null,   // RGB / 污染特效：演出贴图也要带出来
      onFinish: () => { commit(); showRosterDetail(id); },
    });
    // 霜奶仙：先搅拌（方向+圈数决定口味），再按口味定最终形态
    const deco = ALCREMIE_DECOS.find((d) => condItems(row.cond).includes(d));
    if (deco) {
      playStir({
        deco,
        onDone: (flavor) => {
          const tid = ALCREMIE_FORM_INDEX.get(`${deco}-${flavor}`);
          if (tid) { to = tid; target = getPokemonByIndex(tid); }
          startShow();
        },
      });
    } else startShow();
  }, null, { overlay: true });
}

// ---------- 使用薄荷（改性格） ----------
// 用掉一颗薄荷改性格；没库存 / 已经是该性格 / 不是薄荷都不动（返回 false）
export function applyMint(entry, mintKey) {
  const nature = MINT_NATURES[mintKey];
  if (!entry || !nature) return false;
  if ((gameData.items[mintKey] || 0) <= 0 || entry.nature === nature) return false;
  gameData.items[mintKey]--;
  entry.nature = nature;
  addSystemLog('item_use', { item: mintKey, pokemon: entry.species });
  saveGame();
  updateBackpack(mintKey);
  updateStats();
  window.dispatchEvent(new CustomEvent('roster-changed')); // 性格影响派遣速度，相关界面要重算
  return true;
}

let _mintPanelDoc = null; // 点面板外关闭的文档监听：打开时挂、关闭时摘
function closeMintPanel() {
  document.getElementById('mintPanel')?.remove();
  if (_mintPanelDoc) { document.removeEventListener('click', _mintPanelDoc); _mintPanelDoc = null; }
}

// 底部薄荷面板：列持有的薄荷（当前性格那种不列），点一颗二次确认后用掉
function openMintPanel() {
  const view = $('rosterView');
  const entry = (gameData.roster || []).find(r => r.id === _detailId);
  if (!view || !entry) return;
  closeMintPanel();
  const owned = MINT_KEYS.filter((k) => (gameData.items[k] || 0) > 0 && MINT_NATURES[k] !== entry.nature);
  // 每颗薄荷对应的性格修正（攻击↑ 防御↓）；认真这类无修正的直接写"无修正"
  const mintEffect = (k) => {
    const n = NATURES[MINT_NATURES[k]];
    if (!n) return '<span class="mint-effect"><span class="mint-none">无修正</span></span>';
    return `<span class="mint-effect"><span class="mint-up">${_NATURE_STAT_CN[n.up]}↑</span>`
      + `<span class="mint-down">${_NATURE_STAT_CN[n.down]}↓</span></span>`;
  };
  const rows = owned.length
    ? owned.map((k) => `<div class="mint-row" data-mint="${k}">
        <img src="${itemIconSrc(k)}" alt="" /><span class="mint-name">${k}</span>${mintEffect(k)}<em class="mint-qty">×${gameData.items[k]}</em></div>`).join('')
    : '<div class="mint-empty">没有可用的薄荷</div>';
  const panel = document.createElement('div');
  panel.id = 'mintPanel';
  panel.className = 'berry-picker berry-board'; // 复用告示牌/种子选择那套上浮框
  panel.innerHTML = `<div class="berry-picker-head">
      <span class="berry-picker-title">使用薄荷</span>
      <div class="berry-picker-x" data-mint-close>✕</div>
    </div>
    <div class="berry-board-sections">
      <div class="berry-board-section-title">持有中的薄荷</div>
      <div class="mint-list">${rows}</div>
    </div>`;
  (view.closest('.screen') || view).appendChild(panel);
  panel.onclick = (e) => {
    if (e.target.closest('[data-mint-close]') || e.target === panel) { closeMintPanel(); return; }
    const row = e.target.closest('[data-mint]');
    if (!row) return;
    const key = row.dataset.mint;
    showConfirmBar(`用掉 1 颗「${key}」，性格变为${key.replace('薄荷', '')}？`, () => {
      if (!applyMint(entry, key)) return;
      closeMintPanel();
      showRosterDetail(_detailId); // 就地刷新详情（性格与持有数量都变了）
      // 用掉之后补一条结算提示（昵称 > 形态全名 > 物种名，跟详情页标题同口径）
      const poke = getPokemonByIndex(entry.species);
      const who = entry.nickname || (poke ? (poke.form || poke.name) : entry.species);
      showConfirmBar(`${who}的性格变成${key.replace('薄荷', '')}了`, null, null, { singleButton: true });
    }, null, { overlay: true });
  };
  // 点面板外的空白也关掉（打开那次点击已在入口 stopPropagation，不会立刻触发）
  _mintPanelDoc = (ev) => { if (!panel.contains(ev.target)) closeMintPanel(); };
  document.addEventListener('click', _mintPanelDoc);
}

// ---------- 使用王冠（极限特训） ----------
// 银色王冠练一维、金色王冠练六维：只改「有效值」——详情页/战斗/派遣按练满后的算，
// 繁育（遗传、后代预览、配对筛选）永远读 ivs 原始值，所以练出来的个体值不会遗传
const CROWN_SILVER = 'silver-crown';
const CROWN_GOLD = 'golden-crown';

// 这只个体被王冠练满的维度数（详情页标题后缀用）
function crownedCount(p) {
  return IV_STATS.filter(k => p.ivCrown && p.ivCrown[k]).length;
}

// 结算提示里的人名（昵称 > 形态全名 > 物种名，与详情页标题同口径）
function crownWho(entry) {
  const poke = getPokemonByIndex(String(entry.species));
  return entry.nickname || (poke ? (poke.form || poke.name) : entry.species);
}

let _crownPanelDoc = null; // 点面板外关闭的文档监听：打开时挂、关闭时摘
let _crownPanel = null;    // 面板元素：用掉王冠后**原地重绘**，不拆不重建——重建会重播上滑动画、还会丢滚动位置
let _crownFlash = [];      // 刚练满的维度：重绘时闪一下，替代"用一次弹一次框"
function closeCrownPanel() {
  _crownPanel?.remove();
  _crownPanel = null;
  if (_crownPanelDoc) { document.removeEventListener('click', _crownPanelDoc); _crownPanelDoc = null; }
  hideConfirmBar(); // 面板关了，挂在它上面的确认条一并作废（不然按了确定没面板可刷，还会用掉王冠）
}

// 用掉一顶王冠：silver 只练 stat 一维，gold 练六维；没有可练的维度（或没库存）返回 false
function useCrown(entry, key, stat) {
  if (!entry || (gameData.items[key] || 0) <= 0) return false;
  const done = applyCrown(entry, key === CROWN_GOLD ? IV_STATS : [stat]);
  if (!done.length) return false;
  gameData.items[key]--;
  saveGame();
  updateBackpack(key);
  updateStats();
  window.dispatchEvent(new CustomEvent('roster-changed')); // 速度个体影响派遣耗时，相关界面要重算
  return true;
}

// 面板内容：顶部持有数 + 每维一行（名字 / 进度条 / 数值 / 银色王冠按钮）+ 底部金色王冠按钮。
// 已满维的银色按钮、六维全满的金色按钮都置灰
function crownPanelHtml(entry) {
  const flash = _crownFlash;
  _crownFlash = [];
  const silver = gameData.items[CROWN_SILVER] || 0;
  const gold = gameData.items[CROWN_GOLD] || 0;
  const rows = IV_KEYS.map(([k, label]) => {
    const v = ivOf(entry, k);
    const maxed = v >= 31;
    const can = !maxed && silver > 0;
    return `<div class="crown-row${flash.includes(k) ? ' just' : ''}">
      <span class="crown-name">${label}</span>
      <div class="roster-iv-bar"><div class="roster-iv-fill" style="width:${(v / 31 * 100).toFixed(0)}%"></div></div>
      <span class="crown-val${maxed ? ' maxed' : ''}">${v}</span>
      <button class="crown-btn" data-crown-stat="${k}" aria-label="使用银色王冠"${can ? '' : ' disabled'}><img src="${itemIconSrc(CROWN_SILVER)}" alt=""></button>
    </div>`;
  }).join('');
  const allMaxed = IV_KEYS.every(([k]) => ivOf(entry, k) >= 31);
  return `<div class="berry-picker-head">
      <span class="berry-picker-title">使用王冠</span>
      <div class="berry-picker-x" data-crown-close>✕</div>
    </div>
    <div class="berry-board-sections">
      <div class="crown-have">
        <span><img src="${itemIconSrc(CROWN_SILVER)}" alt="">×${silver}</span>
        <span><img src="${itemIconSrc(CROWN_GOLD)}" alt="">×${gold}</span>
      </div>
      <div class="berry-board-section-title">个体值</div>
      <div class="crown-list">${rows}</div>
      <div class="crown-gold-row">
        <button class="crown-btn crown-gold" data-crown-gold${(!allMaxed && gold > 0) ? '' : ' disabled'}><img src="${itemIconSrc(CROWN_GOLD)}" alt=""><span>使用金色王冠 · 六项练满</span></button>
      </div>
    </div>`;
}

// 原地重绘：滚动条在 .berry-board-sections 上，读出来再写回去，不然用一顶就跳回顶部
function paintCrownPanel(entry) {
  if (!_crownPanel?.isConnected) return; // 面板已被关掉：不画了，数值已落库、详情页自己会刷新
  const scroller = _crownPanel.querySelector('.berry-board-sections');
  const top = scroller ? scroller.scrollTop : 0;
  _crownPanel.innerHTML = crownPanelHtml(entry);
  const next = _crownPanel.querySelector('.berry-board-sections');
  if (next) next.scrollTop = top;
}

// 虹色之羽：污染 → 炫彩；确认后消耗，保留闪光/个体/昵称
function openFeatherConfirm(entry) {
  if (!entry || entry.variant !== 'polluted') return;
  const count = gameData.items['虹色之羽'] || 0;
  if (count <= 0) {
    showConfirmBar('没有虹色之羽，无法净化。', null, null, { singleButton: true });
    return;
  }
  showConfirmBar(`对「${rosterName(entry)}」使用虹色之羽？`, () => {
    const img = $('rosterDetailImg');
    const host = $('rosterView');
    const src = img?.currentSrc || img?.src || '';
    const sw = img?.naturalWidth || 0;
    const sh = img?.naturalHeight || 0;
    gameData.items['虹色之羽'] = count - 1;
    entry.variant = 'rainbow';
    saveGame();
    addSystemLog('rainbow_purify', { pokemon: entry.species, name: rosterName(entry) });
    updateBackpack('虹色之羽');
    playPurify({ host, src, sw, sh, name: rosterName(entry), onClose: () => showRosterDetail(entry.id) });
  }, null, { overlay: true });
}

// 王冠面板：用掉一顶后面板不关（常有连着练两维的需求），只原地重绘 + 闪一下刚变的那一行
function openCrownPanel() {
  const view = $('rosterView');
  const entry = (gameData.roster || []).find(r => r.id === _detailId);
  if (!view || !entry) return;
  if (_crownPanel?.isConnected) { paintCrownPanel(entry); return; } // 已经开着：原地刷新，不重播动画
  closeCrownPanel();
  const panel = document.createElement('div');
  panel.id = 'crownPanel';
  panel.className = 'berry-picker berry-board'; // 复用告示牌/种子选择那套上浮框
  _crownPanel = panel;
  panel.innerHTML = crownPanelHtml(entry);
  (view.closest('.screen') || view).appendChild(panel);
  panel.onclick = (e) => {
    if (e.target.closest('[data-crown-close]') || e.target === panel) { closeCrownPanel(); return; }
    const row = e.target.closest('[data-crown-stat]');
    if (row && !row.disabled) {
      const k = row.dataset.crownStat;
      const label = (IV_KEYS.find(([kk]) => kk === k) || [])[1] || k;
      const who = crownWho(entry);
      showConfirmBar(`用「${ITEM_NAMES[CROWN_SILVER] || CROWN_SILVER}」，把${who}的${label}练到 31？`, () => {
        if (!useCrown(entry, CROWN_SILVER, k)) return;
        _crownFlash = [k];
        showRosterDetail(_detailId); // 就地刷新详情（数值与持有数量都变了）
        paintCrownPanel(entry); // 面板原地刷新，保留滚动位置
      }, null, { overlay: true });
      return;
    }
    const goldBtn = e.target.closest('[data-crown-gold]');
    if (goldBtn && !goldBtn.disabled) {
      const who = crownWho(entry);
      showConfirmBar(`用「${ITEM_NAMES[CROWN_GOLD] || CROWN_GOLD}」，把${who}的六项个体值全部练到 31？`, () => {
        if (!useCrown(entry, CROWN_GOLD)) return;
        _crownFlash = IV_STATS.slice();
        showRosterDetail(_detailId);
        paintCrownPanel(entry);
      }, null, { overlay: true });
    }
  };
  // 点面板外的空白也关掉（打开那次点击已在入口 stopPropagation，不会立刻触发）；
  // 确认条弹出期间点哪都不收面板——那一下属于这次操作的流程，收了面板就只剩一个悬空的确认条
  _crownPanelDoc = (ev) => {
    if (document.getElementById('confirmBar')) return;
    if (!panel.contains(ev.target)) closeCrownPanel();
  };
  document.addEventListener('click', _crownPanelDoc);
}

// ---------- 个体详情 ----------
// 点击列表行进入；返回按钮（标题栏 back）→ restoreRosterList 回到列表
// 分享图的数据：只交纯数据出去，画图那边不反向依赖本文件
function shareCardModel(p, poke) {
  const g = ensureGender(p);
  return {
    name: rosterName(p),
    title: p.nickname || poke.form || poke.name,   // 分享图：有昵称用昵称，否则全名（含形态）
    dexNo: String(poke.index),
    spriteName: poke.form || poke.name,
    image: poke.image || '',
    level: p.level || 1,
    shiny: !!p.shiny,
    badge: pokemonSourceBadge(p),
    variant: p.variant || null,   // RGB / 污染：卡片上要照着画同样的特效
    gender: g === 'male' ? '♂' : g === 'female' ? '♀' : '',
    types: (poke.types || []).map(t => ({ name: t, color: TYPE_COLORS[t] || '#888' })),
    tags: memberStatusTags(p).replace(/<[^>]*>/g, ' ').trim().split(/\s+/).filter(Boolean),
    nature: natureText(p.nature),
    source: srcName(p.source),
    obtained: fmtTime(p.obtainedAt),
    lastLog: latestLogLine(String(p.originSpecies || p.species), p.obtainedAt, p.source) || '',
    ivs: IV_KEYS.map(([k, name]) => ({ key: k, label: name, value: ivOf(p, k) })),
    ivTotal: ivSum(p),
    crowned: crownedCount(p),
  };
}

// 详情页切上一只 / 下一只：与列表同一筛选池、同一排序顺序取相邻个体，到头 / 到尾不动。
// 悬赏提交、交换等「挑一只来用」的详情，背后是来源列表而非仓库，顺序对不上，不参与切换
function canNavRosterDetail() {
  return _detailId != null && _detailReturnFn == null
    && getCurrentView() === 'rosterView' && $('rosterView')?.style.display !== 'none';
}
// 上浮面板 / 确认栏开着时不响应切只（薄荷、王冠、放生确认等），免得跟面板操作打架
function detailPanelOpen() {
  return !!(document.getElementById('mintPanel') || document.getElementById('crownPanel') || document.getElementById('confirmBar'));
}
function navRosterDetail(dir) {
  if (!canNavRosterDetail()) return false;
  const sorted = sortPool(currentFilterPool());
  const i = sorted.findIndex((p) => p.id === _detailId);
  if (i < 0) return false;
  const j = i + dir;
  if (j < 0 || j >= sorted.length) return false;
  showRosterDetail(sorted[j].id);
  return true;
}

// 手机：详情页左右滑动切上下一只（电脑端走方向键，鼠标拖拽不参与）
// 用 touch 事件：详情内容纵向可滚动，指针事件会被浏览器判定成滚动后发 pointercancel，收不到收尾
let _detailSwipeBound = false;
let _swipeNavAt = 0; // 刚滑动切过只：吞掉紧随其后的一次 click，避免顺带触发大图放大等
function bindDetailSwipe() {
  const list = $('rosterList');
  if (!list || _detailSwipeBound) return;
  _detailSwipeBound = true;
  let sx = 0, sy = 0, st = 0, tracking = false;
  list.addEventListener('touchstart', (e) => {
    tracking = false;
    if (e.touches.length !== 1) return; // 双指缩放不参与
    if (!canNavRosterDetail()) return;
    if (list.classList.contains('roster-zoom')) return; // 大图放大态：这一下是收起
    if (e.target.closest('input, textarea, button')) return; // 从输入框 / 按钮起手不当滑动
    const t = e.touches[0];
    sx = t.clientX; sy = t.clientY; st = Date.now(); tracking = true;
  }, { passive: true });
  list.addEventListener('touchend', (e) => {
    if (!tracking) return;
    tracking = false;
    if (detailPanelOpen()) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Date.now() - st > 800) return; // 长按不是滑动
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.5) return; // 纵向滚动 / 位移太小
    if (navRosterDetail(dx < 0 ? 1 : -1)) _swipeNavAt = Date.now();
  }, { passive: true });
  list.addEventListener('touchcancel', () => { tracking = false; }, { passive: true });
  // 滑动收尾的那一下 click 不进详情内容，否则滑到大图上会顺手把图放大
  list.addEventListener('click', (e) => {
    if (Date.now() - _swipeNavAt < 400) { e.stopPropagation(); e.preventDefault(); }
  }, true);
}

// 电脑：详情页左右方向键切上下一只
document.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  if (detailPanelOpen()) return;
  if (navRosterDetail(e.key === 'ArrowRight' ? 1 : -1)) e.preventDefault();
});

function showRosterDetail(id) {
  _vRows = null; // 虚拟列表同时作废：这个容器现在归详情页
  const p = (gameData.roster || []).find(r => r.id === id);
  if (!p) return;
  const fromList = _detailId == null; // 只有首次从列表进来才记位置，详情内切上下一只不能覆盖掉
  _detailId = id;
  const rootEl = $('rosterView');
  if (!rootEl) return;
  stopShinySparkleLoop(rootEl); // 切只/重进详情：先停上一只的闪光粒子
  const listEl = $('rosterList');
  if (listEl) {
    if (fromList) listEl.dataset.savedScroll = listEl.scrollTop; // 记住列表位置
    listEl.scrollTop = 0; // 详情从顶部开始
  }
  setDetailZoom(false);
  // 详情内容直接铺在 #rosterList 里，网格类必须摘掉，否则详情被排成格子
  rootEl.classList.remove('roster-box');
  // 隐藏搜索框、表头、进度和高级筛选预览条（与图鉴详情一致）
  rootEl.querySelector('.pokedex-search').style.display = 'none';
  rootEl.querySelector('.roster-header').style.display = 'none';
  const prog = $('rosterProgress');
  if (prog) prog.style.display = 'none';
  const advBar = $('rosterAdvBar');
  if (advBar) advBar.style.display = 'none';
  const advAll = $('rosterSelectAll');
  if (advAll) advAll.style.display = 'none';

  const poke = getPokemonByIndex(String(p.species));
  const dGSpan = genderBadge(ensureGender(p));
  const lastLog = latestLogLine(String(p.originSpecies || p.species), p.obtainedAt, p.source);
  const list = $('rosterList');
  if (!list) return;
  const crownClickable = _detailEvoAllowed || _crownPickFrom != null; // 背包王冠入口：面板关掉后还能点「个体值」重开
  list.innerHTML = `
    <div style="font-size:13px;font-weight:700;padding:4px 5px 2px;display:flex;align-items:center;justify-content:space-between;">
      <span><span id="rosterNickSpan" class="dex-name-trigger" title="点击查看图鉴编号">${rosterName(p)}</span><span id="rosterDexNo" class="dex-no-reveal">#${p.species}</span><button class="roster-nick-btn" id="rosterNickBtn" title="改名"><svg t="1786243847045" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" width="13" height="13"><path d="M138.666667 810.666667V213.333333c0-41.216 33.450667-74.666667 74.666666-74.666666h469.333334v64H213.333333a10.666667 10.666667 0 0 0-10.666666 10.666666v597.333334c0 5.888 4.778667 10.666667 10.666666 10.666666h597.333334a10.666667 10.666667 0 0 0 10.666666-10.666666V352h64V810.666667A74.666667 74.666667 0 0 1 810.666667 885.333333H213.333333A74.666667 74.666667 0 0 1 138.666667 810.666667z" fill="currentColor"></path><path d="M444.330667 540.032L856.362667 128l45.226666 45.226667-411.989333 412.032-45.226667-45.226667z" fill="currentColor"></path></svg></button>${p.shiny ? ' <svg class="roster-shiny" viewBox="0 0 1024 1024" width="14" height="14" style="flex-shrink:0;vertical-align:-2px;transform:translateY(-2px);"><use xlink:href="#icon-star"/></svg>' : ''}<span class="roster-detail-lv${_detailEvoAllowed ? ' can-use' : ''}" id="rosterDetailLv"${_detailEvoAllowed ? ' data-exp-candy-open' : ''}>${dGSpan}Lv${p.level || 1}</span></span>
      <div class="roster-detail-tools">
        <button class="roster-tool" data-pokedex title="查看图鉴"><svg viewBox="0 0 1024 1024" width="18" height="18"><use xlink:href="#icon-book"></use></svg></button>
        <button class="roster-tool${p.locked ? ' on' : ''}" data-lock title="${p.locked ? '取消锁定' : '锁定'}"><svg viewBox="0 0 1024 1024" width="18" height="18"><use xlink:href="${p.locked ? '#icon-lock' : '#icon-unlock'}"></use></svg></button>
        <button class="roster-tool" data-share title="生成分享图"><svg viewBox="0 0 1024 1024" width="18" height="18"><use xlink:href="#icon-share"></use></svg></button>
      </div>
    </div>
    <div class="roster-detail-head">
      <div class="poke-img-grid"><img id="rosterDetailImg" class="poke-img-in-grid" alt="" /></div>
      <div style="min-width:0;">
        <div style="display:flex;gap:2px;flex-wrap:wrap;margin-bottom:3px;">
          ${(poke && poke.types || []).map(t => `<span class="type-badge" style="background:${TYPE_COLORS[t] || '#888'}">${t}</span>`).join('')}
          ${memberStatusTags(p)}
        </div>
        <div style="font-size:10px;opacity:0.7;line-height:1.6;">
          <div style="display:flex;flex-wrap:wrap;column-gap:8px;"><div class="roster-nature${_detailEvoAllowed ? ' can-use' : ''}" data-tip="${natureBoostText(p.nature)}"${_detailEvoAllowed ? ' data-mint-open' : ''}>性格：${natureText(p.nature)}</div><span>来源：${srcName(p.source)}</span></div>
          <div style="display:flex;flex-wrap:wrap;column-gap:8px;">获得时间：${fmtTime(p.obtainedAt)}${lastLog ? `<span>${lastLog}</span>` : ''}</div>
        </div>
      </div>
    </div>
    <div class="roster-detail-block">
      <div class="roster-detail-title-row">
        <div class="roster-detail-title${crownClickable ? ' can-use' : ''}"${crownClickable ? ' data-crown-open' : ''}>个体值 <span style="opacity:0.6;">${ivSum(p)}/186${crownedCount(p) ? ` · 王冠 ${crownedCount(p)}` : ''}</span></div>
        <button class="roster-release${p.locked ? ' locked' : ''}" data-release>放生</button>
      </div>
      <div class="roster-iv-flex">
        ${ivHexagon(p)}
        <div class="roster-iv-bars">
          ${IV_KEYS.map(([k, label]) => {
            const v = ivOf(p, k);
            return `<div class="roster-iv-item"><span>${label}</span>
              <div class="roster-iv-bar"><div class="roster-iv-fill" style="width:${(v / 31 * 100).toFixed(0)}%"></div></div>
              <span>${v}</span></div>`;
          }).join('')}
        </div>
      </div>
    </div>
    <div class="roster-detail-block roster-moves-block" id="rosterMovesBox"></div>
    <div class="roster-detail-block" id="rosterEvoBox" style="display:none;"></div>
  `;
  const shareBtn = list.querySelector('[data-share]');
  if (shareBtn && !poke) shareBtn.style.display = 'none'; // 查不到图鉴条目就没什么可分享的
  if (shareBtn && poke) shareBtn.onclick = async () => {
    shareBtn.disabled = true;
    try { openShareCard(shareCardModel(p, poke)); }
    finally { shareBtn.disabled = false; }
  };
  const img = $('rosterDetailImg');
  if (img && poke) {
    // 时空扭曲外观变体：按个体 variant 应用 CSS 特效（RGB 分离 / 污染紫）；炫彩走 SVG 描边
    img.classList.remove('fx-variant-rgb', 'fx-variant-polluted');
    if (p.variant === 'rgb') img.classList.add('fx-variant-rgb');
    else if (p.variant === 'polluted') img.classList.add('fx-variant-polluted');
    // 等图片加载完成再启动粒子，否则 burst 时图片尺寸为 0 会定位到页面中心
    // 霜奶仙特殊外观优先取组合图（无闪光版），否则闪光取 _shiny
    tryLoadPokemonImage(img, poke, alcremieSuffix(p.variant) || (p.shiny ? '_shiny' : '')).then(() => {
      const grid = img.closest('.poke-img-grid');
      if (grid) {
        grid.querySelector('.rainbow-sprite')?.remove();
        if (p.variant === 'rainbow' && img.naturalWidth && img.naturalHeight) {
          grid.appendChild(createRainbowSprite(img.currentSrc || img.src, img.naturalWidth, img.naturalHeight));
          img.style.opacity = '0';
        } else {
          img.style.opacity = '';
        }
      }
      // 闪光个体：图片周围循环播放星星粒子（详情页图小 → 粒子缩小、飞行更近）
      if (p.shiny && _detailId === id) startShinySparkleOn($('rosterView'), img, { cls: 'sm', scale: 0.6, squareShiny: !!p.squareShiny });
    });
  }
  // 点详情大图放大查看（再点收起；点放大后的空白处也收起）
  const zoomBox = img?.closest('.poke-img-grid');
  const detailHead = list.querySelector('.roster-detail-head');
  zoomBox?.addEventListener('click', e => { e.stopPropagation(); setDetailZoom(!$('rosterList')?.classList.contains('roster-zoom')); });
  detailHead?.addEventListener('click', () => setDetailZoom(false));

  // 性格行：只有从宝可梦列表进来的详情允许点开薄荷面板（挑一只来用的入口不给改）
  list.querySelector('[data-mint-open]')?.addEventListener('click', (e) => { e.stopPropagation(); openMintPanel(); });

  // 个体值标题：同一道门，点开王冠面板（极限特训）
  list.querySelector('[data-crown-open]')?.addEventListener('click', (e) => { e.stopPropagation(); openCrownPanel(); });

  // 等级：反着用经验糖果（正门是背包点糖果→挑宝可梦），与薄荷同一道门，只能从宝可梦列表进详情触发
  list.querySelector('[data-exp-candy-open]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const entry = (gameData.roster || []).find(r => r.id === _detailId);
    if (!entry) return;
    const stock = gameData.items['exp-candy'] || 0;
    const poke = getPokemonByIndex(String(entry.species));
    const who = entry.nickname || (poke ? (poke.form || poke.name) : String(entry.species));
    // 用不了的情况先说原因，别问完再拒绝
    if (stock <= 0) { showConfirmBar('没有经验糖果可用', null, null, { singleButton: true }); return; }
    if ((entry.level || 1) >= MAX_LEVEL) { showConfirmBar('该宝可梦已满级，无法使用经验糖果', null, null, { singleButton: true }); return; }
    showConfirmBar(`要对${who}使用经验糖果吗？`, () => {
      import('./exp-candy.js').then(m => m.useExpCandyOn(entry.id, true, 'rosterView'));
    }, null, { overlay: true });
  });

  // 点名字：名字和改名按钮一起隐藏，原位置换成图鉴编号；点编号恢复
  const rosterNameEl = $('rosterNickSpan');
  const rosterDexNoEl = $('rosterDexNo');
  const rosterEditBtn = $('rosterNickBtn');
  rosterNameEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    rosterNameEl.style.display = 'none';
    if (rosterEditBtn) rosterEditBtn.style.display = 'none';
    rosterDexNoEl?.classList.add('show');
  });
  rosterDexNoEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    rosterDexNoEl.classList.remove('show');
    rosterNameEl.style.display = '';
    if (rosterEditBtn) rosterEditBtn.style.display = '';
  });

  // 改名按钮
  const nickBtn = $('rosterNickBtn');
  if (nickBtn) {
    nickBtn.addEventListener('click', () => {
      const nickSpan = $('rosterNickSpan');
      if (!nickSpan) return;
      const orig = p.nickname || (poke ? poke.name : '');
      const input = document.createElement('input');
      input.type = 'text';
      input.value = orig;
      input.maxLength = 5;
      input.className = 'roster-nick-input';
      nickSpan.replaceWith(input);
      input.focus();
      const end = input.value.length;
      input.setSelectionRange(end, end);
      const save = () => {
        const v = input.value.trim();
        if (v && v !== poke.name) p.nickname = v;
        else delete p.nickname;
        saveGame();
      };
      input.addEventListener('blur', () => { save(); showRosterDetail(id); });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { save(); showRosterDetail(id); }
        else if (e.key === 'Escape') { showRosterDetail(id); }
      });
    });
  }
  // 右上角放生：移除个体并播放告别动画
  list.querySelector('[data-release]')?.addEventListener('click', () => {
    // 锁定的个体不能放生：给一条提示（按钮只是画成禁用样，仍可点击）
    if (p.locked) {
      showConfirmBar('宝可梦已锁定，先解锁才能放生', null, null, { singleButton: true });
      return;
    }
    releasePokemon(id);
  });
  // 图鉴：跳转到该宝可梦的图鉴详情页（第 4 层子页），返回键先回详情页
  list.querySelector('[data-pokedex]')?.addEventListener('click', () => {
    stopShinySparkleLoop($('rosterView'));
    _detailJumpedToPokedex = true;
    import('./pokedex.js').then(m => {
      m.showEncounterLogs(p.species);
      showView('pokedexView');
    });
  });
  // 锁定：标记存进个体，按钮就地换图标，不重画详情（免得列表滚动被重置）
  list.querySelector('[data-lock]')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    p.locked = !p.locked;
    saveGame();
    btn.classList.toggle('on', !!p.locked);
    btn.title = p.locked ? '取消锁定' : '锁定';
    list.querySelector('[data-release]')?.classList.toggle('locked', !!p.locked);
    const use = btn.querySelector('use');
    const href = p.locked ? '#icon-lock' : '#icon-unlock';
    use.setAttribute('href', href);
    use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', href);
  });
  loadMovesBlock(id);
  // 首次进详情页：三步引导（经验糖果 / 薄荷 / 王冠）
  import('./guide.js').then((m) => m.maybeShowGuide('detail'));
}

// 放生：确认后移除个体、播告别动画，结束后返回列表
let _releasing = false; // 场景播放中防重复触发

// 升级经验需求（与对战结算一致）
const expNeed = (lv) => 25 + lv * 20;

// 个体累计经验（1 级 → 当前等级的全部经验需求 + 当前等级内已有经验）
function entryTotalXp(entry) {
  let total = entry.exp || 0;
  const lv = Math.max(1, entry.level || 1);
  for (let i = 1; i < lv; i++) total += expNeed(i);
  return total;
}

// 放生返还经验：累计经验 × 比例，向下取整
function releaseXpOf(entry) {
  return Math.floor(entryTotalXp(entry) * RELEASE_XP_RATE);
}

// 把返还经验累入持久池，攒满 EXP_CANDY_XP 自动产出经验糖果并清零；返回本批产出的糖果数
function addReleaseXp(amount) {
  if (amount <= 0) return 0;
  gameData.stats.releaseXpPool = (gameData.stats.releaseXpPool || 0) + amount;
  let candies = 0;
  while (gameData.stats.releaseXpPool >= EXP_CANDY_XP) {
    gameData.stats.releaseXpPool -= EXP_CANDY_XP;
    gameData.items['exp-candy'] = (gameData.items['exp-candy'] || 0) + 1;
    candies++;
  }
  if (candies > 0) updateBackpack('exp-candy');
  return candies;
}

// 结算放生返还并返回附加文本（前缀"再见！xxx"由调用方拼接）：
// 返还经验 + 糖果产出；经验池数值单独展示在告别场景宝可梦位置
// 池子攒满产糖时不再提示返还经验，只显示获得糖果
function releaseXpText(gained, candies) {
  if (candies > 0) return `\n获得经验糖果×${candies}！`;
  if (gained > 0) return `\n放生返还 ${gained} 经验`;
  return '';
}

// 批量放生
let _batchRelease = false;
let _batchSelected = new Set();

// ===== 高级筛选 =====
const ADV_SRCS = [['', '不限'], ['normal', '野生'], ['mass', '大量出没'], ['twist', '时空扭曲'], ['fishing', '钓鱼'], ['egg', '孵蛋'], ['honey', '甜甜蜜'], ['trade', '交换']];

// 打开高级筛选面板：罗列全部分组，单选互斥
function openAdvFilter() {
  if (_batchRelease) cancelBatchRelease();
  let panel = document.getElementById('advFilterPanel');
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'advFilterPanel';
    panel.className = 'adv-filter-overlay';
    // 挂到掌机 console 内（absolute 定位只覆盖 console 区域，不铺满浏览器窗口）
    const host = document.querySelector('.console') || document.body;
    host.appendChild(panel);
    panel.addEventListener('click', (e) => { if (e.target === panel) closeAdvFilter(); });
  }
  panel.innerHTML = advFilterHtml();
  panel.style.display = 'flex';
  bindAdvFilter(panel);
}

function closeAdvFilter() {
  const panel = document.getElementById('advFilterPanel');
  if (panel) panel.style.display = 'none';
}

// 高级筛选面板搜索框回显值：选中某只宝可梦时显示其名称，否则回显文本
function advFilterQValue(F) {
  if (F.poke) {
    const poke = getPokemonByIndex(String(F.poke));
    if (poke) return poke.form || poke.name;
  }
  return F.q || '';
}

// 下拉匹配（对齐图鉴搜索：编号/名称/形态/拼音/首字母/拼音部分匹配）
function advPokemonMatches(p, q) {
  const upper = q.toUpperCase();
  return String(p.index).includes(q)
    || p.name.includes(q)
    || (p.form || '').includes(q)
    || String(p.pinyin || '').toUpperCase().includes(upper)
    || String(p.pinyinInitials || '').toUpperCase().includes(upper)
    || matchPinyinPartial(q, p.pinyin);
}

function advFilterHtml() {
  const F = _advFilter || {};
  // 紧凑 chips 单选：两列网格分组，属性/来源/地区跨整行
  const chip = (group, val, label) =>
    `<span class="adv-chip${(F[group] || '') === val ? ' sel' : ''}" data-group="${group}" data-val="${val}">${label}</span>`;
  const typeChips = Object.keys(TYPE_COLORS).map(t =>
    `<span class="adv-chip${(F.type || []).includes(t) ? ' sel' : ''}" data-group="type" data-val="${t}">
      <span class="roster-type-dot" style="background:${TYPE_COLORS[t]}"></span>${t}</span>`).join('');
  const regionChips = REGION_CYCLE.map(r => chip('region', r, r)).join('');
  return `
  <div class="adv-filter-panel">
    <div class="adv-filter-title">高级筛选<button class="adv-filter-close" id="advFilterCloseBtn">✕</button></div>
    <div class="adv-filter-body">
      <label class="adv-group-name">搜索宝可梦</label>
      <form class="adv-search-wrap" autocomplete="off" onsubmit="event.preventDefault();return false;">
        <input class="adv-search-input" id="advFilterQ" type="text" placeholder="名称/拼音/首字母" name="advq" autocorrect="off" autocapitalize="off" spellcheck="false"
          value="${advFilterQValue(F)}" data-selected-index="${F.poke || ''}" data-selected-name="${advFilterQValue(F).replace(/"/g, '&quot;')}" />
        <button class="adv-search-clear" id="advFilterQClear" style="display:none;" aria-label="清空搜索">
          <svg><use xlink:href="#icon-close" /></svg>
        </button>
        <div class="pokedex-dropdown" id="advFilterSuggest" style="display:none;"></div>
      </form>

      <div class="adv-range-grid">
        <div class="adv-group"><div class="adv-group-name">等级范围</div><div class="adv-chips adv-range">
          <input class="adv-num-input" id="advFilterLvMin" type="text" inputmode="numeric" maxlength="3" placeholder="最小" value="${F.lvMin ?? 0}" />
          <span class="adv-range-sep">~</span>
          <input class="adv-num-input" id="advFilterLvMax" type="text" inputmode="numeric" maxlength="3" placeholder="最大" value="${F.lvMax ?? 100}" />
        </div></div>
        <div class="adv-group"><div class="adv-group-name">个体值总和</div><div class="adv-chips adv-range">
          <input class="adv-num-input" id="advFilterIvMin" type="text" inputmode="numeric" maxlength="3" placeholder="最小" value="${F.ivMin ?? 0}" />
          <span class="adv-range-sep">~</span>
          <input class="adv-num-input" id="advFilterIvMax" type="text" inputmode="numeric" maxlength="3" placeholder="最大" value="${F.ivMax ?? 186}" />
        </div></div>
      </div>

      <div class="adv-group"><div class="adv-group-name">个体值</div><div class="adv-chips">
        ${chip('ivcount', '0', '0v')}${[1, 2, 3, 4, 5, 6].map(n => chip('ivcount', String(n), n + 'v')).join('')}
      </div></div>

      <div class="adv-grid">
        <div class="adv-group"><div class="adv-group-name">稀有度</div><div class="adv-chips">
          ${chip('legend', '', '不限')}${chip('legend', 'normal', '普通')}${chip('legend', 'legend', '神兽')}
        </div></div>
        <div class="adv-group"><div class="adv-group-name">闪光</div><div class="adv-chips">
          ${chip('shiny', '', '不限')}${chip('shiny', 'normal', '非闪光')}${chip('shiny', 'shiny', '闪光')}${chip('shiny', 'square', '方闪')}
        </div></div>
        <div class="adv-group"><div class="adv-group-name">特效</div><div class="adv-chips">
          ${chip('variant', '', '不限')}${chip('variant', 'none', '无特效')}${chip('variant', 'rgb', 'RGB')}${chip('variant', 'polluted', '污染')}${chip('variant', 'rainbow', '炫彩')}
        </div></div>
        <div class="adv-group"><div class="adv-group-name">性别</div><div class="adv-chips">
          ${chip('gender', '', '不限')}${chip('gender', 'male', '雄性')}${chip('gender', 'female', '雌性')}${chip('gender', 'genderless', '无性别')}
        </div></div>
        <div class="adv-group"><div class="adv-group-name">进化</div><div class="adv-chips">
          ${chip('evolvable', '', '不限')}${chip('evolvable', '1', '可进化')}
        </div></div>
        <div class="adv-group"><div class="adv-group-name">锁定</div><div class="adv-chips">
          ${chip('lock', '', '不限')}${chip('lock', 'locked', '已锁定')}${chip('lock', 'unlocked', '未锁定')}
        </div></div>
        <div class="adv-group"><div class="adv-group-name">球种</div><div class="adv-chips">
          ${chip('ball', '', '不限')}${chip('ball', 'master-ball', '大师球')}
        </div></div>
        <div class="adv-group adv-span2"><div class="adv-group-name">来源</div><div class="adv-chips">
          ${ADV_SRCS.map(([v, l]) => chip('src', v, l)).join('')}
        </div></div>
        <div class="adv-group adv-span2"><div class="adv-group-name">地区</div><div class="adv-chips">
          ${chip('region', '', '不限')}${regionChips}
        </div></div>
        <div class="adv-group adv-span2"><div class="adv-group-name">属性</div><div class="adv-chips">
          ${typeChips}
        </div></div>
      </div>

    </div>
    <div class="adv-filter-foot">
      <button class="adv-filter-btn" id="advFilterClearBtn">重置</button>
      <button class="adv-filter-btn adv-filter-btn-main" id="advFilterApplyBtn">应用</button>
    </div>
  </div>`;
}

function bindAdvFilter(panel) {
  // 搜索宝可梦：输入时弹出同款下拉建议（对齐图鉴搜索），点选后精确筛选该宝可梦
  const qInput = panel.querySelector('#advFilterQ');
  const suggest = panel.querySelector('#advFilterSuggest');
  const qClear = panel.querySelector('#advFilterQClear');
  const hideSuggest = () => { if (suggest) suggest.style.display = 'none'; };
  const setClear = (show) => { if (qClear) qClear.style.display = show ? '' : 'none'; };
  let hideTimer = null;
  if (qInput && suggest) {
    setClear(!!qInput.value.trim());
    if (qClear) qClear.addEventListener('click', () => {
      qInput.value = '';
      qInput.removeAttribute('data-selected-index');
      qInput.removeAttribute('data-selected-name');
      suggest.innerHTML = '';
      hideSuggest();
      setClear(false);
      qInput.focus();
    });
    qInput.addEventListener('input', () => {
      hideSuggest();
      const q = qInput.value.trim();
      setClear(!!q);
      if (!q) {
        qInput.removeAttribute('data-selected-index');
        qInput.removeAttribute('data-selected-name');
        return;
      }
      // 用户手动改动文本后，取消已选中的宝可梦
      if (qInput.dataset.selectedIndex && qInput.value !== qInput.dataset.selectedName) {
        qInput.removeAttribute('data-selected-index');
        qInput.removeAttribute('data-selected-name');
      }
      const matched = allPokemon.filter(p => advPokemonMatches(p, q)).slice(0, 50);
      if (!matched.length) return;
      suggest.innerHTML = matched.map(p =>
        `<div class="pokedex-dropdown-item" data-index="${p.index}">
          <span class="dd-idx">#${p.index}</span>
          <span class="dd-name">${p.form || p.name}</span>
        </div>`).join('');
      suggest.style.display = '';
      suggest.querySelectorAll('.pokedex-dropdown-item').forEach(el => {
        el.addEventListener('click', () => {
          const idx = el.dataset.index;
          const poke = getPokemonByIndex(idx);
          const nm = poke ? (poke.form || poke.name) : idx;
          qInput.value = nm;
          qInput.dataset.selectedIndex = idx;
          qInput.dataset.selectedName = nm;
          setClear(true);
          suggest.innerHTML = ''; // 清空下拉内容，避免 focus 回调再次弹出
          hideSuggest();
          qInput.focus();
        });
      });
    });
    qInput.addEventListener('blur', () => {
      hideTimer = setTimeout(hideSuggest, 200);
    });
    qInput.addEventListener('focus', () => {
      if (hideTimer) clearTimeout(hideTimer);
      if (qInput.value.trim() && suggest.children.length > 0) suggest.style.display = '';
    });
    // 回车直接收起下拉（应用按钮兜底）
    qInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); hideSuggest(); }
    });
  }

  // chip：一般组单选互斥；属性组 type 可多选（最多 2 个，再点取消）
  panel.querySelectorAll('.adv-chip').forEach(el => {
    el.addEventListener('click', () => {
      const g = el.dataset.group;
      if (g === 'type') {
        if (el.classList.contains('sel')) {
          el.classList.remove('sel'); // 已选中：取消
        } else {
          const selCount = panel.querySelectorAll('.adv-chip[data-group="type"].sel').length;
          if (selCount < 2) el.classList.add('sel'); // 最多选 2 个
        }
      } else {
        panel.querySelectorAll(`.adv-chip[data-group="${g}"]`).forEach(c => c.classList.remove('sel'));
        el.classList.add('sel');
      }
    });
  });
  panel.querySelector('#advFilterCloseBtn').addEventListener('click', closeAdvFilter);
  panel.querySelector('#advFilterClearBtn').addEventListener('click', () => {
    // 重置：直接恢复各控件默认值，避免重建 DOM 造成闪烁；关闭交给右上角 ✕
    panel.querySelectorAll('.adv-chip').forEach(c => {
      // 恢复各组「不限」（data-val 为空）为选中；个体值组无「不限」项，默认回 0v
      const isNone = c.dataset.val === '' || (c.dataset.group === 'ivcount' && c.dataset.val === '0');
      c.classList.toggle('sel', isNone);
    });
    const q2 = panel.querySelector('#advFilterQ');
    if (q2) {
      q2.value = '';
      q2.removeAttribute('data-selected-index');
      q2.removeAttribute('data-selected-name');
    }
    const sg = panel.querySelector('#advFilterSuggest');
    if (sg) { sg.innerHTML = ''; sg.style.display = 'none'; }
    const setNum = (id, v) => { const el = panel.querySelector('#' + id); if (el) el.value = v; };
    setNum('advFilterLvMin', 0);
    setNum('advFilterLvMax', MAX_LEVEL);
    setNum('advFilterIvMin', 0);
    setNum('advFilterIvMax', 186);
    setClear(false);
  });
  panel.querySelector('#advFilterApplyBtn').addEventListener('click', () => {
    const getChips = g => {
      const sel = panel.querySelector(`.adv-chip[data-group="${g}"].sel`);
      return sel ? sel.dataset.val : '';
    };
    // 属性组多选：收集全部选中的类型
    const getTypes = () => Array.from(panel.querySelectorAll('.adv-chip[data-group="type"].sel')).map(c => c.dataset.val);
    // 数值输入钳制：非法/超界回退到对应默认值（等级 0~100，个体值 0~186）
    const numClamp = (el, def, max) => {
      const n = parseInt('' + (el ? el.value : ''), 10);
      return isNaN(n) ? def : Math.max(0, Math.min(max, n));
    };
    const qInput = panel.querySelector('#advFilterQ');
    const pokeIdx = qInput?.dataset.selectedIndex || '';
    // 全部为默认值时视为取消：关闭面板、恢复普通列表
    // 全默认值视为取消；「不限」chip(data-val 为空)不计入有效筛选
    const chipAny = !!panel.querySelector('.adv-chip.sel:not([data-val=""])');
    const qAny = !!((qInput?.value || '').trim() || pokeIdx);
    const lvAny = numClamp(panel.querySelector('#advFilterLvMin'), 0, MAX_LEVEL) !== 0
      || numClamp(panel.querySelector('#advFilterLvMax'), MAX_LEVEL, MAX_LEVEL) !== MAX_LEVEL;
    const ivAny = numClamp(panel.querySelector('#advFilterIvMin'), 0, 186) !== 0
      || numClamp(panel.querySelector('#advFilterIvMax'), 186, 186) !== 186;
    if (!chipAny && !qAny && !lvAny && !ivAny) {
      _advFilter = null;
      syncAdvFilterUi();
      renderList();
      closeAdvFilter();
      return;
    }
    _advFilter = {
      poke: pokeIdx,
      q: pokeIdx ? '' : (qInput?.value || '').trim(),
      legend: getChips('legend'),
      shiny: getChips('shiny'),
      variant: getChips('variant'),
      src: getChips('src'),
      type: getTypes(),
      region: getChips('region'),
      lvMin: numClamp(panel.querySelector('#advFilterLvMin'), 0, MAX_LEVEL),
      lvMax: numClamp(panel.querySelector('#advFilterLvMax'), MAX_LEVEL, MAX_LEVEL),
      ivMin: numClamp(panel.querySelector('#advFilterIvMin'), 0, 186),
      ivMax: numClamp(panel.querySelector('#advFilterIvMax'), 186, 186),
      gender: getChips('gender'),
      ivCount: getChips('ivcount'),
      evolvable: getChips('evolvable'),
      lock: getChips('lock'),
      ball: getChips('ball'),
    };
    if (_advFilter.evolvable) ensureEvoDataForFilter();
    syncAdvFilterUi();
    renderList();
    closeAdvFilter();
  });
}

// 高级筛选中：隐藏基础搜索行，用预览条展示当前条件；清除链接恢复基础搜索行
function syncAdvFilterUi() {
  const root = $('rosterView');
  if (!root) return;
  const search = root.querySelector('.pokedex-search');
  const bar = $('rosterAdvBar');
  const active = !!_advFilter;
  if (search) search.style.display = active ? 'none' : '';
  if (bar) {
    bar.style.display = active ? '' : 'none';
    if (active) {
      bar.innerHTML = advFilterBadges(_advFilter)
        + '<a class="adv-bar-clear" id="advBarClear">清除筛选</a>';
      // 点击单个条件 tag 即移除该筛选；点击「清除筛选」移除全部（onclick 覆盖式绑定，避免多次重建累积监听）
      bar.onclick = (e) => {
        const chipEl = e.target.closest('.adv-bar-chip');
        const clearEl = e.target.closest('#advBarClear');
        if (chipEl && _advFilter) removeAdvBadge(_advFilter, chipEl.dataset.key);
        if (chipEl && _advFilter && advIsEmpty(_advFilter)) _advFilter = null;
        if (!chipEl && !clearEl) return;
        if (clearEl) _advFilter = null;
        syncAdvFilterUi();
        renderList();
      };
    } else {
      bar.onclick = null;
    }
  }
}

// 移除单个筛选条件字段；等级/个体值是数值输入，重置为默认（不限）而非删除，
// 否则 currentFilterPool 的 `!== ''` 判断会把 undefined 转成 NaN 过滤掉全部个体
function removeAdvBadge(F, k) {
  if (k === 'type') F.type = [];
  else if (k === 'lv') { F.lvMin = 0; F.lvMax = 100; }
  else if (k === 'iv') { F.ivMin = 0; F.ivMax = 186; }
  else if (k === 'ivcount') F.ivCount = '';
  else delete F[k];
}

// 所有条件均为默认/不限时视为空筛选：恢复到未启用状态
function advIsEmpty(F) {
  return !(F.poke || F.q || F.legend || F.shiny || F.variant || F.src || F.gender || F.evolvable || F.lock || F.ball
    || (F.type && F.type.length) || F.region
    || (Number(F.lvMin) > 0) || (Number(F.lvMax) < 100)
    || (Number(F.ivMin) > 0) || (Number(F.ivMax) < 186)
    || (F.ivCount !== '' && F.ivCount != null));
}

// 高级筛选条件预览条：每个 tag 可点击单独移除（data-key 标识来源字段）
const ADV_SRC_NAMES = { normal: '野生', mass: '大量出没', twist: '时空扭曲', legend: '每日神兽', fishing: '钓鱼', egg: '孵蛋', honey: '甜甜蜜', trade: '交换' };
function advFilterBadges(F) {
  const parts = [];
  if (F.poke) {
    const poke = getPokemonByIndex(String(F.poke));
    parts.push({ k: 'poke', t: poke ? (poke.form || poke.name) : F.poke });
  } else if (F.q) parts.push({ k: 'q', t: F.q });
  if (F.legend === 'normal') parts.push({ k: 'legend', t: '普通' });
  if (F.legend === 'legend') parts.push({ k: 'legend', t: '神兽' });
  if (F.shiny === 'normal') parts.push({ k: 'shiny', t: '非闪光' });
  if (F.shiny === 'shiny') parts.push({ k: 'shiny', t: '闪光' });
  if (F.shiny === 'square') parts.push({ k: 'shiny', t: '方闪' });
  if (F.variant === 'none') parts.push({ k: 'variant', t: '无特效' });
  if (F.variant === 'rgb') parts.push({ k: 'variant', t: 'RGB' });
  if (F.variant === 'polluted') parts.push({ k: 'variant', t: '污染' });
  if (F.variant === 'rainbow') parts.push({ k: 'variant', t: '炫彩' });
  if (F.src) parts.push({ k: 'src', t: ADV_SRC_NAMES[F.src] || F.src });
  if (F.ball === 'master-ball') parts.push({ k: 'ball', t: '大师球捕获' });
  if (F.type && F.type.length) parts.push({ k: 'type', t: F.type.join('+') });
  if (F.region) parts.push({ k: 'region', t: F.region });
  const lvMin = Number(F.lvMin), lvMax = Number(F.lvMax);
  const lv = [];
  if (!isNaN(lvMin) && lvMin > 0) lv.push(`≥${lvMin}`);
  if (!isNaN(lvMax) && lvMax < 100) lv.push(`≤${lvMax}`);
  if (lv.length) parts.push({ k: 'lv', t: `等级${lv.join(' ')}` });
  const ivMin = Number(F.ivMin), ivMax = Number(F.ivMax);
  const iv = [];
  if (!isNaN(ivMin) && ivMin > 0) iv.push(`≥${ivMin}`);
  if (!isNaN(ivMax) && ivMax < 186) iv.push(`≤${ivMax}`);
  if (iv.length) parts.push({ k: 'iv', t: `个体值${iv.join(' ')}` });
  if (F.ivCount !== '' && F.ivCount != null) parts.push({ k: 'ivcount', t: `恰好${F.ivCount}V` });
  if (F.gender) parts.push({ k: 'gender', t: F.gender === 'male' ? '雄性' : F.gender === 'female' ? '雌性' : '无性' });
  if (F.evolvable) parts.push({ k: 'evolvable', t: '可进化' });
  if (F.lock === 'locked') parts.push({ k: 'lock', t: '已锁定' });
  if (F.lock === 'unlocked') parts.push({ k: 'lock', t: '未锁定' });
  return parts.map(b => `<span class="adv-bar-chip" data-key="${b.k}">${b.t}</span>`).join('');
}

// ===== 批量放生 =====

function showContextMenu(x, y) {
  let menu = document.getElementById('rosterCtxMenu');
  if (!menu) {
    menu = document.createElement('div');
    menu.id = 'rosterCtxMenu';
    menu.className = 'shop-ctx-menu';
    document.body.appendChild(menu);
  }
  menu.innerHTML = `<div class="shop-ctx-item" data-action="boxView">${_boxView ? '列表视图' : '盒子视图'}</div><div class="shop-ctx-item" data-action="advFilter">高级筛选</div><div class="shop-ctx-item" data-action="batchRelease">批量放生</div>`;
  const { x: lx, y: ly } = logicViewport(x, y); // zoom 下还原逻辑坐标
  const b = popupBounds(); // 夹紧在机身内：手游双屏下机身只占屏幕中间一块
  menu.style.left = Math.min(lx, b.right - 120) + 'px';
  menu.style.top = Math.min(ly, b.bottom - 70) + 'px';
  menu.style.display = 'block';
  menu.onclick = (e) => {
    const act = e.target.closest('[data-action]')?.dataset.action;
    hideContextMenu();
    if (act === 'boxView') toggleBoxView();
    else if (act === 'advFilter') openAdvFilter();
    else if (act === 'batchRelease') startBatchRelease();
  };
  _ctxUnwatch?.();
  _ctxUnwatch = watchOutsidePress(menu, hideContextMenu);
}

// 右键菜单：列表 / 盒子（网格）视图切换，选择持久化
function toggleBoxView() {
  _boxView = !_boxView;
  try { localStorage.setItem('rosterBoxView', _boxView ? '1' : '0'); } catch (e) {}
  if (_batchRelease) setBatchWheel(true); // 重算紧凑样式（盒子视图下不套用）
  renderList();
}

let _ctxUnwatch = null; // 点外面收菜单的解绑函数（每次弹出重新挂）
function hideContextMenu() {
  const menu = document.getElementById('rosterCtxMenu');
  if (menu) menu.style.display = 'none';
  _ctxUnwatch?.();
  _ctxUnwatch = null;
}

function startBatchRelease() {
  _batchRelease = true;
  _batchSelected = new Set();
  setRosterTitle('批量放生');
  setBatchWheel(true);
  renderList();
}

export function cancelBatchRelease() {
  if (!_batchRelease) return;
  _batchRelease = false;
  _batchSelected = new Set();
  setBatchWheel(false);
  hideConfirmBar();
  restoreRosterTitle();
  renderList();
}

export function isBatchReleasing() {
  return _batchRelease;
}

// 批量放生时降低列表滚轮灵敏度（增量减半），避免误滚过目标行；并切换到紧凑行样式，一次展示更多行
let _batchWheel = null;
function setBatchWheel(on) {
  const list = $('rosterList');
  if (!list) return;
  // 盒子视图下不套用紧凑行样式（会压扁格子），仅保留滚轮降速
  list.classList.toggle('batch-compact', on && !_boxView);
  if (on && !_batchWheel) {
    _batchWheel = e => { e.preventDefault(); list.scrollTop += e.deltaY * 0.5; };
    list.addEventListener('wheel', _batchWheel, { passive: false });
  } else if (!on && _batchWheel) {
    list.removeEventListener('wheel', _batchWheel);
    _batchWheel = null;
  }
}

// 标题 helper：与 ui.js showView 的标题格式保持一致（返回图标 + 文本）
function setRosterTitle(text) {
  const t = $('appTitle');
  if (!t) return;
  t.innerHTML = `<svg style="width:16px;height:16px;vertical-align:middle;fill:var(--ui-color);transform:translateY(-1px);" viewBox="0 0 1024 1024"><use xlink:href="#icon-back"/></svg> ${text}`;
  t.dataset.action = 'back';
}
function restoreRosterTitle() {
  setRosterTitle('宝可梦');
}

function toggleBatchRow(row) {
  const id = row.dataset.rid;
  if (_batchSelected.has(id)) { _batchSelected.delete(id); row.classList.remove('roster-batch-sel'); }
  else { _batchSelected.add(id); row.classList.add('roster-batch-sel'); }
  updateBatchBar();
}

// 确认框固定挂到当前屏底部（手游模式下即下屏），不遮挡列表；
// 已弹出时只更新数字不重建，避免每选一只都滑入滑出
function updateBatchBar() {
  const n = _batchSelected.size;
  if (n === 0) { hideConfirmBar(); return; }
  const exist = document.getElementById('confirmBar');
  if (exist && exist.dataset.role === 'batchRelease') {
    exist.querySelector('.text-box-content').textContent = `已选中 ${n} 只，确定放生？`;
    return;
  }
  const bar = showConfirmBar(
    `已选中 ${n} 只，确定放生？`,
    () => { doBatchRelease(); return true; }, // 保持显示结果
    () => cancelBatchRelease(),
    { height: '40px' } // 批量放生专用矮框，不占用列表空间
  );
  if (bar) bar.dataset.role = 'batchRelease';
}

function doBatchRelease() {
  if (_batchSelected.size === 0) return;
  const arr = gameData.roster || [];
  const names = [];
  const toRemove = new Set([..._batchSelected]);
  let gained = 0;
  for (let i = arr.length - 1; i >= 0; i--) {
    if (toRemove.has(arr[i].id) && !arr[i].locked && !pokemonOccupancy(arr[i]).length) {
      names.push(rosterName(arr[i]));
      gained += releaseXpOf(arr[i]); // 移除前累计各个体返还经验
      arr.splice(i, 1);
    }
  }
  addSystemLog(`批量放生了 ${names.length} 只宝可梦`);
  saveGame();
  const n = names.length;
  const candies = addReleaseXp(gained); // 结算返还：累计经验池并产出糖果
  _batchRelease = false;
  _batchSelected = new Set();
  setBatchWheel(false);
  restoreRosterTitle();
  // 显示结果 1.5 秒后关闭并刷新（含放生返还经验/糖果产出提示）
  showConfirmBar(`已放生 ${n} 只宝可梦${releaseXpText(gained, candies)}`, null, null, { noButtons: true, height: '40px' });
  setTimeout(() => {
    hideConfirmBar();
    renderList();
  }, 1500);
}
// 放生后撤掉所有占用：饲育屋/孵蛋周、派遣、训练、配队
function vacateReleasedPokemon(id) {
  import('./nursery.js').then(m => m.removeNurseryByPokemon(id)).catch(() => {});
  import('./dispatch.js').then(m => m.removeDispatchByPokemon(id)).catch(() => {});
  import('./train.js').then(m => m.removeTrainingByPokemon(id)).catch(() => {});
  import('./team.js').then(m => { m.removePokemonFromAllTeams(id); saveGame(); }).catch(() => {});
}

function releasePokemon(id) {
  const p = (gameData.roster || []).find(r => r.id === id);
  if (!p || _releasing) return;
  if (p.locked) {
    showConfirmBar('宝可梦已锁定，先解锁才能放生', null, null, { singleButton: true });
    return;
  }
  const tags = pokemonOccupancy(p).map(k => OCCUPY_TAGS[k]);
  if (tags.length) {
    showConfirmBar(
      `这只宝可梦正处于${tags.join('、')}，放生后会从对应位置移除。确定继续？`,
      () => { _releasing = true; openReleaseConfirm(p); },
      null,
      { overlay: true },
    );
    return;
  }
  _releasing = true;
  openReleaseConfirm(p);
}

function openReleaseConfirm(p) {
  const id = p.id;
  const poke = getPokemonByIndex(String(p.species));
  const poolBefore = gameData.stats.releaseXpPool || 0; // 放生前池值，供进度条/数字滚动动画用
  let gainedCandies = 0; // 本次放生产出的经验糖果数
  let gained = 0; // 本次放生返还经验
  let committed = false; // 确认瞬间是否已提交（移除个体并结算返还）
  showGoodbyeConfirm({
    poke,
    nick: p.nickname || '',
    prompt: '确定要放生吗？',
    shiny: !!p.shiny,
    variant: p.variant || null,
    twoStep: true, // 两阶段：确认后先「再见！」+ 图标缩小，动画结束后自动展示返还经验提示
    title: '放生', // 顶部标题显示「放生」，点击标题等同于取消
    // 点击「确定」的瞬间立即提交：移除个体 + 结算返还经验并产糖 + 存档。
    // 提交后宝可梦已不在仓库，后续无论点确定还是按返回都只是收尾展示，杜绝结算完成但个体未移除的空窗刷糖。
    onOk: () => {
      const arr = gameData.roster || [];
      const ri = arr.findIndex(r => r.id === id);
      if (ri < 0) return; // 个体已不在仓库，无需重复提交
      arr.splice(ri, 1);
      vacateReleasedPokemon(id);
      gained = releaseXpOf(p);
      gainedCandies = addReleaseXp(gained);
      committed = true;
      stopShinySparkleLoop($('rosterView'));
      addSystemLog('pokemon_release', { pokemon: p.species, shiny: !!p.shiny });
      saveGame();
    },
    // 动画结束自动展示返还经验（个体已在 onOk 移除，此处只读已结算结果）
    confirmText: () => releaseXpText(gained, gainedCandies),
    // 宝可梦隐藏后在其原位置展示经验池进度动画（onOk 已结算，直接读新值）
    poolText: () => {
      return { before: poolBefore, after: gameData.stats.releaseXpPool || 0, max: EXP_CANDY_XP, candies: gainedCandies };
    },
    onConfirm: () => {
      _releasing = false;
      // 兜底：动画确认路径异常导致 onOk 未提交时补一次移除结算（正常流程 onOk 已处理）
      if (!committed) {
        const arr = gameData.roster || [];
        const ri = arr.findIndex(r => r.id === id);
        if (ri >= 0) {
          arr.splice(ri, 1);
          vacateReleasedPokemon(id);
          gained = releaseXpOf(p);
          gainedCandies = addReleaseXp(gained);
          stopShinySparkleLoop($('rosterView'));
          addSystemLog('pokemon_release', { pokemon: p.species, shiny: !!p.shiny });
          saveGame();
        }
      }
      restoreRosterList();
    },
    onCancel: () => {
      _releasing = false;
      // 确认后按返回：放生已提交（个体已移除），等同确认收尾回列表
      if (committed) restoreRosterList();
    },
  });
}

// 该个体获得时那次遭遇的日志（一行小字，附在获得时间下）：按 originSpecies 匹配，进化后不会串到别的日志
function latestLogLine(idx, obtainedAt, source) {
  const logs = (gameData.encounterLogs || {})[idx] || [];
  if (logs.length === 0) return null;
  // 同物种的日志里可能同时躺着孵蛋、捕获、交换、出没：先按来源收窄（孵出来的那只不该显示
  // "用大师球抓住"），旧档日志没写 source 时退回全量
  const sameSource = source ? logs.filter(l => l && l.source === source) : [];
  const pool = sameSource.length ? sameSource : logs;
  // 优先取与该个体获得时刻最接近的日志（日志与建档同刻写入，容差内精确匹配），
  // 避免同一物种其他个体（尤其孵化/交换）的日志张冠李戴
  let best = null;
  let bestDiff = 5000;
  for (const l of pool) {
    if (!l || l.time == null) continue;
    const d = Math.abs(l.time - obtainedAt);
    if (d < bestDiff) { bestDiff = d; best = l; }
  }
  return describeLogEntry(best || [...pool].sort((a, b) => b.time - a.time)[0]);
}

// 详情页返回列表
export function restoreRosterList() {
  stopShinySparkleLoop($('rosterView'));
  closeCrownPanel(); // 面板挂在屏幕上而不是列表里，不主动关会残留在列表上
  // 背包王冠入口：返回 = 回到「选择宝可梦使用王冠」列表（可接着给别的宝可梦用），退出选取才回背包来源页
  if (_crownPickFrom != null) {
    const from = _crownPickFrom;
    _crownPickFrom = null;
    _detailId = null;
    _detailJumpedToPokedex = false;
    _detailEvoAllowed = false;
    _detailReturnFn = null;
    showRosterPicker({ mode: 'crown', from });
    return;
  }
  if (_featherPickFrom != null) {
    const from = _featherPickFrom;
    _featherPickFrom = null;
    _detailId = null;
    _detailJumpedToPokedex = false;
    _detailEvoAllowed = false;
    _detailReturnFn = null;
    showRosterPicker({ mode: 'rainbow', from });
    return;
  }
  if (_detailId == null) return;
  _detailJumpedToPokedex = false;
  _detailEvoAllowed = false; // 退出详情就关掉改性格/进化的开关，别漏给下一次别的入口
  // 从悬赏提交/交换选择列表进入的详情：返回直接恢复来源列表
  if (_detailReturnFn) { leaveRosterDetailToList(); return; }
  _detailId = null;
  const rootEl = $('rosterView');
  if (rootEl) {
    rootEl.querySelector('.pokedex-search').style.display = '';
    rootEl.querySelector('.roster-header').style.display = '';
  }
  const prog = $('rosterProgress');
  if (prog) prog.style.display = '';
  // keepSearch：详情返回列表要还原进入详情前的搜索/筛选上下文，而不是当作一次新的进入
  showRosterView(false, { keepSearch: true });
  // 恢复列表滚动位置（见 restoreListScroll）
  restoreListScroll(Number($('rosterList')?.dataset.savedScroll || 0));
}

let _suppressRecordUntil = 0; // 回位期间暂停记录：浏览器夹出来的中间值会把记录越踩越低

// 回位：列表重绘后高度要等懒加载的图标撑起来，写一次会被夹住，得反复试到位置站住（上限约 1 秒）。
// 试的过程每帧都在改位置，会像"列表自己在往下滚"，所以先把列表隐掉，站住再显示
function restoreListScroll(top) {
  const list = $('rosterList');
  if (!list || !(top > 0)) return;
  _suppressRecordUntil = Date.now() + 1200;
  list.style.visibility = 'hidden';
  let tries = 0;
  const apply = () => {
    list.scrollTop = top;
    if (Math.abs(list.scrollTop - top) > 1 && ++tries < 60) {
      requestAnimationFrame(apply);
      return;
    }
    list.style.visibility = '';
    _suppressRecordUntil = 0;
  };
  requestAnimationFrame(apply);
}

// 列表位置随手记：视图隐藏（display:none）会把 scrollTop 归零，只在"进详情时记一次"会还原到很久以前的位置
function bindListScroll() {
  const list = $('rosterList');
  if (!list || list.dataset.scrollBound) return;
  list.dataset.scrollBound = '1';
  list.addEventListener('scroll', () => {
    if (_detailId != null) return; // 详情里列表被置零，别把记录冲掉
    if ($('rosterView')?.style.display === 'none') return; // 视图隐藏时也会归零，同样不能记
    if (Date.now() < _suppressRecordUntil) return; // 回位过程中浏览器夹出来的中间值不能记
    list.dataset.savedScroll = String(list.scrollTop);
  }, { passive: true });
}

export function isRosterInDetail() {
  return _detailId != null;
}

// 是否通过"获得宝可梦→查看详情"进入的详情页（返回时应直接回来源页而非仓库列表）
export function isRosterDetailFromObtain() {
  return _detailFromView != null;
}

// 从"获得宝可梦→查看详情"进入的详情页按返回：清理详情状态，直接回来源页
export function leaveRosterDetailToSource() {
  stopShinySparkleLoop($('rosterView'));
  if (_detailId == null) return;
  _detailId = null;
  _detailReturnFn = null;
  _detailJumpedToPokedex = false;
  const rootEl = $('rosterView');
  if (rootEl) {
    rootEl.querySelector('.pokedex-search').style.display = '';
    rootEl.querySelector('.roster-header').style.display = '';
  }
  const prog = $('rosterProgress');
  if (prog) prog.style.display = '';
  const target = _detailFromView || 'idleView';
  _detailFromView = null;
  showView(target);
  resetNav(); // 直接回来源页/挂机页，清空导航栈（等价于原先"返回回挂机页"）
  // 手游双屏：下半屏跟着收尾，否则会停在仓库页
  if (isDualLayout()) {
    if (isStageView(target)) closeAppArea();
    else pushNav('phoneView');
  }
}

// ---------- 页面入口 ----------
let _uiBound = false; // 搜索/筛选/表头事件只需初始化一次

// ---------- 选取模式（配队/训练） ----------
// 配队/训练页点击空位跳转仓库列表，点击列表项直接把该宝可梦加入目标

export function isRosterPicking() {
  return _picker != null;
}

// 进入选取模式；picker.from 为返回目标视图（teamView / trainView）
export function showRosterPicker(picker) {
  _picker = picker || null;
  _crownPickFrom = null;
  _featherPickFrom = null;
  _detailFromView = null;
  showRosterView(true); // 选取模式不压栈：返回由配队/训练页的返回链处理
  // 背包入口：标题栏替换为道具名（与仓库列表同款页面，仅标题不同）
  const pickerTitle = picker?.mode === 'expcandy' ? '经验糖果' : picker?.mode === 'rainbow' ? '虹色之羽' : '';
  if (pickerTitle) {
    const t = $('appTitle');
    if (t) {
      t.innerHTML = `<svg style="width:16px;height:16px;vertical-align:middle;fill:var(--ui-color);transform:translateY(-1px);" viewBox="0 0 1024 1024"><use xlink:href="#icon-back"/></svg> ${pickerTitle}`;
      t.dataset.action = 'back';
    }
  }
}

// 反向入口：背包点王冠 → 挑宝可梦使用（正门在个体详情页点「个体值」标题）
export function openCrownPicker(key) {
  if ((gameData.items[key] || 0) <= 0) return; // 库存 0 不响应，不跳转宝可梦列表
  const from = getAppChannelView() || getCurrentView();
  showRosterPicker({ mode: 'crown', from });
}

// 反向入口：背包点虹色之羽 → 只挑污染宝可梦
export function openFeatherPicker(key) {
  if ((gameData.items[key] || 0) <= 0) return;
  const from = getAppChannelView() || getCurrentView();
  showRosterPicker({ mode: 'rainbow', from });
}

// 返回按钮：离开选取模式并恢复来源页（配队/训练重新渲染）
export function leaveRosterPicker() {
  const p = _picker;
  _picker = null;
  if (p?.mode === 'activity') import('./activity.js').then(m => m.reopenActivity());
  else if (p?.mode === 'team') import('./team.js').then(m => m.restoreTeamView());
  else if (p?.mode === 'train') import('./train.js').then(m => m.showTrainView());
  else if (p?.mode === 'nursery') import('./nursery.js').then(m => m.showNurseryView());
  else if (p?.mode === 'expcandy' || p?.mode === 'crown' || p?.mode === 'rainbow') {
    const target = fromWithEncounterGuard(p?.from);
    showView(target);
    // 从仓库列表页进入（背包全局显示，可在仓库直接点）：返回后仍停留仓库列表，
    // showView 只切视图不重渲染，这里按普通模式重绘列表，清除选取提示
    if (target === 'rosterView') renderList();
  }
  else showView(p?.from || 'idleView');
}

// 经验糖果来源页特殊处理：遭遇时进入本流程后遭遇可能在后台已结束
// （自动捕捉/逃跑完成、encounterView 已隐藏），此时不再切回遭遇页（会显示残留空页），回挂机页
function fromWithEncounterGuard(from) {
  if (from === 'encounterView' && phase !== 'encounter') return 'idleView';
  return from || 'idleView';
}

// 点击列表项：直接加入目标（配队/训练）并返回来源页
function pickRow(rid) {
  const p = _picker;
  _picker = null;
  if (!p) return;
  if (p.mode === 'team') import('./team.js').then(m => m.addToTeam(rid, p.slot));
  else if (p.mode === 'train') import('./train.js').then(m => m.addToTraining(rid, p.slot));
  else if (p.mode === 'activity') import('./activity.js').then(m => m.pickForActivity(rid, p.slot));
  else if (p.mode === 'nursery') import('./nursery.js').then(m => m.addToNursery(rid, p.slot));
  else if (p.mode === 'expcandy') import('./exp-candy.js').then(m => m.useExpCandyOn(rid, false, p.from));
  else if (p.mode === 'crown') openCrownForPick(rid, p.from);
  else if (p.mode === 'rainbow') openFeatherForPick(rid, p.from);
}

// 背包反向入口选中后：落到该个体详情页并直接弹王冠面板（与详情页点「个体值」标题一致）。
// 返回回到「选择宝可梦使用王冠」列表（同经验糖果用完回选取列表），退出选取才回背包来源页
function openCrownForPick(rid, from) {
  _picker = null; // 详情页由仓库详情逻辑接管返回，不留选取态给 goBack 的选取判断
  _crownPickFrom = from || null;
  _detailFromView = null;
  _detailReturnFn = null;
  _detailEvoAllowed = false; // 挑一只来用的入口，不给改性格/进化
  showRosterDetail(rid);
  openCrownPanel();
}

// 背包虹色之羽入口选中后：落到详情页，点「外观：污染」行确认净化
function openFeatherForPick(rid, from) {
  _picker = null;
  _featherPickFrom = from || null;
  _crownPickFrom = null;
  _detailFromView = null;
  _detailReturnFn = null;
  _detailEvoAllowed = false;
  showRosterDetail(rid);
  const entry = (gameData.roster || []).find(r => r.id === rid);
  if (entry) openFeatherConfirm(entry);
}

export function showRosterView(noNav, opts) {
  const o = opts || {};
  _crownPickFrom = null; // 回到仓库列表即退出王冠选取流程，避免状态残留到下一次进详情
  _featherPickFrom = null;
  // 进入前不在仓库视图 = 从其它页面重新进入列表（手机菜单、背包经验糖果等）
  const fromOtherView = getCurrentView() !== 'rosterView';
  // 正常入口压栈（返回回来源页）；选取/子流程模式传 true 跳过，避免污染导航栈
  bindListScroll();
  if (!noNav) pushNav('rosterView');
  if (!_uiBound) {
    setupSearch();
    setupFilter();
    setupTypeFilter();
    setupRegionFilter();
    setupHeaderSort();
    setupSelectAll();
    bindDetailSwipe();
    _uiBound = true;
  }
  _detailId = null;
  _detailJumpedToPokedex = false;
  // 从其它入口重新进入仓库列表：清掉残留的批量放生状态（标题由 showView 统一恢复）
  if (_batchRelease) { _batchRelease = false; _batchSelected = new Set(); setBatchWheel(false); hideConfirmBar(); }
  const rootEl = $('rosterView');
  if (rootEl) {
    const s = rootEl.querySelector('.pokedex-search');
    if (s) s.style.display = '';
    const h = rootEl.querySelector('.roster-header');
    if (h) h.style.display = '';
  }
  // 搜索框只属于当前这次浏览：从其它页面重新进入时清空，否则上次留在框里的搜索词会一直带过去，
  // 之后从首页点经验糖果，选取页便会沿用旧搜索词，只显示命中的宝可梦而不是完整列表。
  // opts.keepSearch 保留（详情返回列表要还原进入详情前的搜索上下文）；仍在仓库视图内时同样保留
  //（选取模式中重绘、糖果结算后回到选取列表）。
  const searchInput = $('rosterSearchInput');
  if (searchInput) {
    if (!o.keepSearch && fromOtherView) searchInput.value = '';
    // 同步清空按钮显隐（有搜索词时显示清空按钮）
    const clearBtn = $('rosterSearchClear');
    if (clearBtn) clearBtn.style.display = searchInput.value.trim() ? '' : 'none';
  }
  // 兜底：上一次「仓库情况」借用的筛选若没走正常返回（如从搜索列表点进个体详情后一路退回），
  // 重新进入仓库时还原，避免精确筛选残留到之后的正常浏览
  if (fromOtherView && _advFromSearch && !o.advSearch) {
    _advFilter = _advPrevForSearch;
    _advPrevForSearch = null;
    _advFromSearch = false;
  }
  const prog = $('rosterProgress');
  if (prog) prog.style.display = '';
  const listEl = $('rosterList');
  syncAdvFilterUi(); // 恢复高级筛选预览条状态（搜索行显隐）
  renderList();
  showView('rosterView');
  // 渲染时视图还藏着（clientHeight 为 0），按可见高度补一次窗口，别让底部留白
  if (!_boxView) vFill(true);
  // 重新进入列表：渲染那一刻图标还在懒加载、行高没成型，浏览器会把滚动夹到较小值，
  // 等两帧高度稳定后按记录回位（同一视图内重绘不受影响，别干扰正常浏览）
  if (fromOtherView) restoreListScroll(Number(listEl?.dataset.savedScroll || 0));
}

// 全选：把当前筛选结果全部勾入批量放生
function setupSelectAll() {
  const btn = $('rosterSelectAll');
  if (!btn) return;
  btn.addEventListener('click', () => {
    if (!_batchRelease) return;
    currentFilterPool().forEach(p => _batchSelected.add(p.id));
    renderList(); // 重绘行样式并刷新底部确认栏
  });
}

// 从“获得宝可梦→查看详情”进入仓库个体详情（捕获/孵蛋/交换成功后的确认跳转）
// fromView：从该页面离开后，详情返回列表时再返回优先回到这里
export function showRosterDetailById(id, fromView) {
  _detailFromView = fromView || 'idleView';
  _detailReturnFn = null; // 背后的列表就是仓库，清掉来源列表的返回回调，让详情支持切上下一只
  _detailEvoAllowed = false; // 捕获/孵蛋/交换后的“查看详情”不算正常途径
  showRosterView();    // 先渲染并显示仓库列表
  showRosterDetail(id); // 再进入该个体的详情
}

// 经验糖果使用后刷新当前个体详情（等级/经验已变化，就地重渲染）
export function refreshRosterDetail(id) {
  if (_detailId !== id) return;
  showRosterDetail(id);
}

// 从悬赏提交/交换选择列表进入个体详情（第三层）
// returnFn：详情页按返回时执行，负责切回来源视图并恢复其子页状态
export function showRosterDetailFromList(id, returnFn) {
  _detailEvoAllowed = false; // 悬赏/交换/放入等「挑一只来用」的入口
  _detailFromView = null;
  _detailReturnFn = typeof returnFn === 'function' ? returnFn : null;
  // 不压导航栈：详情是来源列表的子层级，返回靠 returnFn 恢复来源视图。
  // 若压栈 rosterView，交换（非 peer 组）场景返回后会残留栈项，导致退出时多按一次
  showRosterView(true);
  showRosterDetail(id);
}

// 从其他页面查看「仓库情况」（交换详情页、图鉴详情页）：跳到仓库列表并精确筛出该宝可梦。
// 不能用普通搜索框——普通搜索是子串模糊匹配（0025-1 会把 0025-10 / 0025-11 一起搜出来）；
// 这里借高级筛选的 poke 条件（与面板里点选某一只同口径：String(p.species) === poke 精确匹配）。
// returnFn：仓库页按返回时执行，负责切回来源视图并恢复其子页状态
export function showRosterSearch(q, returnFn) {
  _detailEvoAllowed = false;
  _detailFromView = null;
  _detailReturnFn = typeof returnFn === 'function' ? returnFn : null;
  if (!_advFromSearch) _advPrevForSearch = _advFilter; // 记住进入前的筛选，离开时还原
  _advFromSearch = true;
  _advFilter = {
    poke: String(q), q: '',
    legend: '', shiny: '', variant: '', src: '', type: [], region: '',
    lvMin: 0, lvMax: MAX_LEVEL, ivMin: 0, ivMax: 186,
    ivCount: '', gender: '', evolvable: '', lock: '', ball: '',
  };
  // 不压栈：返回靠 returnFn 恢复来源视图。条件交给高级筛选预览条展示（可点 tag 或「清除筛选」取消）
  showRosterView(true, { advSearch: true });
}

// 是否从悬赏提交/交换选择列表进入的详情页（返回时应直接恢复来源列表）
export function isRosterDetailFromList() {
  return _detailReturnFn != null;
}

// 从悬赏提交/交换选择列表进入的详情页按返回：清理详情状态，恢复来源列表
// 「仓库情况」列表模式（showRosterSearch，_detailId 为空）同样走此返回，仅跳过详情清理
export function leaveRosterDetailToList() {
  stopShinySparkleLoop($('rosterView'));
  const fn = _detailReturnFn;
  _detailReturnFn = null;
  // 「仓库情况」借用高级筛选做精确匹配：离开时还原进入前的筛选状态
  if (_advFromSearch) {
    _advFilter = _advPrevForSearch;
    _advPrevForSearch = null;
    _advFromSearch = false;
  }
  if (_detailId != null) {
    _detailId = null;
    _detailJumpedToPokedex = false;
    const rootEl = $('rosterView');
    if (rootEl) {
      rootEl.querySelector('.pokedex-search').style.display = '';
      rootEl.querySelector('.roster-header').style.display = '';
    }
    const prog = $('rosterProgress');
    if (prog) prog.style.display = '';
  } else {
    const input = $('rosterSearchInput');
    if (input) input.value = '';
    const clearBtn = $('rosterSearchClear');
    if (clearBtn) clearBtn.style.display = 'none';
  }
  syncAdvFilterUi(); // 还原后同步搜索行 / 高级筛选预览条的显隐
  const rv = $('rosterView');
  if (rv) rv.style.display = 'none';
  if (fn) fn();
}

// 详情页跳转图鉴中：仅在图鉴页可见时生效（返回键应回到详情页）
export function isRosterDetailJumpedToPokedex() {
  return _detailJumpedToPokedex && $('pokedexView')?.style.display !== 'none';
}

// 从图鉴返回仓库详情页（图鉴页按返回 → 回到详情页，再按返回走原详情返回逻辑）
export function returnRosterDetailFromPokedex() {
  _detailJumpedToPokedex = false;
  // 恢复图鉴列表状态：清除日志视图标志，恢复搜索框/表头/进度显示（无需重建列表）
  setPokedexInLogView(false);
  const s = document.querySelector('.pokedex-search');
  if (s) s.style.display = '';
  const h = document.querySelector('.pokedex-header');
  if (h) h.style.display = '';
  const prog = $('pokedexProgress');
  if (prog) prog.style.display = '';
  stopShinySparkleLoop($('rosterView'));
  if (_detailId == null) return;
  showView('rosterView');
  showRosterDetail(_detailId);
}
