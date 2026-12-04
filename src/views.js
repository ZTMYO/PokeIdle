import { CANDY_EXCHANGE, ITEM_NAMES, ITEM_RATES, CATCH_RATES, CATCH_BONUS_INC, ULTRA_BALL_ADD, FLEE_CHANCE, FLEE_CHANCE_INC, FLEE_CHANCE_MAX, SHINY_CHANCE, SQUARE_SHINY_CHANCE, EGG_SHINY_CHANCE, CHARM_SHINY_CHANCE, CHARM_UNCAUGHT_CHANCE, ENCOUNTER_MIN, ENCOUNTER_MAX, BUFF_DURATION, BUFF_ENCOUNTER_MIN, BUFF_ENCOUNTER_MAX, HONEY_RARITY_BOOST, CHARM_RARITY_BOOST, FISH_POKEMON_CHANCE, FISH_BUFF_POKEMON_CHANCE, FISH_RARE_RATE, FISH_WAIT_MIN, FISH_WAIT_MAX, FISH_QTY_MIN, FISH_QTY_MAX, FISH_TRIGGER_MIN, FISH_TRIGGER_MAX, FISH_EVO_CHANCE, REGION_CYCLE, PX_PER_METER, AUTO_FLEE_TIMEOUT, ROAD_SPECIAL_CHANCE, ROAD_SPEED_WALK, ROAD_SPEED_RUN, ROAD_SPEED_BIKE, HATCH_DIST_MIN, HATCH_DIST_MAX, BOUNTY_PER_REGION, TM_PRICE_TIERS, TM_SHOP_DAILY, BOUNTY_CANDY_MIN, BOUNTY_CANDY_MAX, BOUNTY_COMMON_QTY_MIN, BOUNTY_COMMON_QTY_MAX, BLOCK_DISTANCE, BLOCK_QUALITY, TRADE_REFRESH_MS, TRADE_SHINY_CHANCE, FARM_PLANT_COST, FARM_MATURE_MIN, FARM_MATURE_MAX, FARM_HARVEST_MIN, FARM_HARVEST_MAX, FARM_MAX_WATER, FARM_WATER_DROP, FARM_BOARD_DEMANDS, FARM_BOARD_BIG_QTY_MIN, FARM_BOARD_BIG_QTY_MAX, FARM_BOARD_MEGA_QTY_MIN, FARM_BOARD_MEGA_QTY_MAX, FARM_HELPER_WORK_STAGE, FARM_HELPER_REST, MASS_GEN_MIN, MASS_GEN_MAX, MASS_DURATION, MASS_COUNT_MIN, MASS_COUNT_MAX, MASS_SPAWN_MIN, MASS_SPAWN_MAX, MASS_SPAWN_HONEY_MIN, MASS_SPAWN_HONEY_MAX, MASS_SHINY_CHANCE, TWIST_GEN_MIN, TWIST_GEN_MAX, TWIST_DURATION, TWIST_COUNT_MIN, TWIST_SHINY_CHANCE, TWIST_SPAWN_MIN, TWIST_SPAWN_MAX, TWIST_SPAWN_HONEY_MIN, TWIST_SPAWN_HONEY_MAX, TWIST_GUARANTEED_IVS, TWIST_RGB_CHANCE, TWIST_POLLUTED_CHANCE, WILD_LEVEL_MAX, LEGEND_ENCOUNTER_RATE, LEGEND_ENCOUNTER_RATE_BUFF, LEGEND_PITY, LEGEND_LEVEL, TRAIN_SLOTS, TRAIN_XP_PER_MIN, TRAIN_LAZY, TRAIN_SATIETY_MAX, TRAIN_SATIETY_DRAIN_PER_MIN, TRAIN_SATIETY_EAT_AT, TRAIN_SATIETY_PER_BERRY, BATTLE_REFRESH_MS, BATTLE_TIER_BAND, COIN_RATE, DEALER_STAND, BJ_MULT, PENGUIN_STEPS, PENGUIN_BREAK_CHANCE, PENGUIN_MULT, HAND_SIZE, RIICHI_COST, GACHA_DRAW_COST, GACHA_DUP_REFUND, EXP_CANDY_XP, EXP_CANDY_DROP, RELEASE_XP_RATE, TRADE_LEVEL_CHANCE, TRADE_WANT_LEVEL_MIN, TRADE_WANT_LEVEL_MAX, FOLLOWER_DRAW_COST, FOLLOWER_TIER_CHANCE, FOLLOWER_TIER_BOOST, FOLLOWER_STAR_MIN, FOLLOWER_EFFECTS, DISPATCH_DURATIONS, DISPATCH_DUR_MULT, DISPATCH_CANDY_PER_HOUR, DISPATCH_CANDY_JITTER, DISPATCH_FREE_SLOTS, DISPATCH_TYPE_BOOST, DISPATCH_VARIANT_CANDY_BONUS, DISPATCH_EVO_MAX_CHANCE, AUTO_CATCH_BALLS_DEFAULT } from './config.js';
import { TENT_DEX_GATE, TENT_FLOOR_LEVELS, TENT_PAYOUT_MULT, TENT_RECORD_MAX } from './config.js';
import { phase, gameData, allPokemon, getPokemonByIndex, getCurrentRegion, getCurrentRoadInfo, currentEncounter, honeyBuffActive, charmBuffActive, saveGame, flushSave, setSaveSuspended, formatNum, formatExact as fmtFull, pad, pushNav, setGameData, getDefaultSave, ensureGpsState, _fishing, isPokemon, emptyDayStats, getDayStats } from './state.js';
import { $, showView, updateTextBox, hideTextBox, updateBackpack, updateStats, applyWindowBg, isOnGameView, isUiMobile, applyCharSprites, showConfirmBar, logicViewport, popupBounds, getUiMode, applyUiMode, isMobilePlatform, touchText, watchOutsidePress, viewportToLogic, tryLoadPokemonIcon, tryLoadImage, isDualLayout } from './ui.js';
import { doCandyExchange, doSellBall, useBuffNowOrDefer, refillBuffIfEmpty, ITEM_ICONS, BERRY_ICONS, BERRY_NAMES, sellPriceOf, sellSortRank, itemIconSrc, itemDetailOf, BASIC_ITEM_ORDER, ensureLegendPool } from './items.js';
import { formatLogTime } from './pokedex.js';
import { stopAutoFleeTimer, startAutoFleeTimer, autoCatch } from './battle.js';
import { setVolume, setBattleMusic, setMusicEnabled, setSfxEnabled, playBattle, endBattle } from './audio.js';
import { renderAchievements, refreshAchievements } from './achievements.js';
import { TEAM_MAX } from './team.js';
import { clearBattleTier } from './battle-view.js';
import { showDetailCard, hideDetailCard } from './item-detail.js';
import { APP_VERSION } from './build-info.js';
import { hasUpdate } from './telemetry.js';
import { hotMeta } from './hot-update.js';
import { SPONSORS } from './sponsors.js';
import { LUCK_WINDOW } from './scoring.js';

// ===== 欧气综合评定 =====
// 取"最近 500 场"里最好的一批（前 10%，至少 10 场）的平均分，映射到 9 档称号。
// 为什么用固定窗口而不是全部历史：场次一多，"前 10% 平均"会收敛到同一个固定值——
// 实测 1000 场与 3000 场只差 0.3 分，老玩家之间再也分不出差别（玩家反馈"人人最低档"的根因）。
// 为什么取"前 10%"而不是全场平均：闪光 1/1000、神兽只在事件出现，全场平均会被大量普通遭遇抹平。
// 玩家主动逃跑（手动 / 佛系 / 无球自动）属于策略选择，不参与评定。
// 抽卡欧气单独评（见 calcGachaTier）：两者是不同的运气维度，混池会互相冲淡。
// 档位＝旧表整体下调 1.1 分：拿真实玩家存档实测，旧表下他（34.24）落在「大非酋」，
// 而按同一份日志的整体分布看，他应当是中位水平，于是把整张表下移 1.1 分锚定在真实数据上
const LUCKY_TIERS = [
  { min: 38.2, name: '天运所归' },     // 前 ~1%
  { min: 37.0, name: '大欧皇' },       // 前 ~6%
  { min: 36.0, name: '小欧皇' },       // 前 ~16%
  { min: 35.2, name: '小有运气' },     // 前 ~40%
  { min: 34.2, name: '平凡训练家' },   // 中位附近
  { min: 33.4, name: '小非酋' },
  { min: 32.8, name: '大非酋' },
  { min: 31.9, name: '终极非酋' },
  { min: -Infinity, name: '终极无敌至尊非酋' },
];// 窗口内取前 10%（至少 10 场）求平均 → 档位
function tierOf(scores) {
  if (!scores.length) return null;
  const sorted = [...scores].sort((a, b) => b - a);
  const topN = Math.max(10, Math.ceil(sorted.length * 0.1));
  const pool = sorted.slice(0, topN);
  const avg = pool.reduce((a, b) => a + b, 0) / pool.length;
  return LUCKY_TIERS.find(t => avg >= t.min) || null;
}

function calcLuckyRating() {
  // 滚动窗口（scoring.js 的 recordLuck 维护，含孵蛋/钓鱼/遭遇，不含抽卡）
  const recent = Array.isArray(gameData.stats?.recentScores) ? gameData.stats.recentScores : [];
  if (recent.length >= 10) return tierOf(recent);
  // 老存档还没攒够窗口：从日志里按时间取最近 500 条兜底。
  // 不能直接拿全部日志——日志是"每种最多留 50 条"，常见物种会被截断、稀有物种不会，
  // 直接统计会被稀有物种整体撑高，这也正是"人人天运所归"的原因之一。
  const rows = [];
  for (const arr of Object.values(gameData.encounterLogs || {})) {
    if (!Array.isArray(arr)) continue;
    for (const l of arr) {
      if (!l || typeof l.score !== 'number' || l.score <= 0) continue;
      if (l.selfFlee === true) continue;
      rows.push({ t: l.time || 0, s: l.score });
    }
  }
  rows.sort((a, b) => a.t - b.t);
  return tierOf(rows.slice(-LUCK_WINDOW).map(r => r.s));
}

// 抽卡欧气：看最近 500 抽里出了多少张 SR（卡池权重 N60/R32/SR8，期望 40 张）
const GACHA_TIERS = [
  { min: 60, name: '天运所归' },
  { min: 52, name: '大欧皇' },
  { min: 46, name: '小欧皇' },
  { min: 42, name: '小有运气' },
  { min: 36, name: '平凡训练家' },
  { min: 31, name: '小非酋' },
  { min: 26, name: '大非酋' },
  { min: 21, name: '终极非酋' },
  { min: -Infinity, name: '终极无敌至尊非酋' },
];

function calcGachaTier() {
  const arr = Array.isArray(gameData.stats?.recentGacha) ? gameData.stats.recentGacha : [];
  if (!arr.length) return null;
  const sr = arr.reduce((a, b) => a + b, 0);
  return GACHA_TIERS.find(t => sr >= t.min) || null;
}

// ===== 数据统计视图 =====

// 今日统计：从遭遇日志按"今天 0 点后"筛选（孵蛋/交换单独计数，不算道路遭遇；逃跑只算挣脱，不含主动逃跑）
// 当天日期键（YYYY-MM-DD，本地时区）
function dayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// 今日统计：读取 state 维护的今日计数（跨天自动归零），不再从会被裁剪的遭遇日志反推
function calcTodayStats() {
  const dk = dayKey();
  // 今日计数由写入侧（state.js 的 addEncounterLog）维护，不依赖会被裁剪的日志；
  // 旧存档 / 跨天时 state 会按现存日志重建一次作为起点，之后照常累加。
  const ds = getDayStats() || emptyDayStats(dk);
  const t = { seen: ds.seen || 0, caught: ds.caught || 0, fled: ds.fled || 0, shinySeen: ds.shinySeen || 0, shinyCaught: ds.shinyCaught || 0, hatched: ds.hatched || 0, shinyHatched: ds.shinyHatched || 0, trades: ds.trades || 0, shinyTraded: ds.shinyTraded || 0, evolutions: 0, catchRate: '0.0' };
  t.evolutions = (gameData.stats && gameData.stats.lastEvoDate === dk) ? (gameData.stats.evolutionsToday || 0) : 0;
  t.catchRate = (t.caught + t.fled) > 0 ? (t.caught / (t.caught + t.fled) * 100).toFixed(1) : '0.0';
  return t;
}

// 统计页所有动态数值统一刷新（初始渲染与每秒定时器共用）。
// 统计页打开时游戏仍在后台运行：道路持续滚动累计行走距离、自动捕捉/逃跑推进遭遇、
// 道具持续拾取、GPS 导航推进地区，因此所有数值都需实时同步。
// 按 id 更新而非整页重建，避免滚动位置被重置。
// 挂机时长（仅统计页使用）：隐藏秒数，统一 HH:MM，如 00:04 或 02:35
const fmtPlayTime = s => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${pad(h)}:${pad(m)}`;
};
// 统计弹框里的数值用完整数字（fmtFull = state.js 的 formatExact，千分位；M/B 量级才缩写）

// 今日神兽：一个地区一行，行内图标的数量与当天该地区池子里的神兽数一致。
// 没遭遇过的槽位显示 unknown 占位（不剧透、不用剪影）；遭遇过但没抓到显示同款灰色图标；
// 野外遭遇并捕获后才显示彩色图标（数据分别由 items.js 的 recordLegendMet / recordLegendFound 写入）
let _legendListSig = '';
function renderLegendToday() {
  const box = $('dataLegendList');
  if (!box) return;
  const today = dayKey();
  const pool = ensureLegendPool();
  const byRegion = pool && pool.date === today ? (pool.byRegion || {}) : {};
  const rec = gameData.legendFound && gameData.legendFound.date === today ? (gameData.legendFound.byRegion || {}) : {};
  const met = gameData.legendMet && gameData.legendMet.date === today ? (gameData.legendMet.byRegion || {}) : {};
  const sig = today + '|' + REGION_CYCLE.map((n) => `${(byRegion[n] || []).length}:${(met[n] || []).join(',')}:${(rec[n] || []).join(',')}`).join('|');
  if (sig === _legendListSig) return;
  _legendListSig = sig;
  box.innerHTML = REGION_CYCLE.map((name) => {
    const ids = byRegion[name] || [];
    const found = new Set((rec[name] || []).map(String));
    const metSet = new Set((met[name] || []).map(String));
    // 按池子顺序排布：遇到哪只就点亮哪个槽位（灰色），抓到哪个对应槽位就变彩色，其余保持 unknown
    const imgs = ids.map((id) => (found.has(String(id))
      ? `<img class="stat-legend-icon" data-legend-icon="${id}" alt="">`
      : metSet.has(String(id))
        ? `<img class="stat-legend-icon is-met" data-legend-icon="${id}" alt="">`
        : '<img class="stat-legend-icon is-unknown" data-legend-unknown alt="">')).join('')
      || '<span class="stat-legend-none">—</span>';
    return `<div class="stat-legend-row"><span class="stat-legend-region">${name}</span><div class="stat-legend-icons">${imgs}</div></div>`;
  }).join('');
  box.querySelectorAll('[data-legend-icon]').forEach((img) => {
    const p = getPokemonByIndex(String(img.dataset.legendIcon));
    if (p) tryLoadPokemonIcon(img, p);
  });
  box.querySelectorAll('[data-legend-unknown]').forEach((img) => tryLoadImage(img, 'pokemon-data/icon/unknown.png'));
}

function refreshDataStats() {
  const stats = gameData.stats;
  const pokedex = gameData.pokedex;

  // 累计数据
  let totalSeen = 0;
  let totalCaught = 0;
  for (const entry of Object.values(pokedex)) {
    totalSeen += entry.seen || 0;
    totalCaught += entry.caught || 0;
  }
  const totalUnique = Object.values(pokedex).filter(e => e.caught > 0).length;
  const totalSpecies = allPokemon.length;
  const pct = totalSpecies > 0 ? (totalUnique / totalSpecies * 100).toFixed(1) : '0.0';
  const catchRate = (totalCaught + stats.totalCatches) > 0
    ? ((stats.totalCatches / (stats.totalCatches + stats.totalFlees)) * 100).toFixed(1)
    : '0.0';

  // 冒险进度：当前地区由 GPS 位置决定；行走距离按真实移动像素累计换算
  const region = getCurrentRegion();
  const walkDist = stats.walkDistance || 0;
  const walkMeters = Math.round(walkDist / PX_PER_METER);
  const walkText = walkMeters >= 1000 ? (walkMeters / 1000).toFixed(2) + ' 公里' : walkMeters + ' 米';

  // 道具获得统计（后台拾取持续增加）
  const earned = stats.totalItemsEarned || {};

  // 今日统计（日志时间跨天自动归零）
  const t = calcTodayStats();
  const rating = calcLuckyRating();

  // 累计的孵化闪光/交换闪光：从全部日志统计（日志不裁剪），口径与今日一致，
  // 兼容旧存档（新字段 totalShinyTraded 出现前交换的闪光也能正确累计）
  let totalShinyHatched = 0;
  let totalShinyTraded = 0;
  for (const arr of Object.values(gameData.encounterLogs || {})) {
    for (const l of arr) {
      if (!l) continue;
      if ((l.source === 'egg' || !l.source) && l.shiny) totalShinyHatched++;
      else if (l.source === 'trade' && l.shiny) totalShinyTraded++;
    }
  }

  $('dataPlayTotal').textContent = fmtPlayTime(stats.totalPlaySeconds);
  $('dataPlayToday').textContent = fmtPlayTime(stats.playSecondsToday || 0);
  $('dataTodaySeen').textContent = fmtFull(t.seen);
  $('dataTodayCaught').textContent = fmtFull(t.caught);
  $('dataTodayFled').textContent = fmtFull(t.fled);
  $('dataTodayRate').textContent = t.catchRate + '%';
  $('dataTodayShinySeen').textContent = fmtFull(t.shinySeen);
  $('dataTodayShinyCaught').textContent = fmtFull(t.shinyCaught);
  $('dataTodayHatched').textContent = fmtFull(t.hatched);
  $('dataTodayShinyHatched').textContent = fmtFull(t.shinyHatched);
  $('dataTodayShinyTraded').textContent = fmtFull(t.shinyTraded);
  $('dataTodayEvolved').textContent = fmtFull(t.evolutions);
  $('dataTotalEvolved').textContent = fmtFull(stats.totalEvolutions || 0);
  $('dataTradesToday').textContent = fmtFull(stats.tradesToday || 0);
  $('dataRating').textContent = rating ? rating.name : '暂无评定，先去冒险吧';
  const gachaTier = calcGachaTier();
  $('dataGachaRating').textContent = gachaTier ? gachaTier.name : '还没抽过卡';
  $('dataTotalSeen').textContent = fmtFull(totalSeen);
  $('dataTotalCaught').textContent = fmtFull(stats.totalCatches);
  $('dataTotalFled').textContent = fmtFull(stats.totalFlees);
  $('dataTotalRate').textContent = catchRate + '%';
  $('dataTotalShinySeen').textContent = fmtFull(stats.totalShinySeen);
  $('dataTotalShinyCaught').textContent = fmtFull(stats.totalShinyCaught);
  $('dataTotalHatched').textContent = fmtFull(stats.totalEggsHatched);
  $('dataTotalShinyHatched').textContent = fmtFull(totalShinyHatched);
  $('dataTotalShinyTraded').textContent = fmtFull(totalShinyTraded);
  $('dataTradesTotal').textContent = fmtFull(stats.totalTrades || 0);
  const pity = Math.min(gameData.legendPity || 0, LEGEND_PITY);
  // 弹框头部/正文可能在切页时被收走，取不到就跳过，别让每秒刷新抛错
  const pityEl = $('dataLegendPity');
  if (pityEl) pityEl.textContent = `${pity}/${LEGEND_PITY}`;
  $('dataRegion').textContent = region.name;
  $('dataWalkDist').textContent = walkText;
  $('dataDexPct').textContent = `${totalUnique}/${totalSpecies} (${pct}%)`;
  const avgBalls = totalSeen > 0 ? (stats.totalBallsUsed / totalSeen).toFixed(2) : '0';
  $('dataBallsUsed').textContent = fmtFull(stats.totalBallsUsed);
  $('dataBallsAvg').textContent = avgBalls;
  $('dataBlockMade').textContent = fmtFull(stats.totalBlockMade || 0);
  $('dataPlantings').textContent = fmtFull(stats.totalPlantings || 0);
  $('dataHarvests').textContent = fmtFull(stats.totalHarvests || 0);
  $('dataBerriesHarvested').textContent = fmtFull(stats.totalBerriesHarvested || 0);
  $('dataBoardTrades').textContent = fmtFull(stats.totalBoardTrades || 0);
  $('dataBountyClaims').textContent = fmtFull(stats.totalBountyClaims || 0);
  $('dataBountyToday').textContent = fmtFull(stats.bountyClaimsToday || 0);
  $('dataNpcWins').textContent = fmtFull(stats.totalNpcWins || 0);
  $('dataNpcNoviceWins').textContent = fmtFull(stats.totalNpcNoviceWins || 0);
  $('dataNpcEliteWins').textContent = fmtFull(stats.totalNpcEliteWins || 0);
  $('dataNpcLeaderWins').textContent = fmtFull(stats.totalNpcLeaderWins || 0);
  $('dataNpcChampionWins').textContent = fmtFull(stats.totalNpcChampionWins || 0);
  $('dataNpcCandy').textContent = fmtFull(stats.totalNpcCandy || 0);

  // 游戏厅战绩（基于 50 条滑动窗口记录统计）
  const wlStat = (records, isMj) => {
    let w = 0, l = 0, p = 0, net = 0;
    for (const r of records) {
      net += r.net;
      if (isMj) { if (r.net > 0) w++; else if (r.net < 0) l++; else p++; }
      else { if (r.action === 'win' || r.action === 'blackjack') w++; else if (r.action === 'lose') l++; else p++; }
    }
    return { w, l, p, net };
  };
  const cs = wlStat(gameData.casinoRecords || [], false);
  const mj = wlStat(gameData.mahjongRecords || [], true);
  const pg = wlStat(gameData.penguinRecords || [], true);
  const vf = wlStat(gameData.voltorbRecords || [], true);
  const tent = wlStat(gameData.battleTent?.records || [], true);
  $('dataCasinoWL').textContent = `${cs.w}/${cs.l}/${cs.p}`;
  $('dataCasinoNet').textContent = `${cs.net > 0 ? '+' : ''}${fmtFull(cs.net)}`;
  $('dataMjWL').textContent = `${mj.w}/${mj.l}/${mj.p}`;
  $('dataMjNet').textContent = `${mj.net > 0 ? '+' : ''}${fmtFull(mj.net)}`;
  $('dataPgWL').textContent = `${pg.w}/${pg.l}/${pg.p}`;
  $('dataPgNet').textContent = `${pg.net > 0 ? '+' : ''}${fmtFull(pg.net)}`;
  $('dataVfWL').textContent = `${vf.w}/${vf.l}/${vf.p}`;
  $('dataVfNet').textContent = `${vf.net > 0 ? '+' : ''}${fmtFull(vf.net)}`;
  $('dataTentWL').textContent = `${tent.w}/${tent.l}/${tent.p}`;
  $('dataTentNet').textContent = `${tent.net > 0 ? '+' : ''}${fmtFull(tent.net)}`;
  // 分类卡片上的概览数值（点开卡片在弹框里看完整明细）
  const earnedTotal = Object.values(earned).reduce((n, v) => n + (Number(v) || 0), 0);
  $('dataPvLegend').textContent = `保底 ${pity}/${LEGEND_PITY}`;
  // 冒险进度：与状态栏同口径，在路上显示「22#道路（帕底亚）」，否则显示地区
  const gps = gameData.gps;
  const onRoad = !!(gps && gps.path && gps.path.length >= 2 && gps.seg < gps.path.length - 1 && gps.totalPx > 0);
  const road = onRoad ? getCurrentRoadInfo() : null;
  $('dataPvRegion').textContent = road ? `${road.num}#道路（${road.name}）` : region.name;
  $('dataPvBalls').textContent = `${fmtFull(stats.totalBallsUsed)} 球`;
  $('dataPvFarm').textContent = `收获 ${fmtFull(stats.totalHarvests || 0)} 次`;
  $('dataPvBounty').textContent = `今日 ${fmtFull(stats.bountyClaimsToday || 0)}`;
  $('dataPvNpc').textContent = `胜 ${fmtFull(stats.totalNpcWins || 0)}`;
  const casinoNet = cs.net + mj.net + pg.net + vf.net + tent.net;
  $('dataPvCasino').textContent = `净 ${casinoNet > 0 ? '+' : ''}${fmtFull(casinoNet)}`;
  $('dataPvEarned').textContent = `共 ${fmtFull(earnedTotal)} 件`;
  renderLegendToday();
  renderRosterMix();
  const earnedEl = $('dataEarned');
  if (earnedEl) {
    // 只列基础道具：进化道具/专属道具/薄荷加起来上百种，一行一个铺不开
    earnedEl.innerHTML = ['candy', ...BASIC_ITEM_ORDER].map((k) =>
      `<tr><td>${ITEM_NAMES[k] || k}</td><td>${fmtFull(earned[k] || 0)}</td></tr>`
    ).join('');
  }
}

// 仓库情况：当前仓库的画像，口径与配队页的来源筛选一致（闪光/神兽/变体是叠加项）。
// 挂机时仍在捕获，跟着每秒刷新一起走；单次遍历统计，别对全仓库做 9 遍 filter
function renderRosterMix() {
  const box = $('dataRosterMix');
  if (!box) return;
  const rows = (gameData.roster || []).filter((p) => p && p.inRoster && isPokemon(p));
  let wild = 0, fishing = 0, egg = 0, trade = 0, shiny = 0, legend = 0, rgb = 0, polluted = 0, rainbow = 0;
  for (const p of rows) {
    const s = p.source || 'normal';
    if (s === 'fishing') fishing++;
    else if (s === 'egg') egg++;
    else if (s === 'trade') trade++;
    else wild++; // normal / mass / twist / honey 都算野生
    if (p.shiny) shiny++;
    if (getPokemonByIndex(String(p.species))?.legend) legend++;
    if (p.variant === 'rgb') rgb++;
    else if (p.variant === 'polluted') polluted++;
    else if (p.variant === 'rainbow') rainbow++;
  }
  const list = [
    ['野生', wild], ['钓鱼', fishing], ['孵蛋', egg], ['交换', trade],
    ['闪光', shiny], ['神兽', legend], ['RGB', rgb], ['污染', polluted], ['炫彩', rainbow],
  ];
  box.innerHTML = list.map(([k, v]) =>
    `<tr><td>${k}</td><td>${fmtFull(v)}</td></tr>`
  ).join('');
  const pv = $('dataPvRoster');
  if (pv) pv.textContent = `闪光 ${fmtFull(shiny)} · 神兽 ${fmtFull(legend)}`;
}

// 宿敌：野外遇见最多、一次没抓到的那只（按图鉴条目，孵蛋/交换不算遭遇）
function renderNemesis() {
  const box = $('dataNemesis');
  if (!box) return;
  const WILD = ['normal', 'mass', 'twist', 'honey', 'fishing'];
  let best = null;
  for (const [idx, arr] of Object.entries(gameData.encounterLogs || {})) {
    const wild = (arr || []).filter((l) => l && WILD.includes(l.source || 'normal'));
    if (!wild.length || wild.some((l) => l.result === 'caught')) continue;
    if (!best || wild.length > best.n) best = { idx, n: wild.length };
  }
  let text = '暂无';
  if (best) {
    const poke = getPokemonByIndex(String(best.idx));
    text = `${poke ? (poke.form || poke.name) : best.idx} · 遇见 ${fmtFull(best.n)} 次未捕获`;
  }
  // 和别的卡片一样，只留一行 subtitle 放值
  box.innerHTML = `<div class="stat-card-preview">${text}</div>`;
}

export function showDataView() {
  pushNav('dataView');

  const content = $('dataContent');
  // 上一次进入残留的弹框（挂在 body 上）先清掉，避免 id 重复
  document.querySelectorAll('#statModalMask').forEach((m) => m.remove());
  // 数值 span 由 refreshDataStats 按 id 填充，避免整页重建导致滚动位置丢失
  content.innerHTML = `
    <div class="stat-inner">
      <div class="stat-section stat-head"><span>欧非评定</span><button id="dataShareBtn" type="button" class="roster-tool stat-share" title="生成训练家名片" aria-label="生成训练家名片"><svg viewBox="0 0 1024 1024" width="18" height="18"><use xlink:href="#icon-share"></use></svg></button></div>
      <div class="stat-row"><span>称号</span><span id="dataRating"></span></div>
      <div class="stat-row"><span>抽卡欧气</span><span id="dataGachaRating"></span></div>

      <div class="stat-section stat-gap">数据总览</div>
      <table class="stat-table">
        <thead>
          <tr><th>项目</th><th>今日</th><th>累计</th></tr>
        </thead>
        <tbody>
          <tr><td>挂机时长</td><td id="dataPlayToday"></td><td id="dataPlayTotal"></td></tr>
          <tr><td>遭遇</td><td id="dataTodaySeen"></td><td id="dataTotalSeen"></td></tr>
          <tr><td>捕获</td><td id="dataTodayCaught"></td><td id="dataTotalCaught"></td></tr>
          <tr><td>逃跑</td><td id="dataTodayFled"></td><td id="dataTotalFled"></td></tr>
          <tr><td>捕获率</td><td id="dataTodayRate"></td><td id="dataTotalRate"></td></tr>
          <tr><td>闪光遇见</td><td id="dataTodayShinySeen"></td><td id="dataTotalShinySeen"></td></tr>
          <tr><td>闪光捕获</td><td id="dataTodayShinyCaught"></td><td id="dataTotalShinyCaught"></td></tr>
          <tr><td>孵化次数</td><td id="dataTodayHatched"></td><td id="dataTotalHatched"></td></tr>
          <tr><td>孵化闪光</td><td id="dataTodayShinyHatched"></td><td id="dataTotalShinyHatched"></td></tr>
          <tr><td>交换次数</td><td id="dataTradesToday"></td><td id="dataTradesTotal"></td></tr>
          <tr><td>交换闪光</td><td id="dataTodayShinyTraded"></td><td id="dataTotalShinyTraded"></td></tr>
          <tr><td>进化次数</td><td id="dataTodayEvolved"></td><td id="dataTotalEvolved"></td></tr>
        </tbody>
      </table>

      <div class="stat-grid">
        <div class="stat-card" data-stat-card>
          <div class="stat-card-title">今日神兽</div>
          <div class="stat-card-preview" id="dataPvLegend"></div>
          <div class="stat-detail">
            <div class="stat-legend-meta">保底 <b id="dataLegendPity"></b> · 野外捕获后点亮对应图标</div>
            <div id="dataLegendList" class="stat-legend-list"></div>
          </div>
        </div>

        <div class="stat-card" data-stat-card>
          <div class="stat-card-title">冒险进度</div>
          <div class="stat-card-preview" id="dataPvRegion"></div>
          <div class="stat-detail">
            <table class="stat-table">
              <tbody>
                <tr><td>当前地区</td><td id="dataRegion"></td></tr>
                <tr><td>行走距离</td><td id="dataWalkDist"></td></tr>
                <tr><td>图鉴收集</td><td id="dataDexPct"></td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="stat-card" data-stat-card>
          <div class="stat-card-title">仓库情况</div>
          <div class="stat-card-preview" id="dataPvRoster"></div>
          <div class="stat-detail">
            <table class="stat-table"><tbody id="dataRosterMix"></tbody></table>
          </div>
        </div>

        <div class="stat-card" data-stat-card>
          <div class="stat-card-title">消耗统计</div>
          <div class="stat-card-preview" id="dataPvBalls"></div>
          <div class="stat-detail">
            <table class="stat-table">
              <tbody>
                <tr><td>精灵球使用</td><td id="dataBallsUsed"></td></tr>
                <tr><td>平均球/遇敌</td><td id="dataBallsAvg"></td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="stat-card" data-stat-card>
          <div class="stat-card-title">农场与合成</div>
          <div class="stat-card-preview" id="dataPvFarm"></div>
          <div class="stat-detail">
            <table class="stat-table">
              <tbody>
                <tr><td>合成树果方块</td><td id="dataBlockMade"></td></tr>
                <tr><td>种植次数</td><td id="dataPlantings"></td></tr>
                <tr><td>收获次数</td><td id="dataHarvests"></td></tr>
                <tr><td>收获树果</td><td id="dataBerriesHarvested"></td></tr>
                <tr><td>完成需求</td><td id="dataBoardTrades"></td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="stat-card" data-stat-card>
          <div class="stat-card-title">地区悬赏</div>
          <div class="stat-card-preview" id="dataPvBounty"></div>
          <div class="stat-detail">
            <table class="stat-table">
              <tbody>
                <tr><td>累计完成悬赏</td><td id="dataBountyClaims"></td></tr>
                <tr><td>今日完成悬赏</td><td id="dataBountyToday"></td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="stat-card" data-stat-card>
          <div class="stat-card-title">NPC 对战</div>
          <div class="stat-card-preview" id="dataPvNpc"></div>
          <div class="stat-detail">
            <table class="stat-table">
              <tbody>
                <tr><td>累计战胜训练家</td><td id="dataNpcWins"></td></tr>
                <tr><td>战胜普通训练家</td><td id="dataNpcNoviceWins"></td></tr>
                <tr><td>战胜精英</td><td id="dataNpcEliteWins"></td></tr>
                <tr><td>战胜馆主</td><td id="dataNpcLeaderWins"></td></tr>
                <tr><td>战胜冠军</td><td id="dataNpcChampionWins"></td></tr>
                <tr><td>对战糖果</td><td id="dataNpcCandy"></td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="stat-card" data-stat-card>
          <div class="stat-card-title">游戏厅战绩</div>
          <div class="stat-card-preview" id="dataPvCasino"></div>
          <div class="stat-detail">
            <table class="stat-table stat-table-sm">
              <thead>
                <tr><th>游戏</th><th>胜/负/平</th><th>净盈亏</th></tr>
              </thead>
              <tbody>
                <tr><td>21点</td><td id="dataCasinoWL"></td><td id="dataCasinoNet"></td></tr>
                <tr><td>麻将</td><td id="dataMjWL"></td><td id="dataMjNet"></td></tr>
                <tr><td>跳企鹅</td><td id="dataPgWL"></td><td id="dataPgNet"></td></tr>
                <tr><td>电球翻牌</td><td id="dataVfWL"></td><td id="dataVfNet"></td></tr>
                <tr><td>对战帐篷</td><td id="dataTentWL"></td><td id="dataTentNet"></td></tr>
                <tr><td>卡册收集</td><td colspan="2" id="dataCardPct"></td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="stat-card" data-stat-card>
          <div class="stat-card-title">道具累计获得</div>
          <div class="stat-card-preview" id="dataPvEarned"></div>
          <div class="stat-detail">
            <table class="stat-table"><tbody id="dataEarned"></tbody></table>
          </div>
        </div>

        <!-- 宿敌：纯展示卡，没有可点开的明细 -->
        <div class="stat-card stat-card-static">
          <div class="stat-card-title">宿敌</div>
          <div id="dataNemesis"></div>
        </div>
      </div>

      <div id="statModalMask" class="stat-modal-mask">
        <div class="stat-modal">
          <div class="stat-modal-head">
            <span id="statModalTitle"></span>
            <button type="button" id="statModalClose" class="stat-modal-close" aria-label="关闭">✕</button>
          </div>
          <div id="statModalBody" class="stat-modal-body"></div>
        </div>
      </div>
    </div>
  `;
  // 分类卡片：把隐藏的明细块挪进弹框里展示（不复制 DOM，id 唯一，每秒刷新照常生效）
  const mask = $('statModalMask');
  // 挂到掌机 console 内（同高级筛选 / 捕捉条件）：absolute 遮罩只覆盖整台掌机，
  // 也避开 .screen 的 isolation 层叠上下文，不会被下屏的背包页签压住
  const host = document.querySelector('.console') || document.body;
  host.appendChild(mask);
  const modalBody = $('statModalBody');
  let openCard = null;
  const closeStatModal = () => {
    const detail = modalBody.firstElementChild;
    if (openCard && detail) openCard.appendChild(detail);
    openCard = null;
    mask.classList.remove('open');
  };
  content.querySelectorAll('.stat-card[data-stat-card]').forEach((card) => {
    card.addEventListener('click', () => {
      const detail = card.querySelector('.stat-detail');
      if (!detail) return;
      if (openCard) closeStatModal();
      const titleEl = mask.querySelector('#statModalTitle');
      if (titleEl) titleEl.textContent = card.querySelector('.stat-card-title')?.textContent || '';
      modalBody.appendChild(detail);
      openCard = card;
      mask.classList.add('open');
    });
  });
  mask.addEventListener('click', (e) => { if (e.target === mask) closeStatModal(); });
  $('statModalClose').addEventListener('click', closeStatModal);
  // 初始填充 + 每秒实时刷新全部动态值；离开统计页后定时器自动停止
  _legendListSig = ''; // 页面重建后图标 DOM 也重建，签名失效
  refreshDataStats();
  renderNemesis(); // 要扫全部相遇日志，只在进页面时算一次，不跟每秒刷新
  $('dataShareBtn')?.addEventListener('click', () => {
    import('./player-card.js').then(m => m.openPlayerCard()).catch(e => console.error('[训练家名片]', e));
  });
  // 卡册收集进度：卡池数据异步加载（有缓存），加载完成后填入
  import('./album.js').then(m => m.getCardCollectionStats()).then(s => {
    const el = $('dataCardPct');
    if (el) el.textContent = s.total > 0 ? `${s.owned}/${s.total} (${(s.owned / s.total * 100).toFixed(1)}%)` : '—';
  });
  if (showDataView._timer) clearInterval(showDataView._timer);
  showDataView._timer = setInterval(() => {
    if ($('dataView')?.style.display === 'none') {
      clearInterval(showDataView._timer);
      showDataView._timer = null;
      return;
    }
    refreshDataStats();
  }, 1000);

  showView('dataView');
}

// ===== 成就独立页面 =====
export function showAchievementView() {
  pushNav('achievementView');
  const content = $('achievementContent');
  if (!content) return;
  content.innerHTML = '<div id="achievementList"></div>';
  renderAchievements();
  const av = $('achievementView');
  av.onwheel = (e) => {
    e.preventDefault();
    av.scrollTop += e.deltaY * 0.4;
  };
  // 轻量刷新进度（挂机数据持续变化）；离开成就页后定时器自动停止
  if (showAchievementView._timer) clearInterval(showAchievementView._timer);
  showAchievementView._timer = setInterval(() => {
    if ($('achievementView')?.style.display === 'none') {
      clearInterval(showAchievementView._timer);
      showAchievementView._timer = null;
      return;
    }
    refreshAchievements();
  }, 1000);
  showView('achievementView');
}

// ===== 系统日志独立页面 =====
export function renderSystemLogs() {
  const logs = gameData.systemLogs || [];
  // 按时间倒序，不靠压栈顺序：后台补发会把"当时"的时间戳回填进来（可能比新日志早十几分钟），
  // 只 reverse() 的话这条会夹在更新的记录中间，看着像日志串了。
  // 同一时间戳（补发时一场遭遇的遇到/投球/逃走/续杯都回填成同一时刻）再按插入顺序倒序，
  // 否则稳定排序会保留旧的插入顺序，看起来像整组日志是正序的。
  const sorted = logs
    .map((log, i) => ({ log, i }))
    .sort((a, b) => (b.log.time || 0) - (a.log.time || 0) || b.i - a.i)
    .map((x) => x.log);
  // 日志只存宝可梦编号，名字从图鉴数据查表；有形态显示全称（如 地鼠-阿罗拉），无形态显示本体名
  const logName = log => {
    const n = log.details?.pokemon;
    if (n == null) return log.details?.name || '';
    const p = getPokemonByIndex(n);
    return p ? (p.form || p.name) : '#' + n;
  };

  const content = $('systemLogContent');
  if (!content) return;
  content.innerHTML = `
    <div class="rec-header">最近 ${Math.min(sorted.length, 50)} 条活动记录</div>
    ${sorted.length === 0 ? '<div class="rec-empty">暂无活动记录</div>' : ''}
    ${sorted.map(log => {
    const time = formatLogTime(log.time);
    let desc = '';
    switch (log.type) {
      case 'item_gain':
        desc = `${log.details.from ? `【${log.details.from}】` : ''}获得 ${ITEM_NAMES[log.details.item] || log.details.item} ×${log.details.qty}`;
        break;
      case 'achievement_claim':
        desc = `【成就】领取 ${log.details.tiers} 级奖励，获得 糖果 ×${log.details.candy}`;
        break;
      case 'tm_unlock':
        desc = `【招式】解锁 ${log.details.move}（消耗 ${log.details.cost} 糖果${log.details.learned ? `，${log.details.learned} 只学会` : ''}）`;
        break;
      case 'item_use':
        desc = `${log.details.auto ? '[自动] ' : ''}使用了 ${ITEM_NAMES[log.details.item] || log.details.item}${log.details.qty > 1 ? ` ×${log.details.qty}` : ''}`;
        break;
      case 'fishing':
        desc = `钓鱼获得 ${ITEM_NAMES[log.details.item] || log.details.item} ×${log.details.qty}`;
        break;
      case 'shop_purchase':
        desc = `商店兑换 ${ITEM_NAMES[log.details.item] || log.details.item} ×${log.details.qty}（消耗 ${log.details.cost} 糖果）`;
        break;
      case 'shop_sell':
        desc = `商店出售 ${ITEM_NAMES[log.details.item] || log.details.item} ×${log.details.qty}（获得 ${log.details.gain} 糖果）`;
        break;
      case 'encounter':
        desc = log.details.source === 'fishing'
          ? `钓鱼上钩了 ${log.details.shiny ? '闪光' : ''}${logName(log)}`
          : `遇到 ${log.details.shiny ? '闪光' : ''}${logName(log)}`;
        break;
      case 'pokemon_caught':
        desc = `${log.details.auto ? '[自动] ' : ''}收服了 ${log.details.shiny ? '闪光' : ''}${logName(log)}`;
        break;
      case 'player_fled':
        desc = log.details.auto ? '[自动] 你逃走了' : '你逃走了';
        break;
      case 'pokemon_escaped':
        desc = `${log.details.auto ? '[自动] ' : ''}${logName(log)} 逃走了`;
        break;
      case 'egg_hatch':
        desc = `孵化出 ${log.details.shiny ? '闪光' : ''}${logName(log)}`;
        break;
      case 'region_change':
        desc = `进入 ${log.details.region} 地区`;
        break;
      case 'bounty_claim':
        desc = log.details.item
          ? `完成地区悬赏，获得 ${ITEM_NAMES[log.details.item] || log.details.item} ×${log.details.qty || 1}`
          : `完成地区悬赏，获得 糖果 ×${log.details.candy}`;
        break;
      case 'save_failed':
        desc = '存档写入失败，该进度可能没能保存';
        break;
      case 'crown_use': {
        const cn = { hp: 'HP', atk: '攻击', def: '防御', spa: '特攻', spd: '特防', spe: '速度' };
        desc = `对 ${logName(log)} 使用王冠，练满了 ${(log.details.stats || []).map(k => cn[k] || k).join('、')}`;
        break;
      }
      case 'rainbow_purify':
        desc = `对 ${logName(log)} 使用虹色之羽，污染净化成了炫彩`;
        break;
      case 'berry_helper':
        desc = `招募了帮手${log.details.stages ? `（工作 ${log.details.stages} 阶段）` : ''}`;
        break;
      case 'berry_helper_end':
        desc = '树果帮手服务结束';
        break;
      case 'berry_plant':
        desc = `种植了 ${BERRY_NAMES[BERRY_ICONS[log.details.berry]] || BERRY_ICONS[log.details.berry]}`;
        break;
      case 'berry_harvest':
        desc = `收获 ${BERRY_NAMES[BERRY_ICONS[log.details.berry]] || BERRY_ICONS[log.details.berry]} ×${log.details.qty}`;
        break;
      case 'berry_trade':
        desc = `出售 ${BERRY_NAMES[BERRY_ICONS[log.details.berry]] || BERRY_ICONS[log.details.berry]} ×${log.details.qty}，获得 糖果 ×${log.details.candy}`;
        break;
      case '战斗':
        desc = typeof log.details === 'string' ? log.details : '未知战斗记录';
        break;
      case 'trade':
        desc = `与「${log.details.npcName}」交换：送出 ${logName({ details: { pokemon: log.details.take } })}，换得 ${log.details.shiny ? '闪光' : ''}${logName({ details: { pokemon: log.details.give } })}`;
        break;
      case 'mixer': {
        const berryNames = (log.details.recipe || []).map(i => BERRY_NAMES[BERRY_ICONS[i]] || BERRY_ICONS[i]).join('、');
        switch (log.details.action) {
          case 'make': desc = `制作树果方块（${berryNames}）`; break;
          case 'qte': desc = `混合小游戏完成，品质 ${(BLOCK_QUALITY[log.details.quality] || {}).label || log.details.quality}`; break;
          case 'claim': desc = `领取树果方块（${berryNames}）`; break;
          case 'eaten': desc = '树果方块被宝可梦吃掉了'; break;
          case 'expired': desc = '树果方块的效果结束了'; break;
          case 'cancel': desc = '取消了树果方块'; break;
          default: desc = '树果方块操作'; break;
        }
        break;
      }
      case 'mass_outbreak_start':
        desc = `${logName(log)} 大量出没`;
        break;
      case 'mass_outbreak_end':
        desc = '大量出没结束';
        break;
      case 'twist_start':
        desc = '时空扭曲出现';
        break;
      case 'twist_end':
        desc = log.details.forced ? '时空扭曲提前结束' : '时空扭曲结束';
        break;
      case 'train_start':
        desc = `开始训练 ${logName(log)}`;
        break;
      case 'train_end':
        desc = `结束训练 ${logName(log)}`;
        break;
      case 'train_levelup':
        desc = `${logName(log)} 训练升级至 Lv${log.details.level}`;
        break;
      case 'train_lazy':
        desc = `${logName(log)} 开始偷懒了`;
        break;
      case 'train_wake':
        desc = `叫醒了偷懒的 ${logName(log)}`;
        break;
      case 'train_feed':
        desc = `${logName(log)} 吃掉一颗 ${BERRY_NAMES[BERRY_ICONS[log.details.berry]] || BERRY_ICONS[log.details.berry]} 补充饱食度`;
        break;
      case 'exp_candy_use':
        desc = `${logName(log)} 使用 ${log.details.qty} 颗经验糖果升至 Lv${log.details.level}`;
        break;
      case 'evolve': {
        const fromP = getPokemonByIndex(String(log.details.from));
        const toP = getPokemonByIndex(String(log.details.to));
        const me = (gameData.roster || []).find((r) => r.id === log.details.id);
        const who = me && me.nickname ? `「${me.nickname}」` : '';
        desc = `${who}由 ${fromP ? (fromP.form || fromP.name) : log.details.from} 进化成了 ${toP ? (toP.form || toP.name) : log.details.to}`;
        break;
      }
      case 'gacha':
        desc = `抽到 ${log.details.tier || ''} ${log.details.cnName || log.details.card || ''}${log.details.isNew ? '（新）' : '（重复）'}`;
        break;
      case 'follower_draw':
        desc = `抽到 ${log.details.name || '未知'}${log.details.star ? `（★${log.details.star}）` : ''}`;
        break;
      case 'nursery_breed_start': {
        const na = getPokemonByIndex(String(log.details.a));
        const nb = getPokemonByIndex(String(log.details.b));
        desc = `开始繁殖 ${na ? (na.form || na.name) : '#' + log.details.a} × ${nb ? (nb.form || nb.name) : '#' + log.details.b}`;
        break;
      }
      case 'nursery_egg':
        desc = `产下 ${log.details.shiny ? '闪光' : ''}${logName(log)} 的蛋`;
        break;
      case 'dispatch_start':
        desc = `${logName(log)} 出发派遣 ${log.details.duration / 60} 小时`;
        break;
      case 'dispatch_done':
        desc = `${logName(log)} 完成派遣，带回 ${(log.details.rewards || []).map(r => `${ITEM_NAMES[r.key] || r.key} ×${r.qty}`).join('、')}`;
        break;
      case 'pokemon_release':
        desc = `放生了 ${log.details.shiny ? '闪光' : ''}${logName(log)}`;
        break;
      case 'buff_expired':
        desc = `${ITEM_NAMES[log.details.item] || log.details.item} 的效果结束了`;
        break;
      case 'catchup': {
        const d = log.details || {};
        const bits = [`补算 ${d.n || 0} 场`];
        if (d.mass > 0) bits.push(`其中大量出没 ${d.mass}`);
        if (d.buffMin > 0) bits.push(`增益 ${d.buffMin} 分钟`);
        bits.push(`闪光 ${d.shiny || 0}`);
        if (d.renew) bits.push(`续杯 ${d.renew}`);
        desc = `【挂机补发】${bits.join('，')}`;
        break;
      }
      case 'bike_ride':
        desc = '开始骑自行车';
        break;
      case 'bike_stop':
        desc = '结束骑自行车';
        break;
      case 'auto_refill':
        desc = `[自动] 补了 ${ITEM_NAMES[log.details.ball || log.details.item] || '道具'} ×1（消耗 ${log.details.cost} 糖果）`;
        break;
      case 'casino': {
        const p = log.details.profit;
        const t = { blackjack: '黑杰克', win: '你赢了', lose: '输了', push: '平局', cash: '提现' }[log.details.action] || '一局';
        desc = `游戏厅：${t} ${p > 0 ? '+' + p : p} 糖果`;
        break;
      }
      case 'mahjong': {
        const p = log.details.profit;
        const t = log.details.winner === 0 ? `你胡了${log.details.yaku && log.details.yaku.length ? '（' + log.details.yaku.join('/') + '）' : ''}`
          : log.details.winner === 'draw' ? '流局'
            : ['对家', '左家', '右家'][log.details.winner - 1] + ' 胡牌';
        desc = `麻将：${t} ${p > 0 ? '+' + p : p} 糖果`;
        break;
      }
      case 'voltorb': {
        const p = log.details.profit;
        const t = { cash: '收手', bust: '爆雷', cap: '封顶', clear: '全清' }[log.details.action] || '一局';
        desc = `电球翻牌：${t} ${p > 0 ? '+' + p : p} 游戏币`;
        break;
      }
      case 'slot-machine': {
        const rs = (log.details.rewards || []).map(r => `${r.name} ×${r.qty}`).join('、');
        desc = `老虎机：${rs ? `获得 ${rs}` : '未中奖'}`;
        break;
      }
      default:
        desc = `未知事件 (${log.type})`;
    }
    // 所有日志统一不以句号结尾（历史存档中的旧日志也会在展示时剥掉）
    desc = desc.replace(/。\s*$/, '');
    return `<div class="rec-row">
        <span class="rec-time">${time}</span>
        <span class="rec-main">${desc}</span>
      </div>`;
  }).join('')}
  `;
}

export function showSystemLogs() {
  pushNav('systemLogView');
  showView('systemLogView');
  const sv = $('systemLogView');
  if (sv) sv.scrollTop = 0;
  renderSystemLogs();
}

// ===== 商店视图 =====
// 右键兑换按钮弹出的批量购买数量选项（按余额置灰）
const BUY_QTY_OPTIONS = [5, 10, 20, 50];
// 右键出售按钮弹出的批量出售数量选项（按持有量置灰）
const SELL_QTY_OPTIONS = [5, 20, 50, 100];
// 出售模式开关：顶部按钮切换「兑换 / 出售」两种列表
let _shopSellMode = false;
// 商店重绘序号（每次 showShopView 递增），异步区块补完后的滚动恢复据此判断是否已过期
let _shopSeq = 0;

// ===== 商店兑换确认（行内二次确认，替代弹框） =====
let _pendingExchange = null; // { item, qty } 待确认的兑换项

// 进入行内确认态：把该行的「兑换」按钮替换成确认文字，点击确认才结算
function requestCandyExchange(itemKey, qty = 1) {
  const cost = CANDY_EXCHANGE[itemKey];
  const total = cost * qty;
  if (!cost || (gameData.items['candy'] || 0) < total) return; // 余额不足不进入确认
  cancelPendingExchange(); // 已有其他行的确认态先取消
  _pendingExchange = { item: itemKey, qty };
  const row = document.querySelector(`.shop-item[data-item="${itemKey}"]`);
  if (!row) return;
  const btnArea = row.querySelector('.shop-btn');
  if (!btnArea) return;
  row.classList.add('shop-confirming');
  const confirm = document.createElement('span');
  confirm.className = 'shop-btn shop-confirm';
  confirm.textContent = `确认兑换 ×${qty}`;
  btnArea.replaceWith(confirm);
}

// 确认结算：执行兑换并清空确认态（结算后重渲染会重建按钮区）
function confirmCandyExchange() {
  if (!_pendingExchange) return;
  const { item, qty } = _pendingExchange;
  _pendingExchange = null;
  doCandyExchange(item, qty);
}

// 取消行内确认：恢复「兑换」按钮
function cancelPendingExchange() {
  if (!_pendingExchange) return;
  _pendingExchange = null;
  const row = document.querySelector(`.shop-item.shop-confirming`);
  const confirm = row?.querySelector('.shop-confirm');
  if (confirm) {
    const btn = document.createElement('span');
    btn.className = 'shop-btn';
    btn.textContent = '兑换';
    confirm.replaceWith(btn);
  }
  row?.classList.remove('shop-confirming');
}


// 就地刷新商店顶部的糖果数（招式机解锁后调用，避免为了一个数字重建整页把滚动位置顶掉）
function refreshShopCandy() {
  const el = $('shopCandyNum');
  if (el) el.textContent = String(gameData.items['candy'] || 0);
}

// 糖果与道具会被挂机进程改动（自动补球、自动消耗）：停留时每秒对一次指纹，变了就地重绘
let _shopLiveSig = '';
const shopLiveSig = () => String(gameData.items.candy || 0) + '|' + JSON.stringify(gameData.items);
function shopLiveTick() {
  try {
    if ($('shopView')?.style.display === 'none') {
      if (startShopLiveTick._t) { clearInterval(startShopLiveTick._t); startShopLiveTick._t = null; }
      return;
    }
    if (document.querySelector('.shop-confirming')) return; // 行内二次确认中，别重建把它冲掉
    const now = shopLiveSig();
    if (now === _shopLiveSig) return;
    _shopLiveSig = now;
    showShopView({ keepScroll: true });
  } catch (e) {
    if (!shopLiveTick._logged) { shopLiveTick._logged = true; console.error('[商店] 实时刷新出错:', e); }
  }
}
window.__shopLive = shopLiveTick; // 主循环兜底调用
function startShopLiveTick() {
  if (startShopLiveTick._t) return;
  _shopLiveSig = shopLiveSig();
  startShopLiveTick._t = setInterval(shopLiveTick, 1000);
}

window.addEventListener('view-changed', (e) => {
  if (e.detail === 'shopView') startShopLiveTick();
});

export function showShopView(opts) {
  // 兑换结算后 doCandyExchange 会重渲染本页：此时文案框保持固定，不清空不隐藏
  const isReRender = $('shopView')?.style.display === 'flex';
  pushNav('shopView');
  if (!isReRender) hideShopContextMenu(); // 重新进入商店时清理可能残留的批量菜单
  if (!isReRender) {
    // 真正进入商店：清空待确认的兑换，并重置为兑换模式（避免玩家上次停在出售，
    // 下次进来本想购买却错看成出售列表）
    _pendingExchange = null;
    _shopSellMode = false;
  }
  const content = $('shopContent');
  // 结算后的重渲染会重建整个列表：带上原滚动位置，否则买完东西会被弹回顶部（商店下半部尤其明显）
  const seq = ++_shopSeq; // 重绘序号：异步区块补完后还要再恢复一次，用它挡掉过期的那次
  const keepScroll = opts?.keepScroll ? (content?.scrollTop || 0) : 0;
  const candy = gameData.items['candy'] || 0;

  let itemsHtml = '';
  if (_shopSellMode) {
    // 出售列表 = 实际持有的道具（含进化/专属），顺序：基础道具 → 进化道具 → 专属道具
    const owned = Object.entries(gameData.items)
      .filter(([k, n]) => n > 0 && k !== 'casinoCoin' && sellPriceOf(k) > 0)
      .sort((a, b) => sellSortRank(a[0]) - sellSortRank(b[0]) || b[1] - a[1]);
    itemsHtml = owned.length ? owned.map(([item, n]) => {
      const price = sellPriceOf(item);
      return `
      <div class="shop-item" data-item="${item}">
        <div class="shop-item-left">
          <img src="${itemIconSrc(item)}" class="shop-icon" alt="${ITEM_NAMES[item] || item}" />
          <span class="shop-item-name">${ITEM_NAMES[item] || item}</span><span class="idx">×${n}</span>
        </div>
        <div class="shop-item-right">
          <span class="shop-cost"><img src="./items/goods/candy.png" style="width:14px;height:14px;vertical-align:middle;image-rendering:pixelated;" /> ×${price}</span>
          <span class="shop-btn" title="右键可批量出售">出售</span>
        </div>
      </div>`;
    }).join('') : '<div class="rec-empty">背包里还没有可出售的道具</div>';
  } else {
    for (const [item, cost] of Object.entries(CANDY_EXCHANGE)) {
      const enough = candy >= cost;
      itemsHtml += `
      <div class="shop-item" data-item="${item}">
        <div class="shop-item-left">
          <img src="./items/${ITEM_ICONS[item]}" class="shop-icon" alt="${ITEM_NAMES[item]}" />
          <span class="shop-item-name">${ITEM_NAMES[item]}</span>
        </div>
        <div class="shop-item-right">
          <span class="shop-cost"><img src="./items/goods/candy.png" style="width:14px;height:14px;vertical-align:middle;image-rendering:pixelated;" /> ×${cost}</span>
          <span class="shop-btn${enough ? '' : ' inert'}" title="右键可批量购买">兑换</span>
        </div>
      </div>`;
    }
  }

  content.innerHTML = `
    <div style="padding:6px 8px;color:var(--ui-color);">
      <div style="position:relative;text-align:center;font-weight:700;margin-bottom:6px;">
        <span class="shop-mode-btn" id="shopModeBtn" style="position:absolute;left:0;top:50%;transform:translateY(-50%);">${_shopSellMode ? '兑换' : '出售'}</span>
        当前糖果：<img src="./items/goods/candy.png" style="width:16px;height:16px;vertical-align:middle;image-rendering:pixelated;" /> <span id="shopCandyNum">${candy}</span>
      </div>
      ${itemsHtml}
      ${_shopSellMode ? '' : '<div id="shopTmBox"></div><div id="shopEvoBox"></div>'}
    </div>
  `;
  // 事件委托：
  // 顶部模式按钮切换列表；兑换模式左键点「兑换」进入行内确认，确认态点确认文字结算；
  // 出售模式左键点「出售」直接卖出 1 个；点其他区域取消兑换确认
  content.onclick = (e) => {
    const modeBtn = e.target.closest('#shopModeBtn');
    if (modeBtn) {
      _shopSellMode = !_shopSellMode;
      cancelPendingExchange();
      hideDetailCard();
      showShopView();
      return;
    }
    const confirm = e.target.closest('.shop-confirm');
    if (confirm) {
      confirmCandyExchange();
      return;
    }
    const btn = e.target.closest('.shop-btn');
    if (btn) {
      const item = btn.closest('.shop-item');
      if (!item || !item.dataset.item || btn.classList.contains('inert')) return; // 招式机行由 tm.js 自己处理
      if (_shopSellMode) {
        doSellBall(item.dataset.item, 1);
        return;
      }
      requestCandyExchange(item.dataset.item);
      return;
    }
    // 点条目本身 → 弹框看详情（糖果不够 / 没有库存的条目也能看）
    const row = e.target.closest('.shop-item[data-item]');
    cancelPendingExchange();
    if (row) showDetailCard(itemDetailOf(row.dataset.item), 'shopView');
  };
  // 右键"兑换/出售"按钮弹出批量菜单（确认态下右键同样有效）
  content.oncontextmenu = (e) => {
    const btn = e.target.closest('.shop-btn, .shop-confirm');
    if (!btn) return;
    const item = btn.closest('.shop-item');
    if (!item || !item.dataset.item || btn.classList.contains('inert')) return;
    e.preventDefault();
    showShopContextMenu(item.dataset.item, e.clientX, e.clientY, _shopSellMode ? 'sell' : 'buy');
  };
  showView('shopView');
  const restoreScroll = () => { if (keepScroll && seq === _shopSeq && content) content.scrollTop = keepScroll; };
  restoreScroll();
  startShopLiveTick();
  if (!isReRender) hideDetailCard(); // 真正进入商店：关掉上次残留的详情弹框
  // 招式机区块：每天轮换的招式机（异步填内容，招式数据不在商店首帧拉取）
  if (!_shopSellMode) {
    const fills = [];
    const tmBox = $('shopTmBox');
    if (tmBox) fills.push(import('./tm.js').then((m) => m.renderShopTmSection(tmBox, { onBought: refreshShopCandy, onDetail: (d) => showDetailCard(d, 'shopView') })));
    // 今日道具（放在招式机下面）
    const evoBox = $('shopEvoBox');
    if (evoBox) fills.push(import('./items.js').then((m) => m.renderShopEvoSection(evoBox, { onBought: refreshShopCandy, onDetail: (d) => showDetailCard(d, 'shopView') })));
    // 重建的瞬间这两个区块还是空的，列表比屏幕短，上面那次恢复会被夹到 0；填完再恢复一次
    if (fills.length) Promise.all(fills).then(restoreScroll);
  }
  _shopLiveSig = shopLiveSig(); // 刚按最新数据重绘过，指纹记下来别再被每秒对账重绘一次
  // 出售模式：标题栏显示「出售」，切回兑换模式时由 showView 恢复「商店」
  if (_shopSellMode) {
    const t = $('appTitle');
    t.innerHTML = `<svg style="width:16px;height:16px;vertical-align:middle;fill:var(--ui-color);transform:translateY(-1px);" viewBox="0 0 1024 1024"><use xlink:href="#icon-back"/></svg> 出售`;
    t.dataset.action = 'back';
  }
}

// 批量菜单：在右键位置弹出。mode='buy' 为兑换（糖果不够的选项置灰），'sell' 为出售（持有不够的置灰）。
// 点击选项结算后菜单保持打开并刷新可操作状态，可连续批量操作（同游戏厅兑换游戏币）
function showShopContextMenu(itemKey, x, y, mode = 'buy') {
  hideShopContextMenu();
  let menu = $('shopCtxMenu');
  if (!menu) {
    menu = document.createElement('div');
    menu.id = 'shopCtxMenu';
    menu.className = 'shop-ctx-menu';
    document.body.appendChild(menu);
  }
  const renderMenu = () => {
    const candyNow = gameData.items['candy'] || 0;
    const options = mode === 'sell' ? SELL_QTY_OPTIONS : BUY_QTY_OPTIONS;
    menu.innerHTML = options.map(q => {
      if (mode === 'sell') {
        const have = gameData.items[itemKey] || 0;
        const gain = sellPriceOf(itemKey) * q;
        const ok = have >= q;
        return `<div class="shop-ctx-item${ok ? '' : ' disabled'}" data-item="${itemKey}" data-q="${q}">
      <span class="shop-ctx-qty">×${q}</span>
      <span class="shop-ctx-cost"><img src="./items/goods/candy.png" style="width:12px;height:12px;vertical-align:middle;image-rendering:pixelated;" /> ×${gain}</span>
    </div>`;
      }
      const cost = CANDY_EXCHANGE[itemKey];
      const total = cost * q;
      const ok = candyNow >= total;
      return `<div class="shop-ctx-item${ok ? '' : ' disabled'}" data-item="${itemKey}" data-q="${q}">
      <span class="shop-ctx-qty">×${q}</span>
      <span class="shop-ctx-cost"><img src="./items/goods/candy.png" style="width:12px;height:12px;vertical-align:middle;image-rendering:pixelated;" /> ×${total}</span>
    </div>`;
    }).join('');
  };
  renderMenu();
  menu.style.display = '';
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  const { x: lx, y: ly } = logicViewport(x, y); // zoom 下还原逻辑坐标
  const b = popupBounds(); // 夹紧在机身内：手游双屏下机身只占屏幕中间一块
  menu.style.left = Math.max(b.left, Math.min(lx - 24, b.right - mw - 4)) + 'px';
  menu.style.top = Math.max(b.top, Math.min(ly, b.bottom - mh - 4)) + 'px';
  menu.onclick = async (e) => {
    const opt = e.target.closest('.shop-ctx-item');
    if (!opt || opt.classList.contains('disabled')) return;
    cancelPendingExchange(); // 清掉可能存在的行内确认态，批量操作无需二次确认
    if (mode === 'sell') await doSellBall(opt.dataset.item, Number(opt.dataset.q));
    else await doCandyExchange(opt.dataset.item, Number(opt.dataset.q));
    renderMenu(); // 结算后刷新可操作状态，菜单保持打开可连续操作
  };
  _shopMenuUnwatch?.();
  _shopMenuUnwatch = watchOutsidePress(menu, hideShopContextMenu);
}

let _shopMenuUnwatch = null;
function hideShopContextMenu() {
  const menu = $('shopCtxMenu');
  if (menu) menu.style.display = 'none';
  _shopMenuUnwatch?.();
  _shopMenuUnwatch = null;
}

// ===== 设置视图 =====
// 窗口倍率档位（相对 320×400 基础尺寸的等比缩放，尺寸换算在 Rust 侧 set_window_scale 完成）
// 1 / 1.5 / 2~10 整数档；超出显示器容纳上限时由 Rust 侧自动钳制到实际生效倍率
const WINDOW_SCALES = [1, 1.5, ...Array.from({ length: 9 }, (_, i) => i + 2)];

// 当前 WebView2 zoom 因子（Rust set_window_scale 返回，初始 1）。
// 用于把 window.devicePixelRatio 还原成系统 dpr：WebView2 的 devicePixelRatio 包含 zoom，
// 不排除会导致调整倍率后上报的 dpr 偏大，Rust 算出的 zoom 趋近 1 → 表现为「调高倍不生效」。
let currentZoom = 1;

// 按倍率等比缩放：窗口放大 + webview 内容缩放均在 Rust set_window_scale 内完成。
// 双屏布局机身更高（手游 540 / 桌面双屏 561），窗口基准随之变高、窗口尺寸自适应（否则窗口按 274×342 开、
// 机身缩到约 63% 才塞得下，左右会留边）
export async function applyWindowScale(scale) {
  if (!window.__TAURI__?.core?.invoke) return;
  const s = WINDOW_SCALES.includes(scale) ? scale : 2; // 未设置/非法值兜底默认 2 倍（1 倍物理窗口偏小）
  const mode = getUiMode();
  const baseH = mode === 'mobile' ? 540 : mode === 'dual' ? 561 : 342;
  const invoke = window.__TAURI__.core.invoke;
  const applyOnce = async () => {
    // 上报「系统 dpr」= devicePixelRatio / 当前 zoom（排除已生效的缩放）
    const sysDpr = (window.devicePixelRatio || 1) / (currentZoom || 1);
    await invoke('set_device_pixel_ratio', { dpr: sysDpr });
    const zoom = await invoke('set_window_scale', { scale: s, mode });
    if (typeof zoom === 'number' && zoom > 0) currentZoom = zoom;
  };
  try {
    await applyOnce();
    // 二次校准：窗口 resize 后若 CSS 视口仍偏离基准（274×baseH），用稳定后的 dpr 重设
    await new Promise(r => setTimeout(r, 250));
    const vw = window.innerWidth, vh = window.innerHeight;
    if (vw > 50 && vh > 50 && (vw < 272 || vh < baseH - 2)) {
      // dpr 被低估（高 DPI 首次启动偶发）：按实际 CSS 视口反推一个校正后的 dpr，
      // 否则 Rust 算出的 zoom 会偏大，274 宽的界面只露出左边一部分。
      const sysDpr = (window.devicePixelRatio || 1) / (currentZoom || 1);
      const ratio = Math.max(274 / vw, baseH / vh);
      await invoke('set_device_pixel_ratio', { dpr: sysDpr * ratio });
      const zoom = await invoke('set_window_scale', { scale: s, mode });
      if (typeof zoom === 'number' && zoom > 0) currentZoom = zoom;
    } else if (Math.abs(vw - 274) > 1 || Math.abs(vh - baseH) > 1) {
      await applyOnce();
    }
  } catch (_) {
  }
  try { await invoke('show_main_window'); } catch (_) { }
}

// 设置页选择窗口倍率：持久化到存档并立即缩放
function setWindowScale(scale) {
  ensureSettings();
  gameData.settings.windowScale = scale;
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
  applyWindowScale(scale);
}

// 窗口倍率下拉：点击其它区域自动收起（模块级只绑定一次）
document.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.window-scale-select')) return;
  document.querySelectorAll('.window-scale-select').forEach(s => {
    s.classList.remove('open');
    const dd = s.querySelector('.region-dropdown');
    if (dd) dd.style.display = 'none';
  });
});

export function showSettingsView() {
  pushNav('settingsView');
  ensureSettings(); // 保证旧档迁移（含捕捉条件四行表格结构）先于渲染执行
  clearBattleTier(); // 战斗中进入设置：清除 NPC 难度边框色，让设置页恢复正常配色
  _cfModalOpen = false; // 每次进页面都从关闭态开始（离开时 DOM 会被收走）
  const content = $('settingsContent');
  const s = gameData.settings || {};
  renderSettings(content, s);
  // 左侧页签：切分类只改显隐，不重渲染（保住各开关的事件绑定与滚动位置）
  const nav = $('settingsNav');
  if (nav) {
    nav.onclick = (e) => {
      const item = e.target.closest('.settings-nav-item');
      if (!item || item.dataset.tab === _settingsTab) return;
      _settingsTab = item.dataset.tab;
      nav.querySelectorAll('.settings-nav-item').forEach(el => el.classList.toggle('active', el === item));
      applySettingsTab(content);
      content.scrollTop = 0;
    };
    nav.onwheel = (e) => { e.preventDefault(); nav.scrollTop += e.deltaY * 0.4; };
  }
  // 滚轮减速：设置项较多，避免原生滚动一次翻太多
  content.onwheel = (e) => {
    e.preventDefault();
    content.scrollTop += e.deltaY * 0.4;
  };
  showView('settingsView');
}

// 捕捉条件表格：遇敌类型 × 三态策略（普通 / 普通闪 / 神兽 / 神兽闪 / 可悬赏 / 特效）
// 优先级：特效 > 神兽/神兽闪 > 普通/普通闪 > 可悬赏；特效行接管该事件全部遭遇
// 行顺序即优先级，与 battle.js catchFilterResult 的判断次序保持一致
const CF_ROWS = [
  { key: 'twist', label: '特效' },
  { key: 'legend', label: '神兽' },
  { key: 'legendShiny', label: '神兽闪' },
  { key: 'normal', label: '普通' },
  { key: 'normalShiny', label: '普通闪' },
  { key: 'bounty', label: '可悬赏' },
];
const CF_ACTIONS = [
  { v: 'catch', t: '捕捉' },
  { v: 'stop', t: '暂停' },
  { v: 'flee', t: '逃跑' },
];

// 设置页左侧页签：项目越堆越多，一页拉到底找不到；分页后每页只放同类设置
const SETTINGS_TABS = [
  { key: 'battle', label: '捕捉' },
  { key: 'refill', label: '补货' },
  { key: 'look', label: '外观' },
  { key: 'sound', label: '声音' },
  { key: 'perf', label: '性能' },
  { key: 'save', label: '存档' },
  { key: 'about', label: '关于' },
];
let _settingsTab = 'battle';
let _cfModalOpen = false; // 捕捉条件弹框是否开着（设置重渲染后要还原）

// 按当前页签显示对应的设置组（页签名字已经说明分类，分组不再单独写标题）
function applySettingsTab(container) {
  container.querySelectorAll('[data-pane]').forEach(el => {
    el.style.display = el.dataset.pane === _settingsTab ? '' : 'none';
  });
}

// 存档导出/导入提示：显示 2.5 秒后收起，文案被替换则不动
function flashSaveHint(text) {
  updateTextBox(text, false, 'app');
  setTimeout(() => {
    if ($('textBoxContent')?.textContent === text) hideTextBox('stage');
    if ($('appTextBoxContent')?.textContent === text) hideTextBox('app');
  }, 2500);
}

export function renderSettings(container, s) {
  const ballLabels = { 'poke-ball': '精灵球', 'ultra-ball': '高级球', 'master-ball': '大师球' };
  const autoCatch = s.autoCatch || false;
  const autoFlee = s.autoFlee || false;
  const windowPinned = s.windowPinned || false;
  const windowScale = WINDOW_SCALES.includes(s.windowScale) ? s.windowScale : 2;
  // 窗口设置只对桌面端有意义：浏览器版与手机端都不显示
  const windowGroupHtml = (document.body.classList.contains('browser-mode') || isUiMobile()) ? '' : `
      <div class="settings-group" data-pane="look">
        <div class="auto-catch-row">
          <div class="auto-catch-label">固定窗口</div>
          <div class="toggle-switch" id="toggleWindowPinned">
            <div class="toggle-track ${windowPinned ? 'on' : ''}"></div>
            <div class="toggle-knob"></div>
          </div>
        </div>
        <div class="auto-catch-row">
          <div class="auto-catch-label">窗口倍率</div>
          <div class="pokedex-region-select window-scale-select" id="windowScaleSelect">
            <span class="scale-value">${windowScale} 倍</span>
            <svg class="region-arrow" viewBox="0 0 8 6" width="8" height="6">
              <path d="M0,1 L4,5 L8,1" stroke="currentColor" fill="none" stroke-width="1.2" />
            </svg>
            <div class="region-dropdown window-scale-dd" style="display:none;">
              ${WINDOW_SCALES.map(x => `<div class="region-dropdown-item${x === windowScale ? ' active' : ''}" data-scale="${x}">${x} 倍</div>`).join('')}
            </div>
          </div>
        </div>
      </div>
`;
  const balls = s.autoCatchBalls || AUTO_CATCH_BALLS_DEFAULT;
  const autoBuffHoney = s.autoBuffHoney || false;
  const autoBuffCharm = s.autoBuffCharm || false;
  const autoRefillHoney = s.autoRefillHoney || false;
  const autoRefillCharm = s.autoRefillCharm || false;
  const autoRefill = s.autoRefill || false;
  const shinyLegendMasterBall = s.shinyLegendMasterBall || false;
  const variantMasterBall = s.variantMasterBall || false;
  const refillBalls = s.autoRefillBalls || { 'poke-ball': true, 'ultra-ball': false, 'master-ball': false };
  const order = (Array.isArray(s.autoRefillOrder) && s.autoRefillOrder.length === 3)
    ? s.autoRefillOrder : ['poke-ball', 'ultra-ball', 'master-ball'];
  const cf = s.catchFilter || {};
  const gender = s.gender || 'brendan';
  const musicVolume = s.musicVolume ?? 0.6;
  const musicEnabled = s.musicEnabled !== false;
  const sfxEnabled = s.sfxEnabled !== false;
  const backgroundService = s.backgroundService === true; // 后台常驻（仅安卓包有这个能力）
  const battleMusic = s.battleMusic !== false;
  const darkMode = s.darkMode || false;
  const powerSave = s.powerSave || false;
  const battleNoAnim = s.battleNoAnim === true; // 对战不播精灵动作/场地特效，只留文字与数值
  const idleBackground = s.idleBackground === true;
  const bgTime = s.idleBackgroundTime || 'auto';   // 背景时段：auto=跟随系统时间
  const bgScene = s.idleBackgroundScene || 'random'; // 背景场景：random=进出遭遇时随机
  const seeThroughEncounter = s.seeThroughEncounter === true; // 遭遇页透出挂机背景
  const uiMobile = getUiMode() !== 'classic'; // 双屏布局（手游模式/桌面双屏），存档未设置时按平台取默认
  // 捕捉条件表格：各遇敌类型行，策略列选中即换底色
  const cfRow = key => (cf.rows && cf.rows[key]) || { action: 'catch', levelMin: 1, levelMax: 20, uncaughtOnly: false };
  const cfTbody = CF_ROWS.map(({ key, label }) => {
    const r = cfRow(key);
    const actCells = CF_ACTIONS.map(a => `
      <td class="cf-cell act ${r.action === a.v ? 'on' : ''}" data-row="${key}" data-act="${a.v}">${a.t}</td>`).join('');
    const dim = r.action === 'catch' ? '' : ' dim'; // 非捕捉行：等级/未捕获不生效，弱化显示
    // 仅「捕捉」行显示等级输入框，其余行占位
    const lvCell = (r.action === 'catch') ? `
      <td class="cf-cell lv">
        <div class="cf-lv-inner">
          <input type="text" class="filter-lv-input cf-lv-input" data-row="${key}" data-lv="min" inputmode="numeric" autocomplete="off" maxlength="2" value="${r.levelMin || 1}" />
          <input type="text" class="filter-lv-input cf-lv-input" data-row="${key}" data-lv="max" inputmode="numeric" autocomplete="off" maxlength="2" value="${r.levelMax || 20}" />
        </div>
      </td>` : `<td class="cf-cell lv${dim}">—</td>`;
    // 未拥有仅在「捕捉」策略下生效：非捕捉行显示 —，避免误以为勾选对暂停/逃跑有影响
    const uncaughtCell = (r.action === 'catch') ? `
      <td class="cf-cell uncaught ${r.uncaughtOnly ? 'on' : ''}" data-row="${key}">${r.uncaughtOnly ? '☑' : '☐'}</td>` : `<td class="cf-cell uncaught${dim}">—</td>`;
    return `
      <tr data-row="${key}">
        <th class="cf-row-label">${label}</th>
        ${actCells}
        ${lvCell}
        ${uncaughtCell}
      </tr>`;
  }).join('');
  container.innerHTML = `
    <div style="min-height:100%;display:flex;flex-direction:column;">
      <div class="settings-group settings-pane" data-pane="battle">
        <div class="auto-catch-row">
          <div class="auto-catch-label">自动操作</div>
          <div class="toggle-switch" id="toggleAutoCatch">
            <div class="toggle-track ${autoCatch ? 'on' : ''}"></div>
            <div class="toggle-knob"></div>
          </div>
        </div>
        ${autoCatch ? `
        <div style="padding:4px 4px 2px;">
          <div class="settings-sub-title">自动使用精灵球(按捕获率)</div>
          <div class="ball-check-row">
            ${['poke-ball', 'ultra-ball', 'master-ball'].map(b => `
              <span class="ball-check ${(balls[b] !== false) ? 'on' : ''}" data-ball="${b}">${(balls[b] !== false) ? '☑' : '☐'}${ballLabels[b]}</span>
            `).join('')}
          </div>
        </div>
        ${balls['master-ball'] !== false ? `
        <div style="padding:4px 4px 2px;">
          <div class="settings-sub-title">闪光 / 神兽使用大师球</div>
          <div class="ball-check-row">
            <span class="ball-check ${shinyLegendMasterBall ? 'on' : ''}" id="toggleShinyLegendMaster">${shinyLegendMasterBall ? '☑' : '☐'}启用</span>
          </div>
        </div>
        <div style="padding:4px 4px 2px;">
          <div class="settings-sub-title">外观特效(RGB/污染)使用大师球</div>
          <div class="ball-check-row">
            <span class="ball-check ${variantMasterBall ? 'on' : ''}" id="toggleVariantMaster">${variantMasterBall ? '☑' : '☐'}启用</span>
          </div>
        </div>
        ` : ''}
        <div style="padding:4px 4px 2px;">
          <div class="settings-sub-title">自动使用增益道具</div>
          <div class="ball-check-row">
            <span class="ball-check ${autoBuffHoney ? 'on' : ''}" id="toggleBuffHoney">${autoBuffHoney ? '☑' : '☐'}甜甜蜜</span>
            <span class="ball-check ${autoBuffCharm ? 'on' : ''}" id="toggleBuffCharm">${autoBuffCharm ? '☑' : '☐'}闪耀护符</span>
          </div>
        </div>
        <div class="reset-save-row">
          <span class="auto-catch-label">捕捉条件</span>
          <span class="reset-save-btn" id="cfOpenBtn">编辑</span>
        </div>
        <div class="cf-hint" style="padding:0 4px 4px;">按遇敌类型分别设置捕捉 / 暂停 / 逃跑</div>
        ` : ''}
        <div class="auto-catch-row">
          <div class="auto-catch-label">佛系模式</div>
          <div class="toggle-switch" id="toggleAutoFlee">
            <div class="toggle-track ${autoFlee ? 'on' : ''}"></div>
            <div class="toggle-knob"></div>
          </div>
        </div>
        <div class="cf-hint" style="padding:0 4px 4px;">遇敌后 30 秒未处理宝可梦会自动逃跑，防止挂机进度卡住</div>

      </div>

      <div class="settings-group settings-pane" data-pane="refill">
        <div class="auto-catch-row">
          <div class="auto-catch-label">自动补球</div>
          <div class="toggle-switch" id="toggleAutoRefill">
            <div class="toggle-track ${autoRefill ? 'on' : ''}"></div>
            <div class="toggle-knob"></div>
          </div>
        </div>
        ${autoRefill ? `
        <div style="padding:4px 4px 2px;">
          <div class="settings-sub-title">补球优先级（左高右低，拖动排序）</div>
          <div class="refill-order-row" id="refillOrderList">
            ${order.map((b) => `
              <span class="refill-order-item${refillBalls[b] === false ? ' off' : ''}" data-ball="${b}">
                <img class="refill-order-icon" src="${itemIconSrc(b)}" alt="${ballLabels[b]}" draggable="false" />
              </span>
            `).join('')}
          </div>
        </div>
        ` : ''}
        <div style="padding:4px 4px 0;">
          <div class="auto-catch-label">自动补增益道具</div>
          <div class="ball-check-row">
            <span class="ball-check ${autoRefillHoney ? 'on' : ''}" id="toggleRefillHoney">${autoRefillHoney ? '☑' : '☐'}甜甜蜜</span>
            <span class="ball-check ${autoRefillCharm ? 'on' : ''}" id="toggleRefillCharm">${autoRefillCharm ? '☑' : '☐'}闪耀护符</span>
          </div>
        </div>
      </div>

      <div class="settings-group settings-pane" data-pane="look">
        <div class="auto-catch-row">
          <div class="auto-catch-label">角色</div>
          <div class="gender-check-row">
            <span class="ball-check ${gender === 'brendan' ? 'on' : ''}" id="genderBrendan">${gender === 'brendan' ? '☑' : '☐'}小悠</span>
            <span class="ball-check ${gender === 'may' ? 'on' : ''}" id="genderMay">${gender === 'may' ? '☑' : '☐'}小遥</span>
          </div>
        </div>
        <div class="auto-catch-row">
          <div class="auto-catch-label">夜间模式</div>
          <div class="toggle-switch" id="toggleDarkMode">
            <div class="toggle-track ${darkMode ? 'on' : ''}"></div>
            <div class="toggle-knob"></div>
          </div>
        </div>
        <div class="auto-catch-row">
          <div class="auto-catch-label">挂机背景</div>
          <div class="toggle-switch" id="toggleIdleBackground">
            <div class="toggle-track ${idleBackground ? 'on' : ''}"></div>
            <div class="toggle-knob"></div>
          </div>
        </div>
        ${idleBackground ? `
        <div class="auto-catch-row" style="display:block;padding-bottom:2px;">
          <div class="auto-catch-label" style="margin-bottom:4px;">背景时段</div>
          <div class="adv-chips" id="bgTimeChips">
            ${[["auto", "默认"], ["day", "白天"], ["twilight", "薄暮"], ["dusk", "黄昏"], ["night", "夜晚"], ["deepnight", "深夜"]].map(([v, t]) =>
              `<span class="adv-chip${bgTime === v ? " sel" : ""}" data-bgtime="${v}">${t}</span>`).join("")}
          </div>
        </div>
        <div class="auto-catch-row" style="display:block;padding-bottom:2px;">
          <div class="auto-catch-label" style="margin-bottom:4px;">背景场景</div>
          <div class="adv-chips" id="bgSceneChips">
            ${[["random", "随机"], ["forest", "森林"], ["town", "城市"], ["beach", "海边"]].map(([v, t]) =>
              `<span class="adv-chip${bgScene === v ? " sel" : ""}" data-bgscene="${v}">${t}</span>`).join("")}
          </div>
        </div>
        <div class="auto-catch-row">
          <div class="auto-catch-label">透明遭遇背景</div>
          <div class="toggle-switch" id="toggleSeeThroughEncounter">
            <div class="toggle-track ${seeThroughEncounter ? 'on' : ''}"></div>
            <div class="toggle-knob"></div>
          </div>
        </div>` : ''}
        ${idleBackground ? `<div class="cf-hint" style="padding:0 4px 4px;">默认光影随系统时间切换；省电模式下自动停用</div>` : ''}
        <div class="auto-catch-row">
          <div class="auto-catch-label">${isMobilePlatform() ? '手游模式' : '双屏模式'}</div>
          <div class="toggle-switch" id="toggleUiMode">
            <div class="toggle-track ${uiMobile ? 'on' : ''}"></div>
            <div class="toggle-knob"></div>
          </div>
        </div>
      </div>
      ${windowGroupHtml}

      <div class="settings-group settings-pane" data-pane="perf">
        <div class="auto-catch-row">
          <div class="auto-catch-label">省电模式</div>
          <div class="toggle-switch" id="togglePowerSave">
            <div class="toggle-track ${powerSave ? 'on' : ''}"></div>
            <div class="toggle-knob"></div>
          </div>
        </div>
        <div class="cf-hint" style="padding:0 4px 4px;">场景帧率降低，适合长时间前台挂机</div>
        <div class="auto-catch-row">
          <div class="auto-catch-label">对战无动画</div>
          <div class="toggle-switch" id="toggleBattleNoAnim">
            <div class="toggle-track ${battleNoAnim ? 'on' : ''}"></div>
            <div class="toggle-knob"></div>
          </div>
        </div>
      </div>

      <div class="settings-group settings-pane" data-pane="sound">
        <div class="auto-catch-row">
          <div class="auto-catch-label">音乐</div>
          <div class="toggle-switch" id="toggleMusicEnabled">
            <div class="toggle-track ${musicEnabled ? 'on' : ''}"></div>
            <div class="toggle-knob"></div>
          </div>
        </div>
        ${musicEnabled ? `
        <div class="auto-catch-row" style="padding-left:8px;">
          <div class="auto-catch-label">战斗音乐</div>
          <div class="toggle-switch" id="toggleBattleMusic">
            <div class="toggle-track ${battleMusic ? 'on' : ''}"></div>
            <div class="toggle-knob"></div>
          </div>
        </div>
        <div class="auto-catch-row" style="padding-left:8px;">
          <div class="auto-catch-label">音量</div>
          <div class="volume-row">
            <input type="range" class="volume-slider" id="musicVolumeSlider" min="0" max="1" step="0.05" value="${musicVolume}" />
          </div>
        </div>
        ` : ''}
        <div class="auto-catch-row">
          <div class="auto-catch-label">音效</div>
          <div class="toggle-switch" id="toggleSfxEnabled">
            <div class="toggle-track ${sfxEnabled ? 'on' : ''}"></div>
            <div class="toggle-knob"></div>
          </div>
        </div>
      </div>

      ${window.__POKEIDLE_MOBILE__?.foregroundStart ? `
      <div class="settings-group" data-pane="perf">
        <div class="auto-catch-row">
          <div class="auto-catch-label">常驻通知</div>
          <div class="toggle-switch" id="toggleBackground">
            <div class="toggle-track ${backgroundService ? 'on' : ''}"></div>
            <div class="toggle-knob"></div>
          </div>
        </div>
        <div class="cf-hint" style="padding:0 4px 4px;">开启后系统不会随便清掉后台</div>
      </div>
      ` : ''}

      <div class="settings-group settings-pane" data-pane="save">
        <div class="reset-save-row">
          <span class="auto-catch-label">导出存档</span>
          <span class="reset-save-btn" id="exportSaveBtn">导出</span>
        </div>
        <div class="reset-save-row">
          <span class="auto-catch-label">导入存档</span>
          <span class="reset-save-btn" id="importSaveBtn">导入</span>
        </div>
        <div class="reset-save-row">
          <span class="auto-catch-label">重置存档</span>
          <span class="reset-save-btn" id="resetSaveBtn">重置</span>
        </div>
        <div class="reset-save-row">
          <span class="auto-catch-label">刷新游戏</span>
          <span class="reset-save-btn" id="reloadGameBtn">刷新</span>
        </div>
        <div class="reset-save-row">
          <span class="auto-catch-label">手动保存</span>
          <span class="reset-save-btn" id="saveBtn">保存</span>
        </div>
        <div class="cf-hint" id="saveTimeHint" style="padding:2px 4px 4px;"></div>
      </div>
      <div class="settings-pane settings-about" data-pane="about">
        <div class="about-main">
          <div class="about-hero">
            <img class="about-logo" src="./icons/app-icon.png" alt="" draggable="false" />
            <div class="about-name">口袋挂机</div>
            <div class="settings-version" id="settingsVersion"></div>
          </div>
          <div class="about-sponsor-row">
            <span class="about-link about-link-sponsor" id="sponsorBtn"><svg class="about-sponsor-icon" viewBox="0 0 1024 1024" aria-hidden="true"><path d="M847.701333 383.744l-85.333333 597.589333H261.632L176.298667 383.786667a85.333333 85.333333 0 0 1-76.458667-105.813334l21.333333-85.333333a85.333333 85.333333 0 0 1 64.853334-62.72l20.053333-40.106667A85.333333 85.333333 0 0 1 282.325333 42.666667h459.264a85.333333 85.333333 0 0 1 76.330667 47.189333l20.053333 40.064a85.333333 85.333333 0 0 1 64.810667 62.72l21.333333 85.333333a85.333333 85.333333 0 0 1-76.458666 105.813334zM262.528 384l73.130667 512h352.682666l73.130667-512H262.528z m-22.826667-170.666667h-35.712l-21.333333 85.333334h658.688l-21.333333-85.333334h-35.712l-42.666667-85.333333H282.368l-42.666667 85.333333z" fill="currentColor"></path></svg>赞助者鸣谢</span>
          </div>
          <div class="about-links">
            <a class="about-link about-link-icon" id="githubLink" href="https://github.com/ZTMYO/PokeIdle" target="_blank" rel="noopener">
              <svg viewBox="0 0 1024 1024" width="12" height="12"><use xlink:href="#icon-github"/></svg>ZTMYO
            </a>
            <a class="about-link" id="siteLink" href="https://pokeidle.shiliu.space" target="_blank" rel="noopener">官方网站</a>
          </div>
          <div class="about-link-sm-row">
            <span class="about-link about-link-sm" id="declarationBtn">版权声明</span>
          </div>
        </div>
        <div class="about-credit">粉丝自制 完全免费 禁止倒卖</div>
      </div>
    </div>
  `;

  // 左侧页签：只显示当前分类的设置组（分组用 data-pane 标好）
  const nav = $('settingsNav');
  if (nav) nav.innerHTML = SETTINGS_TABS.map(t => `<div class="settings-nav-item${t.key === _settingsTab ? ' active' : ''}" data-tab="${t.key}">${t.label}</div>`).join('');
  applySettingsTab(container);

  // 捕捉条件表格收进弹框：表格较宽，直接塞进页签的内容区会挤成一团
  document.getElementById('cfModal')?.remove();
  let cfBox = null;
  if (autoCatch) {
    // 挂到掌机 console 上（同高级筛选）：absolute 只覆盖整台掌机，不铺满浏览器窗口，
    // 但比 screen-inner 大一整圈——弹框不用被那块小屏卡着
    const host = document.querySelector('.console') || container.closest('.screen') || document.body;
    const modal = document.createElement('div');
    modal.id = 'cfModal';
    modal.className = 'cf-modal';
    modal.style.display = _cfModalOpen ? 'flex' : 'none';
    modal.innerHTML = `
      <div class="cf-modal-panel">
        <div class="cf-modal-head">
          <span>捕捉条件</span>
          <button class="cf-modal-close" data-cf-close>✕</button>
        </div>
        <div class="cf-modal-body">
          <table class="cf-table">
            <thead>
              <tr>
                <th class="cf-corner"></th>
                <th>捕捉</th>
                <th>暂停</th>
                <th>逃跑</th>
                <th class="cf-col-lv">捕捉等级</th>
                <th>未拥有</th>
              </tr>
            </thead>
            <tbody>${cfTbody}</tbody>
          </table>
          <div class="cf-hint-row">
            <div class="cf-hint">捕捉等级范围外的自动逃跑</div>
            <button class="cf-reset-btn" id="cfReset">恢复默认</button>
          </div>
        </div>
      </div>`;
    host.appendChild(modal);
    cfBox = modal;
  } else {
    _cfModalOpen = false; // 关掉自动操作后这张表不再存在，弹框状态一并复位
  }
  const setCfModal = (open) => {
    _cfModalOpen = open;
    const m = document.getElementById('cfModal');
    if (m) { m.style.display = open ? 'flex' : 'none'; return; }
    // 节点不在了（切过页面被收走）：重渲染一次把弹框建回来再开，别让按钮点了没反应
    if (open) renderSettings(container, gameData.settings);
  };
  container.querySelector('#cfOpenBtn')?.addEventListener('click', () => setCfModal(true));
  if (cfBox) {
    cfBox.querySelector('[data-cf-close]')?.addEventListener('click', () => setCfModal(false));
    cfBox.addEventListener('click', (e) => { if (e.target === cfBox) setCfModal(false); });
  }
  container.querySelector('#toggleAutoCatch')?.addEventListener('click', toggleAutoCatch);
  container.querySelector('#toggleShinyLegendMaster')?.addEventListener('click', toggleShinyLegendMasterBall);
  container.querySelector('#toggleVariantMaster')?.addEventListener('click', toggleVariantMasterBall);
  container.querySelector('#toggleMusicEnabled')?.addEventListener('click', toggleMusicEnabled);
  container.querySelector('#toggleSfxEnabled')?.addEventListener('click', toggleSfxEnabled);
  container.querySelector('#toggleBackground')?.addEventListener('click', toggleBackgroundService);
  container.querySelector('#genderBrendan')?.addEventListener('click', () => toggleGender('brendan'));
  container.querySelector('#genderMay')?.addEventListener('click', () => toggleGender('may'));
  container.querySelector('#toggleAutoFlee')?.addEventListener('click', toggleAutoFlee);
  container.querySelector('#toggleWindowPinned')?.addEventListener('click', toggleWindowPinned);
  container.querySelector('#toggleDarkMode')?.addEventListener('click', toggleDarkMode);
  container.querySelector('#toggleIdleBackground')?.addEventListener('click', toggleIdleBackground);
  container.querySelector('#bgTimeChips')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-bgtime]');
    if (chip) setIdleBackgroundTime(chip.dataset.bgtime);
  });
  container.querySelector('#bgSceneChips')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-bgscene]');
    if (chip) setIdleBackgroundScene(chip.dataset.bgscene);
  });
  container.querySelector('#toggleSeeThroughEncounter')?.addEventListener('click', toggleSeeThroughEncounter);
  container.querySelector('#togglePowerSave')?.addEventListener('click', togglePowerSave);
  container.querySelector('#toggleBattleNoAnim')?.addEventListener('click', toggleBattleNoAnim);
  container.querySelector('#toggleUiMode')?.addEventListener('click', toggleUiMode);
  // 窗口倍率下拉：展开/收起（同一时刻只开一个）
  const scaleSel = container.querySelector('#windowScaleSelect');
  scaleSel?.addEventListener('click', (e) => {
    e.stopPropagation();
    const dd = scaleSel.querySelector('.region-dropdown');
    const open = dd.style.display !== 'none';
    document.querySelectorAll('.window-scale-select').forEach(s => {
      s.classList.remove('open');
      const d = s.querySelector('.region-dropdown');
      if (d) d.style.display = 'none';
    });
    if (!open) {
      dd.style.display = '';
      scaleSel.classList.add('open');
    }
  });
  scaleSel?.querySelectorAll('.region-dropdown-item').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      setWindowScale(Number(el.dataset.scale));
    });
  });
  container.querySelector('#toggleBattleMusic')?.addEventListener('click', toggleBattleMusic);
  // 重置存档：点一下弹文字框确认，防误触
  container.querySelector('#resetSaveBtn')?.addEventListener('click', () => {
    showConfirmBar('确定要重置存档吗？当前进度会被清空，无法找回。', () => resetSave());
  });
  // 刷新游戏：先保存再重载，等效 Ctrl+R 调试刷新
  container.querySelector('#reloadGameBtn')?.addEventListener('click', () => {
    // 刷新前同步落盘：saveGame 在补算等流程里会被挂起，异步写会被刷新打断
    window.__saveLastChance?.();
    saveGame();
    location.reload();
  });
  // 保存：只落盘，不退出（要退出玩家自己大退）
  container.querySelector('#saveBtn')?.addEventListener('click', async () => {
    const btn = container.querySelector('#saveBtn');
    btn.textContent = '保存中…';
    setSaveSuspended(false);
    let ok = false;
    try { ok = await saveGame(); } catch (_) { }
    if (!ok) {
      btn.textContent = '保存失败';
      flashSaveHint('存档写入失败');
      setTimeout(() => { btn.textContent = '保存'; }, 2500);
      return;
    }
    btn.textContent = '已保存 ✓';
    setTimeout(() => { btn.textContent = '保存'; }, 2500);
  });
  // 导出存档：桌面版调 Tauri 命令打开目录选择器；网页版直接下载 JSON 文件。
  // 时间戳保持真实（导入时靠确认框里把 lastSaveTime 顶到最新，见 doApplyImportedSave）
  container.querySelector('#exportSaveBtn')?.addEventListener('click', async () => {
    const btn = container.querySelector('#exportSaveBtn');
    if (window.__POKEIDLE_MOBILE__?.exportSave) {
      btn.textContent = '导出中…';
      try {
        // 只有桥接明确回了 true 才算成功：面板上点了取消回 false；老版桥接没有返回值，
        // 那种情况不猜结果，只把按钮复原
        const ok = await window.__POKEIDLE_MOBILE__.exportSave(JSON.stringify(gameData));
        if (ok === true) {
          flashSaveHint('存档已导出');
          btn.textContent = '已导出 ✓';
        } else {
          if (ok === false) flashSaveHint('已取消导出');
          btn.textContent = '导出';
        }
      } catch (e) {
        flashSaveHint('存档导出失败');
        btn.textContent = '导出失败';
      }
      setTimeout(() => { btn.textContent = '导出'; }, 2500);
      return;
    }
    if (!window.__TAURI__?.core?.invoke) {
      // 网页版：生成 JSON 触发浏览器下载
      const blob = new Blob([JSON.stringify(gameData)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pokemon-idle-save.json';
      a.click();
      URL.revokeObjectURL(url);
      flashSaveHint('存档已导出');
      btn.textContent = '已导出 ✓';
      setTimeout(() => { btn.textContent = '导出'; }, 2500);
      return;
    }
    btn.textContent = '导出中…';
    try {
      await window.__TAURI__.core.invoke('export_save_data', { data: JSON.stringify(gameData) });
      flashSaveHint('存档已导出');
      btn.textContent = '已导出 ✓';
    } catch (e) {
      if (typeof e === 'string' && e.includes('取消')) {
        btn.textContent = '导出';
        return;
      }
      flashSaveHint('存档导出失败');
      btn.textContent = '导出失败';
    }
    setTimeout(() => { btn.textContent = '导出'; }, 2500);
  });
  // 导入存档：桌面版调 Tauri 命令选文件；网页版用浏览器文件选择器读取 JSON。
  // 两种途径都会先摆出两份档的对比、等玩家确认再覆盖（以前一点就写，选错文件就是一次静默回档）
  container.querySelector('#importSaveBtn')?.addEventListener('click', async () => {
    const btn = container.querySelector('#importSaveBtn');
    if (!window.__TAURI__?.core?.invoke) {
      // 网页版：弹出文件选择器读取 JSON
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = async () => {
        const file = input.files && input.files[0];
        if (!file) return;
        btn.textContent = '导入中…';
        try {
          const jsonStr = await file.text();
          const imported = JSON.parse(jsonStr);
          if (!imported || typeof imported !== 'object' || !imported.stats) {
            flashSaveHint('存档格式无效');
            btn.textContent = '导入失败';
            setTimeout(() => { btn.textContent = '导入'; }, 2500);
            return;
          }
          applyImportedSave(imported, btn);
        } catch (e) {
          flashSaveHint('存档导入失败');
          btn.textContent = '导入失败';
          setTimeout(() => { btn.textContent = '导入'; }, 2500);
        }
      };
      input.click();
      return;
    }
    btn.textContent = '导入中…';
    try {
      const jsonStr = await window.__TAURI__.core.invoke('import_save_data');
      const imported = JSON.parse(jsonStr);
      if (!imported || typeof imported !== 'object' || !imported.stats) {
        flashSaveHint('存档格式无效');
        btn.textContent = '导入失败';
        setTimeout(() => { btn.textContent = '导入'; }, 2500);
        return;
      }
      applyImportedSave(imported, btn);
    } catch (e) {
      if (typeof e === 'string' && e.includes('取消')) {
        btn.textContent = '导入';
        return;
      }
      flashSaveHint('存档导入失败');
      btn.textContent = '导入失败';
      setTimeout(() => { btn.textContent = '导入'; }, 2500);
    }
  });
  // 一份档的概况：导入前跟当前进度并排比一遍，少了什么一眼能看出来
  function saveOutline(g) {
    const played = (g.stats && g.stats.totalPlaySeconds) || 0;
    const candy = (g.items && g.items.candy) || 0;
    const mons = (g.roster || []).filter((p) => !p.kind || p.kind !== 'egg').length;
    const dex = Object.values(g.pokedex || {}).filter((e) => ((e && e.caught) || 0) > 0).length;
    return [played, candy, mons, dex];
  }
  // 时长按统计页的 HH:MM，糖果带千分位
  const fmtOutline = (v, i) => (i === 0 ? fmtPlayTime(v) : i === 1 ? formatNum(v) : String(v));
  // 导入的存档：弹框把两份档左右摆出来对比，玩家点确定才覆盖（桌面版/网页版共用）
  function applyImportedSave(imported, btn) {
    const importedTime = imported.stats.lastSaveTime || 0;
    const currentTime = gameData.stats.lastSaveTime || 0;
    const labels = ['时长', '糖果', '宝可梦', '图鉴'];
    const mine = saveOutline(gameData);
    const theirs = saveOutline(imported);
    const col = (title, vals) => `<div class="cmp-col">
        <div class="cmp-head">${title}</div>
        ${labels.map((l, i) => `<div class="cmp-row"><span>${l}</span><b>${fmtOutline(vals[i], i)}</b></div>`).join('')}
      </div>`;
    const older = importedTime < currentTime;
    const dialog = document.createElement('div');
    dialog.id = 'importCmpDialog';
    dialog.innerHTML = `<div class="dialog-box">
        <button class="quit-close" data-cmp-no aria-label="关闭"><svg><use xlink:href="#icon-close" /></svg></button>
        <div class="dialog-title">导入存档</div>
        ${older ? '<div class="cmp-warn">导入的存档比当前旧，覆盖后进度会回退</div>' : ''}
        <div class="cmp-grid">
          ${col('导入', theirs)}
          <div class="cmp-arrow">→</div>
          ${col('当前', mine)}
        </div>
        <div class="cmp-btns">
          <span class="cmp-btn" data-cmp-yes>确定覆盖</span>
          <span class="cmp-btn" data-cmp-no>取消</span>
        </div>
      </div>`;
    // 挂到设置页所在的那块屏上，遮住整屏并吃掉底下的点击
    const host = $('settingsContent')?.closest('.screen') || document.body;
    document.getElementById('importCmpDialog')?.remove();
    host.appendChild(dialog);
    const close = () => { dialog.remove(); if (btn) btn.textContent = '导入'; };
    dialog.querySelectorAll('[data-cmp-no]').forEach((el) => el.addEventListener('click', close));
    dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); }); // 点遮罩等同取消
    dialog.querySelector('[data-cmp-yes]').addEventListener('click', () => {
      dialog.remove();
      doApplyImportedSave(imported, importedTime, currentTime, btn);
    });
  }
  function doApplyImportedSave(imported, importedTime, currentTime, btn) {
    // 阻止 reload 时 beforeunload 的 saveLastChance 把旧档的会话/道路状态写回 localStorage
    window.__resettingSave = true;
    // 旧档的会话状态不属于新档：正在进行的遭遇、当前道路都要清掉，
    // 否则重载后新档会"在关都继承一场丰缘的遭遇"
    try {
      localStorage.removeItem('pokemon_idle_session');
      localStorage.removeItem('pokemon_idle_road');
    } catch (_) { }
    // 时间戳后移一点点，保证重启时这份导入的档比磁盘上的旧档新（否则会被启动比对判为落后而丢弃）
    if (importedTime <= currentTime) imported.stats.lastSaveTime = currentTime + 1;
    setGameData(imported);
    ensureGpsState();
    flushSave().then(() => {
      flashSaveHint('存档导入成功，即将刷新');
      if (btn) btn.textContent = '已导入 ✓';
      setTimeout(() => { location.reload(); }, 800);
    });  }
  container.querySelector('#toggleBuffHoney')?.addEventListener('click', toggleAutoBuffHoney);
  container.querySelector('#toggleBuffCharm')?.addEventListener('click', toggleAutoBuffCharm);
  container.querySelector('#toggleRefillHoney')?.addEventListener('click', toggleAutoRefillHoney);
  container.querySelector('#toggleRefillCharm')?.addEventListener('click', toggleAutoRefillCharm);
  container.querySelector('#toggleAutoRefill')?.addEventListener('click', toggleAutoRefill);
  const volSlider = container.querySelector('#musicVolumeSlider');
  volSlider?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    e.target.style.setProperty('--volume-fill', v * 100 + '%'); // appearance:none 后原生填充失效，用 CSS 变量画轨道进度
    setMusicVolume(v);
  });
  // 初始填充与当前音量一致
  if (volSlider) volSlider.style.setProperty('--volume-fill', (Number(volSlider.value) * 100) + '%');
  container.querySelectorAll('.ball-check[data-ball]').forEach(el => {
    el.addEventListener('click', () => toggleAutoCatchBall(el.dataset.ball));
  });
  container.querySelectorAll('.ball-check[data-refill-ball]').forEach(el => {
    el.addEventListener('click', () => toggleAutoRefillBall(el.dataset.refillBall));
  });
  // 捕捉条件表格（在弹框里）：点击策略单元格（捕捉/暂停/逃跑）切换该行策略并高亮
  cfBox?.querySelectorAll('.cf-cell.act').forEach(el => {
    el.addEventListener('click', () => {
      const rows = gameData.settings.catchFilter?.rows;
      if (!rows || !rows[el.dataset.row]) return;
      rows[el.dataset.row].action = el.dataset.act;
      renderSettings(container, gameData.settings);
      saveGame();
    });
  });
  // 捕捉条件表格：点击「未捕获」单元格开关（仅该行为捕捉时生效）
  cfBox?.querySelectorAll('.cf-cell.uncaught').forEach(el => {
    el.addEventListener('click', () => {
      const rows = gameData.settings.catchFilter?.rows;
      const r = rows && rows[el.dataset.row];
      if (!r || r.action !== 'catch') return; // 非捕捉行：等级/未捕获不生效，禁止点亮
      r.uncaughtOnly = !r.uncaughtOnly;
      renderSettings(container, gameData.settings);
      saveGame();
    });
  });
  // 捕捉条件表格：各行等级范围（野生等级 1~20）。实时过滤输入（只留数字、最多 2 位、超 20 截断），change 时落库
  cfBox?.querySelectorAll('.cf-lv-input').forEach(el => {
    const rows = gameData.settings.catchFilter?.rows;
    const r = rows && rows[el.dataset.row];
    el.addEventListener('input', () => {
      let v = el.value.replace(/\D/g, '').slice(0, 2);
      if (v !== '' && Number(v) > 20) v = '20';
      if (v === '0') v = ''; // 野生等级 1~20，不允许输入 0（0 仅作为清空=不限）
      el.value = v;
    });
    el.addEventListener('change', () => {
      if (!r) return;
      const isMin = el.dataset.lv === 'min';
      const lo = r.levelMin || 1;   // 0=不限，等效最低 1
      const hi = r.levelMax || 20;  // 0=不限，等效最高 20
      let v = Number(el.value) || 0;
      if (v === 0) v = isMin ? lo : hi; // 清空不允许空白：最低回落 1、最高回落 20
      if (isMin) {
        if (v > hi) { r.levelMin = hi; r.levelMax = v; } // 最低超过最高 → 两者换位
        else r.levelMin = v;
      } else {
        if (v < lo) { r.levelMax = lo; r.levelMin = v; } // 最高低于最低 → 两者换位
        else r.levelMax = v;
      }
      saveGame();
      // 换位会改动对端值，统一回写两个输入框显示（保证不空白）
      cfBox.querySelectorAll(`.cf-lv-input[data-row="${el.dataset.row}"]`).forEach(i => {
        i.value = (i.dataset.lv === 'min' ? r.levelMin : r.levelMax) || (i.dataset.lv === 'min' ? 1 : 20);
      });
    });
  });
  // 捕捉条件：恢复默认（全部行复位为 捕捉 / 等级 1~20 / 不勾选未捕获）
  cfBox?.querySelector('#cfReset')?.addEventListener('click', () => {
    const rows = gameData.settings.catchFilter?.rows;
    if (!rows) return;
    for (const key of Object.keys(rows)) {
      rows[key] = { action: 'catch', levelMin: 1, levelMax: 20, uncaughtOnly: false };
    }
    renderSettings(container, gameData.settings);
    saveGame();
  });
  // 补球优先级：球图标拖动排序（左高右低），点按切换启用/停用。
  // 和手机 App 图标同一套做法：超过阈值才起拖，原位留淡影、幽灵图标跟手；监听挂 document
  // （卡片会就地挪位，挂在卡片上或用 pointer capture 都会在第一次换位后丢事件）
  const orderList = container.querySelector('#refillOrderList');
  if (orderList) {
    const commitOrder = () => {
      gameData.settings.autoRefillOrder = [...orderList.querySelectorAll('.refill-order-item')].map(el => el.dataset.ball);
      saveGame();
    };
    // 幽灵挂到掌机 console 上：和 viewportToLogic 用的是同一套机身逻辑坐标，缩放/居中都不影响
    const host = document.querySelector('.console') || container.closest('.screen') || document.body;
    let drag = null;

    // 指针（屏幕坐标）→ 掌机内的逻辑坐标：先 viewportToLogic，再减掌机自身的（已被换算成逻辑值的）左上角。
    // 手机端整机是 transform 缩放，直接拿 clientX 相减会差一个缩放倍率，幽灵就跑到手指很远的地方
    const toConsole = (x, y, cRect) => {
      const p = viewportToLogic(x, y);
      return { x: p.x - cRect.left, y: p.y - cRect.top };
    };
    const lift = (el, x, y) => {
      const cRect = host.getBoundingClientRect();
      const ghost = document.createElement('img');
      ghost.className = 'refill-drag-ghost';
      ghost.src = itemIconSrc(el.dataset.ball);
      ghost.alt = '';
      ghost.draggable = false;
      const lp = toConsole(x, y, cRect);
      ghost.style.left = lp.x + 'px';
      ghost.style.top = lp.y + 'px';
      host.appendChild(ghost);
      el.classList.add('dragging');
      return { ghost, cRect };
    };
    const place = (x) => {
      // 按指针位置找插入点：第一张「中心在指针右侧」的卡就把自己插到它前面，都没有就放最后
      const el = drag.el;
      const others = [...orderList.querySelectorAll('.refill-order-item')].filter(c => c !== el);
      let beforeEl = null;
      for (const c of others) {
        const r = c.getBoundingClientRect();
        if (x < r.left + r.width / 2) { beforeEl = c; break; }
      }
      if (beforeEl !== el.nextSibling) orderList.insertBefore(el, beforeEl);
    };
    const onMove = (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      // 鼠标在窗口外松开时收不到 pointerup：这里按"键已抬起"兜底收尾，别把拖拽状态卡死
      if (e.pointerType === 'mouse' && e.buttons === 0) { endDrag(e); return; }
      if (!drag.moved) {
        if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return; // 6px 阈值：轻点不算拖
        drag.moved = true;
        const lifted = lift(drag.el, e.clientX, e.clientY);
        drag.ghost = lifted.ghost;
        drag.cRect = lifted.cRect;
      }
      // 指针是屏幕坐标；掌机内的 rect 被 main.js 整体换算成了机身逻辑坐标，
      // 两边先拉到同一套再比，手机端整机缩放时插入点才不会算错
      const lp = toConsole(e.clientX, e.clientY, drag.cRect);
      drag.ghost.style.left = lp.x + 'px';
      drag.ghost.style.top = lp.y + 'px';
      place(viewportToLogic(e.clientX, e.clientY).x);
    };
    const endDrag = (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const st = drag;
      drag = null;
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', endDrag);
      document.removeEventListener('pointercancel', cancelDrag);
      st.el.classList.remove('dragging');
      if (st.ghost) st.ghost.remove();
      if (st.moved) commitOrder();
      else toggleAutoRefillBall(st.el.dataset.ball); // 没挪动：当点按处理，切换该球是否自动补
    };
    const cancelDrag = (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const st = drag;
      drag = null;
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', endDrag);
      document.removeEventListener('pointercancel', cancelDrag);
      st.el.classList.remove('dragging');
      if (st.ghost) st.ghost.remove();
      if (st.moved) commitOrder();
    };
    orderList.querySelectorAll('.refill-order-item').forEach(el => {
      el.addEventListener('pointerdown', (e) => {
        if (e.button != null && e.button !== 0) return;
        if (drag) return; // 上一次没收到 pointerup：别叠第二次
        drag = { el, pid: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, hostRect: null };
        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', endDrag);
        document.addEventListener('pointercancel', cancelDrag);
      });
    });
  }
  // GitHub 仓库 / 官网链接：Tauri 下用 opener 插件在系统浏览器打开
  const openLink = (e, url) => {
    e.preventDefault();
    if (window.__POKEIDLE_MOBILE__?.openExternal) window.__POKEIDLE_MOBILE__.openExternal(url);
    else if (window.__TAURI__?.opener?.openUrl) window.__TAURI__.opener.openUrl(url);
    else window.open(url, '_blank');
  };
  container.querySelector('#githubLink')?.addEventListener('click', (e) => openLink(e, 'https://github.com/ZTMYO/PokeIdle'));
  container.querySelector('#siteLink')?.addEventListener('click', (e) => openLink(e, 'https://pokeidle.shiliu.space'));
  // 版本号来自 build-info.js；热更只换资源不动版本号，所以状态用一个小圆点表示
  const paintVersion = () => {
    const el = container.querySelector('#settingsVersion');
    if (!el) return;
    const base = `v${APP_VERSION}`;
    const meta = hotMeta();
    const pending = meta ? (meta.pending || 0) : 0;   // 还没更上的资源数
    const behind = hasUpdate() || pending > 0;        // 有新版本，或有资源没更上
    const dot = meta ? `<span class="settings-ver-dot ${behind ? 'hot' : 'ok'}" `
      + `title="${behind ? '有可更新的内容' : '已是最新版本'}"></span>` : '';
    el.innerHTML = `<span class="settings-ver-text">${base}</span>${dot}`;
  };
  paintVersion();
  // 上次存档时间：停留期间每秒刷新这一行文字，离开设置页自动停表（不重建整页）
  const paintSaveTime = () => {
    const el = container.querySelector('#saveTimeHint');
    if (!el) return;
    paintVersion(); // 版本号与（可更新）提示一起跟着刷新
    const t = gameData?.stats?.lastSaveTime || 0;
    if (!t) { el.textContent = '还没有存档记录'; return; }
    const sec = Math.max(0, Math.round((Date.now() - t) / 1000));
    const rel = sec < 10 ? '刚刚' : sec < 60 ? `${sec} 秒前` : sec < 3600 ? `${Math.floor(sec / 60)} 分钟前` : `${Math.floor(sec / 3600)} 小时前`;
    el.textContent = `上次存档：${rel}`;
  };
  paintSaveTime();
  if (renderSettings._saveTimer) clearInterval(renderSettings._saveTimer);
  renderSettings._saveTimer = setInterval(() => {
    if ($('settingsView')?.style.display === 'none') {
      clearInterval(renderSettings._saveTimer);
      renderSettings._saveTimer = null;
      return;
    }
    paintSaveTime();
  }, 1000);
  // 版权声明 / 赞助者鸣谢：跳转独立列表页
  container.querySelector('#sponsorBtn')?.addEventListener('click', () => showSponsorView());
  container.querySelector('#declarationBtn')?.addEventListener('click', () => showDeclarationView());
}

// 重置存档：清空本地存档并开新档
export async function resetSave() {
  window.__resettingSave = true;
  try { localStorage.removeItem('pokemon_idle_save'); } catch (_) { }
  try { localStorage.removeItem('pokemon_idle_road'); } catch (_) { }
  try { localStorage.removeItem('pokemon_idle_session'); } catch (_) { }
  setGameData(getDefaultSave());
  ensureGpsState();
  await flushSave();
  location.reload();
}

// 确保设置存在（旧存档可能缺 settings 或 autoCatchBalls）
function ensureSettings() {
  if (!gameData.settings) gameData.settings = { autoCatch: false, autoFlee: false, windowPinned: false, shinyStop: false, legendStop: false, autoBuffHoney: false, autoBuffCharm: false, gender: 'brendan' };
  if (!gameData.settings.autoCatchBalls) gameData.settings.autoCatchBalls = { ...AUTO_CATCH_BALLS_DEFAULT };
  if (gameData.settings.autoRefill == null) gameData.settings.autoRefill = false;
  if (gameData.settings.autoRefillHoney == null) gameData.settings.autoRefillHoney = false; // 自动补甜甜蜜（补货，不负责使用）
  if (gameData.settings.autoRefillCharm == null) gameData.settings.autoRefillCharm = false; // 自动补闪耀护符
  if (gameData.settings.shinyLegendMasterBall == null) gameData.settings.shinyLegendMasterBall = false; // 闪光 / 神兽使用大师球（默认关）
  if (gameData.settings.variantMasterBall == null) gameData.settings.variantMasterBall = false; // 特效使用大师球（默认关）
  if (!gameData.settings.autoRefillBalls) gameData.settings.autoRefillBalls = { 'poke-ball': true, 'ultra-ball': false, 'master-ball': false };
  if (!Array.isArray(gameData.settings.autoRefillOrder) || gameData.settings.autoRefillOrder.length !== 3) {
    gameData.settings.autoRefillOrder = ['poke-ball', 'ultra-ball', 'master-ball']; // 默认便宜优先
  }
  if (!gameData.settings.catchFilter) gameData.settings.catchFilter = {};
  // 旧档迁移：扁平三态（normal/shiny/legend + levelMin/Max + uncaughtOnly）→ 四行表格 rows
  if (!gameData.settings.catchFilter.rows) {
    const f = gameData.settings.catchFilter;
    const clampLv = v => Math.max(0, Math.min(20, Number(v) || 0)); // 野生等级上限 20，0 表示不限制
    const mk = action => ({ action: action || 'catch', levelMin: 1, levelMax: 20, uncaughtOnly: false }); // 默认最低 1（野生最低等级）、最高 20（野生上限，等效不限制）
    gameData.settings.catchFilter = {
      rows: {
        normal: { action: f.normal == null ? 'catch' : f.normal, levelMin: clampLv(f.levelMin), levelMax: clampLv(f.levelMax), uncaughtOnly: !!f.uncaughtOnly },
        normalShiny: mk(f.shiny),
        legend: mk(f.legend),
        legendShiny: mk(f.shiny),
      },
    };
  }
  // 各行字段兜底 + 等级收敛
  for (const k of ['twist', 'normal', 'normalShiny', 'legend', 'legendShiny', 'bounty']) {
    const r = gameData.settings.catchFilter.rows[k] = gameData.settings.catchFilter.rows[k] || { action: 'catch', levelMin: 1, levelMax: 20, uncaughtOnly: false };
    if (!['catch', 'stop', 'flee'].includes(r.action)) r.action = 'catch';
    r.levelMin = Math.max(0, Math.min(20, Number(r.levelMin) || 0));
    r.levelMax = Math.max(0, Math.min(20, Number(r.levelMax) || 0));
    r.uncaughtOnly = !!r.uncaughtOnly;
  }
  if (gameData.settings.windowScale == null) gameData.settings.windowScale = 2; // 默认 2 倍（1 倍物理窗口偏小）
  if (gameData.settings.musicVolume == null) gameData.settings.musicVolume = 0.6;
  if (gameData.settings.musicEnabled == null) gameData.settings.musicEnabled = true;
  if (gameData.settings.sfxEnabled == null) gameData.settings.sfxEnabled = true;
  if (gameData.settings.backgroundService == null) gameData.settings.backgroundService = false;
  if (gameData.settings.darkMode == null) gameData.settings.darkMode = false; // 夜间模式（默认关闭）
  if (gameData.settings.powerSave == null) gameData.settings.powerSave = false; // 省电模式（默认关闭）
  if (gameData.settings.idleBackground == null) gameData.settings.idleBackground = false; // 挂机页视差背景（默认关闭）
  if (gameData.settings.idleBackgroundTime == null) gameData.settings.idleBackgroundTime = 'auto'; // 背景时段（默认跟随系统时间）
  if (gameData.settings.idleBackgroundScene == null) gameData.settings.idleBackgroundScene = 'random'; // 背景场景（默认随机）
  if (gameData.settings.seeThroughEncounter == null) gameData.settings.seeThroughEncounter = false; // 遭遇页透出挂机背景
}

// 夜间模式开关：立即应用到根元素 data-theme（样式层已定义深色变量覆盖），并持久化
export function toggleDarkMode() {
  ensureSettings();
  gameData.settings.darkMode = !gameData.settings.darkMode;
  document.documentElement.dataset.theme = gameData.settings.darkMode ? 'dark' : 'light';
  applyWindowBg();
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
}

// 背景时段：auto 跟随系统时间，其余强制某一档（日出日落都归黄昏档）
export function setIdleBackgroundTime(v) {
  ensureSettings();
  gameData.settings.idleBackgroundTime = ['auto', 'day', 'twilight', 'dusk', 'night', 'deepnight'].includes(v) ? v : 'auto';
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
}
// 遭遇页透出挂机背景：半透明挡住挂机页，背景继续可见
export function toggleSeeThroughEncounter() {
  ensureSettings();
  gameData.settings.seeThroughEncounter = gameData.settings.seeThroughEncounter !== true;
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
}
// 背景场景：random 在进出遭遇时随机换；forest/town 固定一套
export function setIdleBackgroundScene(v) {
  ensureSettings();
  gameData.settings.idleBackgroundScene = ['random', 'forest', 'town', 'beach'].includes(v) ? v : 'random';
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
}
// 挂机背景：只影响挂机页的视差天空，关掉后回到原来的纯色底
export function toggleIdleBackground() {
  ensureSettings();
  const on = gameData.settings.idleBackground !== true;
  gameData.settings.idleBackground = on;
  // 打开时才初始化背景（关闭时连素材都不解码）
  window.dispatchEvent(new CustomEvent('idle-bg-changed'));
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
}
// 省电模式：限制场景刷新并停掉循环动画，不改动游戏逻辑
export function togglePowerSave() {
  ensureSettings();
  gameData.settings.powerSave = !gameData.settings.powerSave;
  document.documentElement.classList.toggle('power-save', !!gameData.settings.powerSave);
  window.dispatchEvent(new CustomEvent('power-save-changed'));
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
}
// 对战无动画：精灵不做行动/受击/退场动作，招式与场地特效全部跳过，只保留文字播报与血条数值
export function toggleBattleNoAnim() {
  ensureSettings();
  gameData.settings.battleNoAnim = gameData.settings.battleNoAnim !== true;
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
  // 战斗可能正挂在后台：立刻同步到已渲染的战斗页（不改战斗逻辑，只切换表现）
  import('./battle-view.js').then(m => m.applyBattleNoAnim()).catch(() => {});
}

// 双屏开关（桌面「双屏模式」/ 手机「手游模式」）：两套布局的视图归属/导航栈完全不同，写档后直接重启界面
export async function toggleUiMode() {
  ensureSettings();
  const next = getUiMode() === 'classic' ? (isMobilePlatform() ? 'mobile' : 'dual') : 'classic';
  gameData.settings.uiMode = next;
  applyUiMode(next);
  await saveGame();
  location.reload();
}

// 音乐总开关：关闭时暂停所有背景音乐（地区曲/覆盖曲），音效不受影响；重开恢复播放
export function toggleMusicEnabled() {
  ensureSettings();
  gameData.settings.musicEnabled = !(gameData.settings.musicEnabled !== false);
  setMusicEnabled(gameData.settings.musicEnabled);
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
}

// 后台常驻：手动开关；起服务失败就不改状态（别看着是开的其实没生效）
async function toggleBackgroundService() {
  ensureSettings();
  const on = !gameData.settings.backgroundService;
  const mob = window.__POKEIDLE_MOBILE__;
  if (on) {
    try { await mob?.foregroundStart?.(); } catch (e) { console.error('[后台常驻] 开启失败:', e); flashSaveHint('开启失败，请稍后再试'); return; }
  } else {
    try { await mob?.foregroundStop?.(); } catch (_) { }
  }
  gameData.settings.backgroundService = on;
  renderSettings($('settingsContent'), gameData.settings);
  saveGame();
}

// 音效开关：独立于音乐，只控制短促效果音（闪光登场、麻将/21点等）
function toggleSfxEnabled() {
  ensureSettings();
  gameData.settings.sfxEnabled = !(gameData.settings.sfxEnabled !== false);
  setSfxEnabled(gameData.settings.sfxEnabled);
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
}

// 音乐音量：滑条实时调节（0 ~ 100%）
function setMusicVolume(v) {
  ensureSettings();
  v = Math.max(0, Math.min(1, Number(v) || 0));
  gameData.settings.musicVolume = v;
  setVolume(v);
  saveGame();
}

export function toggleAutoBuffHoney() {
  ensureSettings();
  gameData.settings.autoBuffHoney = !gameData.settings.autoBuffHoney;
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
  // 刚开启且闲置中，立即使用一个（自己库存里的，不负责补货）；骑行中用不上 → 下车再续
  if (gameData.settings.autoBuffHoney && phase === 'idle' && !honeyBuffActive && !charmBuffActive) {
    useBuffNowOrDefer('sweet-honey');
  }
}

// 自动补货开关：只把背包补上，要不要自动用掉看「自动使用增益道具」
export function toggleAutoRefillHoney() {
  ensureSettings();
  gameData.settings.autoRefillHoney = !gameData.settings.autoRefillHoney;
  renderSettings($('settingsContent'), gameData.settings);
  if (gameData.settings.autoRefillHoney) refillBuffIfEmpty('sweet-honey');
  saveGame();
}

export function toggleAutoRefillCharm() {
  ensureSettings();
  gameData.settings.autoRefillCharm = !gameData.settings.autoRefillCharm;
  renderSettings($('settingsContent'), gameData.settings);
  if (gameData.settings.autoRefillCharm) refillBuffIfEmpty('shiny-charm');
  saveGame();
}

export function toggleAutoBuffCharm() {
  ensureSettings();
  gameData.settings.autoBuffCharm = !gameData.settings.autoBuffCharm;
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
  // 刚开启且闲置中，立即使用一个（自己库存里的，不负责补货；甜甜蜜生效期间不叠加护符）；骑行中用不上 → 下车再续
  if (gameData.settings.autoBuffCharm && phase === 'idle' && !charmBuffActive && !honeyBuffActive) {
    useBuffNowOrDefer('shiny-charm');
  }
}

// 闪光 / 神兽使用大师球：勾选后遇到闪光优先用大师球，同时把大师球留给闪光/神兽（普通遭遇不再拿它兜底）；
// 神兽无论勾不勾都优先用大师球（老规矩）
function toggleShinyLegendMasterBall() {
  ensureSettings();
  gameData.settings.shinyLegendMasterBall = !gameData.settings.shinyLegendMasterBall;
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
}

// 外观特效(RGB/污染)使用大师球：勾选后时空扭曲的特效宝可梦优先用大师球（与闪光选项并存）
function toggleVariantMasterBall() {
  ensureSettings();
  gameData.settings.variantMasterBall = !gameData.settings.variantMasterBall;
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
}

export function toggleAutoCatch() {
  ensureSettings();
  gameData.settings.autoCatch = !gameData.settings.autoCatch;
  if (gameData.settings.autoCatch) {
    gameData.settings.autoFlee = false;
    stopAutoFleeTimer(); // 关闭佛系倒计时
  }
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
  updateStats(); // 立即刷新底部状态栏（自动模式文字显示/隐藏）
  // 若当前正在遇敌且刚开启了自动捕捉：仅在游戏页立即接管。
  // 非游戏页（设置页等）下 encounterView 隐藏，丢球动画取不到真实尺寸会错位，
  // 交给切回游戏页时的 showView 统一接管
  if (gameData.settings.autoCatch && phase === 'encounter' && currentEncounter && isOnGameView()) {
    autoCatch();
  }
}

export function toggleAutoFlee() {
  ensureSettings();
  gameData.settings.autoFlee = !gameData.settings.autoFlee;
  if (gameData.settings.autoFlee) gameData.settings.autoCatch = false;
  else stopAutoFleeTimer(); // 关闭佛系：立即停止逃跑倒计时并隐藏进度条
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
  updateStats(); // 立即刷新底部状态栏（佛系文字显示/隐藏）
  // 若当前正在遇敌且刚开启了佛系模式，启动倒计时
  if (gameData.settings.autoFlee && phase === 'encounter' && currentEncounter) {
    stopAutoFleeTimer(); // 先清旧计时
    startAutoFleeTimer();
  }
}

function toggleWindowPinned() {
  ensureSettings();
  gameData.settings.windowPinned = !gameData.settings.windowPinned;
  const pinned = gameData.settings.windowPinned;
  // 调用 Tauri API 固定/取消固定窗口
  if (window.__TAURI__?.core?.invoke) {
    window.__TAURI__.core.invoke('set_window_pinned', { pinned }).catch(() => { });
    try {
      const tw = window.__TAURI__?.window;
      if (tw?.getCurrentWindow) tw.getCurrentWindow().setAlwaysOnTop(pinned);
      else if (tw?.appWindow?.setAlwaysOnTop) tw.appWindow.setAlwaysOnTop(pinned);
    } catch (_) { }
  }
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
}

// 战斗音乐开关：关闭后战斗保持地区曲
function toggleBattleMusic() {
  ensureSettings();
  gameData.settings.battleMusic = !(gameData.settings.battleMusic !== false);
  setBattleMusic(gameData.settings.battleMusic);
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
  // 战斗中即时生效：开启切入战斗曲，关闭恢复地区曲
  if (phase === 'encounter') {
    if (gameData.settings.battleMusic) playBattle();
    else endBattle();
  }
}

export function toggleAutoCatchBall(ballType) {
  ensureSettings();
  gameData.settings.autoCatchBalls[ballType] = !(gameData.settings.autoCatchBalls[ballType] !== false);
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
  updateStats(); // 立即刷新「自动捕捉中/自动逃跑中」文字
}

// 自动补球总开关
export function toggleAutoRefill() {
  ensureSettings();
  gameData.settings.autoRefill = !gameData.settings.autoRefill;
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
}

// 自动补球：勾选指定球种（勾选的球数量为 0 时自动用糖果补 1 个）
export function toggleAutoRefillBall(ballType) {
  ensureSettings();
  gameData.settings.autoRefillBalls[ballType] = !(gameData.settings.autoRefillBalls[ballType] !== false);
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
}

export function toggleGender(g) {
  ensureSettings();
  gameData.settings.gender = g;
  const container = $('settingsContent');
  renderSettings(container, gameData.settings);
  saveGame();
  // 立即刷新角色画面：走路/跑步/骑车/捡道具 + 遇敌页丢球背影；钓鱼中恢复钓鱼画面
  applyCharSprites();
  if (_fishing) {
    import('./fishing.js').then(m => m.applyFishingVisual());
  }
}

// ===== 教程视图 =====
// 左侧导航列表 + 右侧详情文案（数值实时引用 config，随配置变动保持同步）

// 渲染数据表：表头数组 + 行数组（每行与表头同列数），带边框表格（数据驱动）
// widths 可选：每列宽度数组（数字=px，字符串按原样，如 '28%'/'auto'），缺省列按 fixed 布局平分剩余
// 单元格可传 { html, rowspan } 做纵向合并；传 null 表示该格已被上方合并覆盖，不输出
function tutorialTable(rows, headers, widths) {
  const head = headers.map((h, i) =>
    `<th${widths ? ` style="width:${typeof widths[i] === 'number' ? widths[i] + 'px' : widths[i]}"` : ''}>${h}</th>`).join('');
  const body = rows.map(row => `<tr>${row.map(c => {
    if (c === null) return '';
    if (typeof c === 'object') return `<td${c.rowspan > 1 ? ` rowspan="${c.rowspan}"` : ''}>${c.html}</td>`;
    return `<td>${c}</td>`;
  }).join('')}</tr>`).join('');
  return `<table class="tutorial-table"><tr>${head}</tr>${body}</table>`;
}

// 随从九组增益表（主增益幅度固定、副增益按稀有度区间写；文案与结算页共用 config 里的表）
const FOLLOWER_SUB_RANGE = `${Math.round(FOLLOWER_TIER_BOOST.N * 100)}~${Math.round(FOLLOWER_TIER_BOOST.UR * 100)}`;
const FOLLOWER_TUTORIAL_ROWS = [
  ['飞行、妖精', 'bike'], ['水', 'fishing'], ['草、虫', 'berry'], ['地面、岩石、钢', 'itemdrop'],
  ['格斗、恶', 'battleexp'], ['一般、幽灵', 'catch'], ['电、冰', 'flee'], ['龙、火', 'hatch'],
  ['毒、超能', 'trade'],
].flatMap(([types, g]) => {
  const e = FOLLOWER_EFFECTS[g];
  const gain = `主：[${e.tag}] ${e.main}<br>副：[${e.subTag}] ${e.sub(FOLLOWER_SUB_RANGE)}`;
  // 属性一行一个、增益列纵向合并：避免「甲、乙」连排后换行参差
  const list = types.split('、');
  return list.map((t, i) => [t, i === 0 ? { html: gain, rowspan: list.length } : null]);
});

// 道具掉落：按稀有度从低到高（常见→稀有）排序，配置变化自动同步（单位秒，1/X 秒掉落一个）
const ITEM_DROP_ROWS = Object.entries(ITEM_RATES)
  .sort((a, b) => b[1] - a[1])
  .map(([k, rate]) => [ITEM_NAMES[k], `<b>1/${Math.round(1 / rate)}</b>`]);

// 钓鱼收获道具的概率：按 ITEM_RATES 权重占比计算，配置变化自动同步。
// 小概率保留两位小数——直接取整会得到一串 0%
const FISH_ITEM_ROWS = (() => {
  const total = Object.values(ITEM_RATES).reduce((a, b) => a + b, 0);
  return Object.entries(ITEM_RATES)
    .sort((a, b) => b[1] - a[1])
    .map(([k, rate]) => {
      const pct = (rate / total) * 100;
      return [ITEM_NAMES[k], `<b>${pct >= 1 ? Math.round(pct) : pct.toFixed(2)}</b>%`];
    });
})();

// 极稀有（稀有度≈1）出现权重相对无 buff 的倍率（公式与 items.js pickWeightedPokemon 一致）
function rarityWeightBoost(boost) {
  const penalty = Math.max(0.2, 0.8 - boost * 0.5);
  return ((1 - penalty) / 0.2).toFixed(2);
}

const TUTORIAL_SECTIONS = [
  {
    title: '序章',
    html: `<p>你是在丰缘长大的训练家，早已帮助小田卷博士完成了丰缘地区的图鉴，身经百战，是这片地区公认的冠军级训练家。</p>`
      + `<p>然而世界远比丰缘辽阔——如今九大地区（关都、城都、丰缘、神奥、合众、卡洛斯、阿罗拉、伽勒尔、帕底亚）早已打通陆路，各地的宝可梦正等着被收录进更完整的图鉴。</p>`
      + `<p>出发之前，小田卷博士将一部<b>手机</b>交到你手中，里面的应用足以支撑一场全新的旅行。</p>`
      + `<p>你背起行囊再次出发。前方的每一条道路、每一次遭遇，都将写下属于你的冒险故事。</p>`,
  },
  {
    title: '目标',
    html: `<p>挂机收集道具，捕捉宝可梦，完成全图鉴！</p>`
  },
  {
    title: '手机',
    html: `<p>点击<b>手机</b>按钮进入，应用都摆在桌面上，也能看到当前系统时间。科学的力量真伟大！</p>`
      + `<p>应用多了会自动分页，滚动滚轮或点击底部圆点可以翻页。</p>`
      + `<p><b>长按</b>桌面上的任意图标可以整理桌面：拖动换位置、拖到一起合成<b>合集</b>。</p>`
      + `<p>时间下面是<b>音乐栏</b>，点它进<b>音乐</b>页，可以点播BGM。</p>`
  },
  {
    title: '道具',
    html: `<p>挂机时主角会拾取到道具，稀有度从低到高如下：</p>` + tutorialTable(ITEM_DROP_ROWS, ['道具', '概率（秒/个）'], [52, 'auto'])
      + `<p>拾取<b>糖果</b>时还有概率一次获得更多：×2、×5、×50 甚至一次 <b>×100</b> 颗。</p>`
      + `<p><b>球</b>（精灵球 / 高级球 / 大师球）与<b>增益</b>（甜甜蜜 / 闪耀护符）：挂机拾取、商店兑换、NPC 对战掉落。</p>`
      + `<p><b>老虎机</b>也能转出树果、糖果、游戏币、球、神秘蛋和补给箱消耗品（详见「<b>老虎机</b>」章节）。</p>`
      + `<p><b>神秘蛋</b>挂机也能捡到；<b>自行车</b>离开自行车道时获得；两者都能在商店兑换。</p>`
      + `<p><b>糖果</b>是货币，<b>经验糖果</b>累计放生一定宝可梦或对战获胜后获得，给宝可梦加经验，<b>招式机</b>在商店兑换，永久解锁招式，<b>树果</b>来自农场——详见对应章节。</p>`
      + `<p><b>进化道具</b>、<b>薄荷</b>、<b>王冠</b>与<b>虹色之羽</b>不能在路上拾取，只有这几条渠道：</p>`
      + tutorialTable([
        ['商店', '每天一批，每件限买 1 个'],
        ['悬赏', '中档给常见，高阶给稀有'],
        ['派遣', '时长越长给的概率越高'],
        ['钓鱼', '钓到道具时有概率给 1 件'],
        ['对战', '战胜NPC后有概率掉落'],
      ], ['渠道', '给什么'], [32, 'auto'])
      + `<p><b>经验糖果</b>、<b>薄荷</b>、<b>王冠</b>都是对单只宝可梦使用，入口在<b>手机→宝可梦</b>点开某只的详情页，点对应字段打开面板；<b>经验糖果</b>与<b>王冠</b>可在背包第二页使用：</p>`
      + tutorialTable([
        ['经验糖果', '点<b>等级</b>行；也可在底部背包直接点经验糖果，再挑一只宝可梦'],
        ['薄荷', '点<b>性格</b>行，换成对应薄荷的性格'],
        ['王冠', '点<b>个体值</b>标题，把选中的维度练到 31；也可在背包第二页点王冠，挑一只宝可梦后直接打开面板'],
      ], ['道具', '使用入口'], [56, 'auto'])
      + `<p><b>虹色之羽</b>只对污染宝可梦使用：在背包第二页点它，只列出污染个体，选中后净化成炫彩；保留闪光、个体和性格。</p>`
      + `<b>道具盒</b>里能查看持有数与来源，王冠和虹色之羽归「基础」；大多数道具都可在<b>商店</b>出售。</p>`,
  },
  {
    title: '遭遇',
    html: `<p>每隔 <b>${Math.round(ENCOUNTER_MIN / 60)}~${Math.round(ENCOUNTER_MAX / 60)}</b> 分钟遇到一只<b>当前地区</b>的野生宝可梦。</p>`
      + `<p>当前地区看脚下路段：每条地区间道路分成两段固定编号，各自属于一端的地区，和行进方向无关（13号道路固定算丰缘）。</p>`
      + `<p>野生宝可梦的等级在<b> ${1}~${WILD_LEVEL_MAX} 级</b>之间。</p>`
      + `<p>每个地区每天还有限定的<b>神兽</b>可以遭遇：遇敌时约 <b>1/${Math.round(1 / LEGEND_ENCOUNTER_RATE)}</b> 的概率直接遇到，甜甜蜜 / 闪耀护符生效期间约 <b>1/${Math.round(1 / LEGEND_ENCOUNTER_RATE_BUFF)}</b>，等级固定 <b>${LEGEND_LEVEL}级</b>。</p>`
      + `<p>保底 <b>${LEGEND_PITY}</b> 次遭遇出神兽：只累计<b>普通道路遇敌</b>（大量出没 / 时空扭曲 / 钓鱼的遭遇不算），且只保证<b>遇到</b>，不保证捕获。</p>`
  },
  {
    title: '捕捉',
    html: `<p>丢出精灵球进行捕捉，不同球种捕获率：</p>`
      + tutorialTable([
        ['精灵球', `<b>${CATCH_RATES['poke-ball'] * 100}</b>%`],
        ['高级球', `<b>${CATCH_RATES['ultra-ball'] * 100}</b>%`],
        ['大师球', `<b>${CATCH_RATES['master-ball'] * 100}</b>%`],
      ], ['球种', '捕获率'], [48, 'auto'])
      + `<p>捕获率 = 球种基础率 × 宝可梦捕获率 × 丢球加成。高级球还额外附加 <b>${(ULTRA_BALL_ADD * 100)}%</b> 绝对捕获率，对捕获率低的<b>稀有/神兽</b>增幅更明显，抓神兽建议用高级球。</p>`
      + `<p>每一次捕捉失败后宝可梦都有概率<b>挣脱逃跑</b>（首球 <b>${FLEE_CHANCE * 100}</b>%，每多丢一球 <b>+${FLEE_CHANCE_INC * 100}</b>%，上限 <b>${FLEE_CHANCE_MAX * 100}</b>%）。</p>`
      + `<p>当逃跑率达到上限后，每多丢一球捕获率 <b>+${Math.round(CATCH_BONUS_INC * 100)}</b>%，无上限。</p>`
      + `<p>也可主动点击"逃跑"按钮逃离宝可梦。</p>`,
  },
  {
    title: '闪光',
    html: `<p><b>闪光宝可梦</b>是稀有变种（配色不同），默认出现概率 <b>1/${Math.round(1 / SHINY_CHANCE)}</b>。</p>`
      + `<p>闪光中还有 <b>1/${Math.round(1 / SQUARE_SHINY_CHANCE)}</b> 的概率是 <b>方闪</b></p>`
      + `<p>捕获后图鉴有特殊标记，并计入闪光统计。</p>`
      + `<p>使用<b>闪耀护符</b>可大幅提升遇闪概率（详见「<b>增益</b>」章节）。</p>`,
  },
  {
    title: '宝可梦难度',
    html: `<p>不同宝可梦基础<b>捕获难度</b>不同（极低~高）。</p>`
      + `<p>每只宝可梦还有<b>稀有度</b>（常见/一般/稀有/罕见/极稀有），由捕获率和种族值总和共同决定，越稀有的宝可梦出现概率越低。</p>`
      + `<p>在甜甜蜜和闪耀护符期间，稀有精灵的出现概率会大幅提升（详见「<b>增益</b>」章节）。</p>`,
  },
  {
    title: '糖果',
    html: `<p><b>糖果</b>是本游戏的唯一货币，通过挂机掉落、钓鱼、完成委托、完成悬赏、对战、成就、派遣、出售道具、老虎机等获得，用于解锁<b>孵蛋器</b>槽位、<b>农场</b>购买种子、解锁<b>派遣</b>格子，也可在<b>商店</b>兑换道具（详见「<b>商店</b>」章节）。</p>`
      + `<p>注意区分道具<b>经验糖果</b>：它不是货币，而是给宝可梦直接加经验的消耗品，主要从 NPC 对战掉落、悬赏中档发放与放生返还的经验池产出（详见「<b>经验糖果</b>」章节）。</p>`
  },
  {
    title: '商店',
    html: `<p>点击<b>商店</b>按钮（或点主界面的糖果数量）进入<b>商店</b>，消耗<b>糖果</b>兑换基础道具。</p>`
      + `<p>点击「兑换」买 1 个，<b>右键</b>可批量购买。</p>`
      + `<p>进入「出售」模式后：道具按<b>基础价的 40%</b> 出售成糖果（<b>大师球 / 闪耀护符 / 经验糖果</b>是固定出售价，不按 40%）；点击卖 1 个，<b>右键</b>可批量出售。</p>`
      + `<p>兑换价格（糖果）：</p>`
      + tutorialTable(Object.entries(CANDY_EXCHANGE).map(([item, cost]) => [ITEM_NAMES[item], `<b>${cost}</b> 糖果`]), ['道具', '价格'], [52, 'auto'])
      + `<p><b>今日招式机</b>：每天上架 <b>${TM_SHOP_DAILY}</b> 个还没有解锁的招式，价格按威力 <b>${TM_PRICE_TIERS[0].price}~${TM_PRICE_TIERS[TM_PRICE_TIERS.length - 1].price}</b> 糖果。</p>`
      + `<p>招式机<b>解锁后永久有效</b>：仓库里能学会这招的宝可梦会直接学会（满 4 招的保留你自己配的，可以在配招页替换）。蛋招式不在这里卖——只有<b>孵蛋</b>得到的宝可梦能学，详见「<b>孵蛋器</b>」章节。</p>`
      + `<p><b>今日道具</b>：出售进化道具、薄荷与王冠，每天换一批，每件限买 1 个。</p>`
  },
  {
    title: '增益',
    html: `<p><b>甜甜蜜</b>与<b>闪耀护符</b>都是 <b>${BUFF_DURATION}</b> 秒增益，使用后主角进入跑步姿态，跑图速度提升。</p>`
      + `<p><b>闪耀护符</b>额外带保底：<b>使用后的下一只遭遇必定闪光</b>，之后这段时间内继续按提升后的概率判定。</p>`
      + `<p>保底只在<b>普通野生遭遇</b>触发；大量出没、时空扭曲、树果方块吸引等玩法有各自的固定闪光率，不吃护符的闪光加成。<b>野遇神兽也不吃</b>：神兽闪光按基础 1/1000 判，护符对它只提高「出神兽」的概率（1/600 → 1/120）。</p>`
      + `<p>骑行中速度以 <b>${ROAD_SPEED_BIKE / ROAD_SPEED_WALK}×</b> 优先，增益的跑步提速不生效（详见「<b>自行车</b>」章节）。</p>`
      + `<p>期间遇敌间隔从普通 <b>${Math.round(ENCOUNTER_MIN / 60)}~${Math.round(ENCOUNTER_MAX / 60)}</b> 分钟缩短到 <b>${BUFF_ENCOUNTER_MIN}~${BUFF_ENCOUNTER_MAX}</b> 秒。</p>`
      + `<p>倒计时只在挂机等待时消耗：野外遭遇与钓鱼期间暂停，<b>NPC 对战期间照常计时</b>（对战随时能进，冻结等于白嫖时长）。</p>`
      + tutorialTable([
        ['生效', `<b>${BUFF_DURATION}</b> 秒`, `<b>${BUFF_DURATION}</b> 秒`],
        ['遇敌', `<b>${BUFF_ENCOUNTER_MIN}~${BUFF_ENCOUNTER_MAX}</b> 秒`, `<b>${BUFF_ENCOUNTER_MIN}~${BUFF_ENCOUNTER_MAX}</b> 秒`],
        ['稀有', `极稀有出现权重 ×<b>${rarityWeightBoost(HONEY_RARITY_BOOST)}</b>`, `极稀有出现权重 ×<b>${rarityWeightBoost(CHARM_RARITY_BOOST)}</b>`],
        ['闪光', '无加成', `<b>${Math.round(CHARM_SHINY_CHANCE * 100)}</b>% 闪光、<b>${Math.round(CHARM_UNCAUGHT_CHANCE * 100)}</b>% 遇到还未解锁的野生宝可梦，其余走普通遇敌`],
        ['钓鱼', `钓到宝可梦概率提升至 <b>${Math.round(FISH_BUFF_POKEMON_CHANCE * 100)}</b>%`, `钓到宝可梦概率提升至 <b>${Math.round(FISH_BUFF_POKEMON_CHANCE * 100)}</b>%，闪光率 <b>${Math.round(CHARM_SHINY_CHANCE * 100)}</b>%`],
      ], ['特性', '甜甜蜜', '闪耀护符'], [32, '40%', 'auto']),
  },
  {
    title: '地区',
    html: `<p>游戏共 <b>${REGION_CYCLE.length}</b> 个地区：${REGION_CYCLE.map(r => `<b>${r}</b>`).join('、')}。</p>`
      + `<p>不同地区遇到的宝可梦各不相同。地区之间的道路会拆成两段固定编号，分别属于这条路的两个端点地区；脚下在哪一段就按哪一段的地区池遇敌，和行进方向无关（例如丰缘↔帕底亚：13号是丰缘侧、14号是帕底亚侧）。</p>`
  },
  {
    title: '导航',
    html: `<p>在<b>手机</b>页面打开<b>导航</b>应用（或点主界面的位置文字）</p>`
      + `<p>可以通过在<b>地图</b>直接点击目的地或点击<b>底部区域</b>在弹出的面板中选则目的地开启导航。</p>`
      + `<p>开启<b>漫游</b>后，没有目的地时会自动沿<b>环国路线</b>（合众→帕底亚→阿罗拉→丰缘→关都→城都→神奥→卡洛斯→伽勒尔→合众…循环）选择下一站。</p>`
      + `<p>到达目的地后导航结束，玩家停留在当前区域（若开启<b>漫游</b>，会自动选择下一站）。</p>`
      + `<p>进度由主角实际移动驱动——跑步更快，遇敌或钓鱼时暂停（详见「<b>钓鱼</b>」章节）。</p>`
      + `<p>道路号 1~28：每两个号是一条相邻地区道路的两半，靠近哪个地区就属于哪个地区，和导航方向无关；例如13号属丰缘、14号属帕底亚。</p>`
      + `<p>导航推进的是<b>所在地区</b>（决定遇敌池、地区悬赏、大量出没事件）；<b>孵蛋</b>与<b>树果方块</b>按<b>行走里程</b>计算，与是否导航<b>无关</b>。</p>`
  },
  {
    title: '事件',
    html: `<p>道路网络上会随机出现两种<b>道路事件</b>：<b>大量出没</b>与<b>时空扭曲</b>，各有独立的事件点。</p>`
      + `<p>在<b>导航</b>页地图上能看到事件点标记，<b>点击即可导航过去</b>。</p>`
      + `<p>事件点是一个<b>点</b>而不是整条路：只有抵达事件点并停下才算进入事件区域，<b>途经该路段不算</b>；到达后（未开启漫游）会<b>自动停在事件点</b>。</p>`
      + `<p><b>大量出没</b>：每隔 <b>${MASS_GEN_MIN}~${MASS_GEN_MAX}</b> 分钟出现一次，<b>锁定该地区的一只宝可梦</b>大量出现（每次 <b>${MASS_COUNT_MIN}~${MASS_COUNT_MAX}</b> 只），闪光率 <b>1/${Math.round(1 / MASS_SHINY_CHANCE)}</b>（不吃闪耀护符加成）。</p>`
      + `<p>事件持续 <b>${MASS_DURATION}</b> 分钟，遭遇完或到期后结束。</p>`
      + `<p><b>时空扭曲</b>：每隔 <b>${TWIST_GEN_MIN}~${TWIST_GEN_MAX}</b> 分钟出现一次，从<b>全地区（排除事件所在地）</b>的宝可梦中随机现身，每次遭遇都不同；<b>超级进化 / 超极巨化</b>这类强化形态<b>不会现身</b>，它们只能靠进化获得。</p>`
      + `<p>时空扭曲的宝可梦<b>个体值保底 ${TWIST_GUARANTEED_IVS}V</b>，闪光率 <b>1/${Math.round(1 / TWIST_SHINY_CHANCE)}</b>（不吃闪耀护符加成），有 <b>${Math.round(TWIST_RGB_CHANCE * 100)}%</b> 概率是 <b>RGB 分离</b>宝可梦、<b>${Math.round(TWIST_POLLUTED_CHANCE * 100)}%</b> 概率是<b>污染宝可梦</b>。</p>`
      + `<p>当这些带特效外观的宝可梦（<b>RGB / 污染 / 炫彩</b>）被<b>派遣</b>探险时，带回的糖果数量提升 <b>${Math.round(DISPATCH_VARIANT_CANDY_BONUS * 100)}%</b>（详见「<b>派遣</b>」章节）。</p>`
      + `<p>污染的宝可梦可以用<b>虹色之羽</b>净化成<b>炫彩</b>；净化保留闪光、个体和性格。</p>`
      + `<p>事件持续 <b>${TWIST_DURATION}</b> 分钟，可遭遇的 <b>${TWIST_COUNT_MIN}</b> 只遭遇完或到期后结束。</p>`
      + `<p>停在事件点上、或导航终点就是事件点时<b>切后台</b>，回来后这段时间会按事件节奏<b>补发</b>事件遭遇；事件打光或到期后，剩余时间回到普通遇敌。</p>`
      + `<p><b>甜甜蜜</b>生效期间会让<b>事件</b>里的下一只出现得更快：<b>大量出没</b> <b>${MASS_SPAWN_HONEY_MIN}~${MASS_SPAWN_HONEY_MAX}</b> 秒（普通 <b>${MASS_SPAWN_MIN}~${MASS_SPAWN_MAX}</b> 秒）、<b>时空扭曲</b> <b>${TWIST_SPAWN_HONEY_MIN}~${TWIST_SPAWN_HONEY_MAX}</b> 秒（普通 <b>${TWIST_SPAWN_MIN}~${TWIST_SPAWN_MAX}</b> 秒）。</p>`,
  },
  {
    title: '场景',
    html: `<p>挂机时场景会自动轮换：每段场景的长度随机生成，结束后切换到下一个随机场景。</p>`
      + `<p>生成下一个场景时，有 <b>${Math.round(ROAD_SPECIAL_CHANCE * 100)}</b>% 的概率是<b>特殊场景</b>（可钓鱼的水域或自行车道，各占一半概率），其余 <b>${Math.round((1 - ROAD_SPECIAL_CHANCE) * 100)}</b>% 为普通场景。</p>`
      + `<p>水域场景有<b>垂钓点</b>（详见「<b>钓鱼</b>」章节）；<b>自行车道</b>自动进入骑行（详见「<b>自行车</b>」章节）。</p>`,
  },
  {
    title: '自行车',
    html: `<p><b>自行车</b>是赶路道具：骑行速度 <b>${ROAD_SPEED_BIKE / ROAD_SPEED_WALK}×</b> 走路，期间<b>不遇敌、不钓鱼、不拾取道具</b>，适合快速跨地区赶路。</p>`
      + `<p><b>获取</b>：随机<b>自行车道</b>骑行，离开路段结束骑行，即可获得<b> 1个 </b>自行车（详见「<b>场景</b>」章节），也可在<b>商店</b>用糖果兑换。</p>`
      + `<p><b>使用</b>：背包<b>滚轮翻到第二页</b>，点击<b>自行车</b>进入<b>导航页</b>；<b>选择骑行目的地后消耗 1 个</b>上车骑行。</p>`
      + `<p><b>放弃骑行</b>：未选目的地时再点背包「自行车」，或在导航页点「<b>退出</b>」结束导航。</p>`
      + `<p><b>自动下车</b>：骑行到<b>导航目的地</b>自动下车；<b>手动结束导航</b>也会直接下车；抵达<b>大量出没 / 时空扭曲</b>事件点自动下车。</p>`
      + `<p><b>骑行中</b>不能改选目的地，只能等到达自动下车、手动下车或退出导航。</p>`
  },
  {
    title: '图鉴',
    html: `<p>在<b>手机</b>页面打开<b>图鉴</b>应用，支持搜索与筛选，点表头可以按该字段排序；</p>`
      + `<p><b>没遇到过的</b>宝可梦名字显示 ？？？且无法查看详情；</p>`
      + `<p><b>遇到过的</b>可以点开查看基础信息与以及相遇日志；</p>`
      + `<p><b>获得宝可梦</b>后解锁其完整图鉴，并解锁种族值条、爱吃的食物以及获取方式等数据。</p>`
      + `<p>右键可以切换到<b>盒子视图</b>，一屏能看更多条目。</p>`
  },
  {
    title: '统计',
    html: `<p>在<b>手机</b>页面打开<b>统计</b>应用可查看冒险数据：<b>欧非评定</b>按最近 500 场遭遇的稀有度与捕获运气综合评价称号，<b>抽卡欧气</b>单独看最近 500 抽的 SR 出货，每日抽奖中奖也按奖等折算计入；</p>`
      + `<p>板块分为：数据总览、冒险进度、消耗统计、农场与合成、地区悬赏、NPC对战、游戏厅战绩、道具累计获得。</p>`
      + `<p>「冒险进度」里的<b>神兽保底 X / ${LEGEND_PITY}</b>是当前软保底进度（只算普通道路遇敌，见「<b>神兽机制说明</b>」）。</p>`
  },
  {
    title: '成就',
    html: `<p>在<b>手机</b>页面打开<b>成就</b>应用领取：每项累计统计达标<b>一级</b>即可领一次糖果。</p>`
      + `<p>等级按 <b>1-2-5</b> 规整序列无限递进，未领的等级会一直累计；<b>集齐类</b>成就（图鉴 / 闪光 / 卡牌 / 随从收藏家）到上限完结，其余成就等级<b>无限</b>。</p>`
  },
  {
    title: '悬赏',
    html: `<p>每个地区每天<b>0</b> 点刷新<b>${BOUNTY_PER_REGION}</b> 条<b>地区悬赏</b>：指定宝可梦来自全国图鉴（可能不在对应地区出没）。</p>`
      + `<p>今日到访过的地区才能看到悬赏内容；仓库中拥有指定宝可梦即可提交，但<b>提交必须到达对应地区</b>。</p>`
      + `<p>奖励按目标的<b>获取成本</b>分三档：容易的给<b>糖果</b>（<b>${BOUNTY_CANDY_MIN}~${BOUNTY_CANDY_MAX}</b> 颗），难一些给 <b>1 件进化道具</b>，再难就改成 <b>1 件稀有道具</b>（含形态专属道具、薄荷、王冠）或 <b>${BOUNTY_COMMON_QTY_MIN}~${BOUNTY_COMMON_QTY_MAX} 件</b>常见道具。</p>`
      + `<p>点击纸飞机图标可将该地区设为<b>导航</b>目的地。</p>`
      + `<p>右键点击提交按钮可选择将该悬赏忽略（再次右键可恢复）。</p>`
  },
  {
    title: '交换',
    html: `<p>在<b>手机</b>页面打开<b>交换</b>应用，NPC 挂出想要的宝可梦与愿意给的宝可梦，有 <b>1/${Math.round(1 / TRADE_SHINY_CHANCE)}</b> 的概率给出闪光宝可梦。</p>`
      + `<p>点击NPC旁边的宝可梦图标可以查看该宝可梦的详细信息。</p>`
      + `<p>NPC 有 <b>${TRADE_LEVEL_CHANCE * 100}</b>% 的概率指定想要的宝可梦<b>等级下限</b>（<b>${TRADE_WANT_LEVEL_MIN}~${TRADE_WANT_LEVEL_MAX}</b> 级）：个体必须达到等级要求才能提交。</p>`
      + `<p>仓库中有符合要求的个体即可与之互换，收到的宝可梦来源记为「<b>交换</b>」；每 <b>${TRADE_REFRESH_MS / 60000}</b> 分钟刷新一波。</p>`
      + `<p>跟随<b>毒 / 超能</b>属性<b>随从</b>时，会<b>强制刷新一波交易</b>让新加成立即生效。</p>`
      + `<p>右键可交换的条目可「<b>忽略</b>」：忽略后随时可右键恢复，仍可正常交换。</p>`,
  },
  {
    title: '宝可梦',
    html: `<p>在<b>手机</b>页面打开<b>宝可梦</b>应用查看宝可梦仓库：每只捕获/孵化的宝可梦都是独立个体。</p>`
      + `<p>每只个体带有随机<b>个体值</b>（HP/攻击/防御/特攻/特防/速度，各 <b>0~31</b>）与随机<b>性格</b>（共 <b>25</b> 种）。</p>`
      + `<p>点进详情可以重命名宝可梦（最多 <b>5</b> 个字），改名后搜索中文可匹配昵称。</p>`
      + `<p><b>个体值</b>那一行右侧的<b>放生</b>按钮可放生该个体（不可恢复），同时返还（<b>${RELEASE_XP_RATE * 100}%</b>）经验（详见「<b>经验糖果</b>」章节）。</p>`
      + `<p>详情页右上角是<b>图鉴</b> / <b>锁定</b> / <b>分享</b>三个按钮：<b>图鉴</b>查看该物种的图鉴；<b>分享</b>可以生成这只宝可梦的详情卡片用于分享；<b>锁定</b>后不会被放生，批量放生列表里也不再出现；交换与地区悬赏的候选里仍会列出它，只是交换 / 提交按钮不可点。</p>`
      + `<p>列表点<b>表头</b>（编号 / 名称 / 等级 / 个体值）可按该列排序：再点一次反向，第三次回到默认的<b>获得时间倒序</b>；排序对当前筛选结果生效，详情页的上一只 / 下一只也按这个顺序走。</p>`
      + `<p>在仓库<b>列表页右键</b>可<b>批量放生</b>：逐行点选，右上角<b>「全选」</b>只选当前筛选结果（锁定个体不参加），确认后统一放生并返还总经验的 <b>${RELEASE_XP_RATE * 100}%</b>。</p>`
      + `<p>右键也可<b>高级筛选</b>，方便批量处理；也可以切换到<b>盒子视图</b>，一屏能看更多个体。</p>`
      + `<p>个体可用来提交地区悬赏——提交后该宝可梦会从仓库中移除（详见「<b>悬赏</b>」章节）。</p>`,
  },
  {
    title: '招式',
    html: `<p>每只宝可梦最多携带 <b>4</b> 招；招式有<b>属性</b>、<b>类别</b>（物理 / 特殊 / 变化）、<b>威力</b>、<b>命中</b>和 <b>PP</b>，伤害按属性克制与本系加成结算（详见「<b>对战</b>」章节）。</p>`
      + `<p>招式有四种来源：<b>等级招式</b>（等级到了就能配）、<b>招式机</b>（在商店兑换解锁，未解锁的配不了）、<b>蛋招式</b>（只有孵蛋得到的宝可梦能学）、<b>继承</b>（进化时从前形态带过来的，详见「<b>进化</b>」章节）。</p>`
  },
  {
    title: '配招',
    html: `<p>在<b>宝可梦</b>仓库的个体详情页配置招式（最多 <b>4</b> 个）：<b>自动</b>按等级搭配；<b>手动</b>进入独立的配招页自由调整。</p>`
      + `<p>点候选招式看详情，把招式拖进空槽即可装备；换招要先点已有招式右侧的 <b>×</b> 移出。</p>`
      + `<p><b>右键</b>候选列表可以排序。</p>`
  },
  {
    title: '配队',
    html: `<p>在<b>手机</b>页面打开<b>配队</b>应用：一共可以保存 <b>6 组</b>队伍，每队最多 <b>${TEAM_MAX}</b> 只。进入后是<b>队伍列表</b>，每张卡片显示成员预览，点名称或笔图标可<b>改名</b>，点卡片进入<b>编辑</b>对应队伍。</p>`
      + `<p><b>设为上场</b>的队伍会用于<b>对战</b>出战与自动配招参考，切换上场队伍无需重新组建阵容。</p>`
      + `<p>编辑队伍时点击<b>空位</b>从仓库选择宝可梦加入；点击<b>已有成员</b>弹出菜单：<b>查看</b>个体详情、<b>替换</b>（从仓库换一只到该位置）、<b>移除</b>（放回仓库）。</p>`
      + `<p><b>拖拽</b>可以对队伍中的宝可梦进行快速排序，拖到<b>底部中间</b>即可移除。底部横条左<b>一键配队</b>、右<b>清空</b>，随时可用。</p>`
      + `<p><b>一键配队</b>：直接挑仓库里（排除训练中）<b>等级最高</b>的 6 只——同一等级有一批时从里面<b>随机入选</b>，入选后的<b>站位顺序也是随机</b>的；队伍<b>未满</b>时<b>保留现有成员</b>，空位用等级最高的补齐。</p>`
      + `<p>入队的宝可梦会从<b>训练</b>、<b>饲育屋</b>中自动撤下，训练/配对中的宝可梦也不能留在任何队伍里（三者<b>互斥</b>）。</p>`,
  },
  {
    title: '训练',
    html: `<p>在<b>手机</b>页面打开<b>训练</b>应用即可进入训练场。</p>`
      + `<p>点场地上的<b>告示牌</b>打开管理面板：共 <b>${TRAIN_SLOTS}</b> 个槽位，点空位去仓库放入一只、再点已有取出。</p>`
      + `<p>挂机自动获得经验 <b>${TRAIN_XP_PER_MIN}</b>/分钟，不消耗糖果；</p>`
      + `<p>训练会消耗<b>饱食度</b>（上限 <b>${TRAIN_SATIETY_MAX}</b>、每分钟降 <b>${TRAIN_SATIETY_DRAIN_PER_MIN}</b>）：降到 <b>${TRAIN_SATIETY_EAT_AT}</b> 时自动吃库存里它爱吃的树果补充 <b>${TRAIN_SATIETY_PER_BERRY}</b> 点，正好回满（<b>图鉴</b>可查爱吃的食物），没存货就会饿到<b>饱食度归零并一直偷懒</b>。</p>`
      + `<p>训练中偶尔会<b>偷懒</b>（约 <b>${Math.round(TRAIN_LAZY.chancePerMin * 100)}</b>%/分钟，暂停 <b>${TRAIN_LAZY.durationMin / 1000 / 60}~${TRAIN_LAZY.durationMax / 1000 / 60}</b> 分钟）；饱食度越低越容易偷懒，饱食度<b>归零</b>时会一直偷懒，直到吃上树果才恢复。</p>`
      + `<p>偷懒的宝可梦会睡觉，点击即可叫醒；</p>`,
  },
  {
    title: '对战',
    html: `<p>在<b>手机</b>页面打开<b>对战</b>应用，向路过的训练家发起挑战（NPC 队伍分<b>普通 / 精英 / 馆主 / 冠军</b>四档，每 <b>${BATTLE_REFRESH_MS / 60000}</b> 分钟刷新一波）。</p>`
      + `<p>各档<b>等级区间固定</b>（普通 <b>Lv${BATTLE_TIER_BAND.novice[0]}~${BATTLE_TIER_BAND.novice[1]}</b>、精英 <b>Lv${BATTLE_TIER_BAND.veteran[0]}~${BATTLE_TIER_BAND.veteran[1]}</b>、馆主 <b>Lv${BATTLE_TIER_BAND.leader[0]}~${BATTLE_TIER_BAND.leader[1]}</b>、冠军 <b>Lv${BATTLE_TIER_BAND.champion[0]}~${BATTLE_TIER_BAND.champion[1]}</b>）。</p>`
      + `<p>战胜后经验只分给<b>上过场且存活</b>的宝可梦，并按<b>等级差</b>结算：打高等级最多 <b>3 倍</b>、打低等级最低 <b>0.2 倍</b>。</p>`
      + `<p>各档胜利都会额外给<b>消耗品</b>（精灵球 → 高级球 / 甜甜蜜 / 神秘蛋，档位越高越好），并且都有概率掉 <b>1 件进化道具</b>、<b>1 颗薄荷</b>或 <b>1 顶王冠</b>——档位越高概率越大、道具越贵，<b>专属强化道具只有冠军档掉</b>。</p>`
      + `<p>战胜后还有概率掉落<b>经验糖果</b>：普通 <b>${EXP_CANDY_DROP.novice * 100}</b>%、精英 <b>${EXP_CANDY_DROP.veteran * 100}</b>%、馆主 <b>${EXP_CANDY_DROP.leader * 100}</b>%、冠军 <b>${EXP_CANDY_DROP.champion * 100}</b>%（详见「<b>经验糖果</b>」章节）。</p>`
      + `<p>挑战失败可<b>再战一次</b>，随时都能重复挑战。</p>`
      + `<p>右键点击底部文字区域可查看实时<b>对战记录</b>。</p>`
      + `<p><b>伤害计算</b>（NPC 对战）：</p>`
      + `<p>伤害 = ⌊( 2×等级÷5 + 2 ) × 招式威力 × 攻击 ÷ 防御 ÷ 50 + 2 ⌋ × 本系 × 克制 × 随机(0.85~1.00)</p>`
      + `<p><b>本系</b>：招式属性与自身属性相同 ×1.5，否则 ×1；<b>克制</b>按标准属性克制表（效果绝佳 ×2、收效甚微 ×0.5、无效 ×0，双属性连乘）；<b>攻击/防御</b>按招式类别取物攻/物防或特攻/特防，为受等级、个体值、性格影响的面板能力值。</p>`
      + `<p>实际伤害最终保底 <b>1</b> 点。</p>`,
  },
  {
    title: '经验糖果',
    html: `<p>给宝可梦直接增加经验的消耗道具。获取方式：</p>`
      + `<p>① 战胜<b>NPC 训练家</b>概率掉落（普通 <b>${EXP_CANDY_DROP.novice * 100}</b>%、精英 <b>${EXP_CANDY_DROP.veteran * 100}</b>%、馆主 <b>${EXP_CANDY_DROP.leader * 100}</b>%、冠军 <b>${EXP_CANDY_DROP.champion * 100}</b>%）。</p>`
      + `<p>② <b>悬赏</b>中档（"1 件常见道具"）里会随机给到。</p>`
      + `<p>③ 放生宝可梦返还 <b>${RELEASE_XP_RATE * 100}%</b> 的累计经验，存入「经验池」，攒满 <b>${EXP_CANDY_XP}</b> 经验自动产出 <b>1</b> 颗经验糖果并清零。</p>`
      + `<p>背包滚轮翻到第二页，点击<b>经验糖果</b>使用：选择宝可梦后调整数量（单颗 <b>${EXP_CANDY_XP}</b> 经验），确认后一次性结算。</p>`
      + `<p>在宝可梦详情页点击等级可以直接对当前宝可梦使用。</p>`
      + `<p>满级宝可梦无法使用。</p>`,
  },
  {
    title: '进化',
    html: `<p>在<b>宝可梦详情页</b>最底部（从宝可梦仓库点进去）能看到这只的<b>进化链</b>：符合条件的点击按钮即可进化；图鉴里未解锁的形态显示 <b>？？？</b>。</p>`
      + `<p>条件有等级、道具、招式、地区、性别等几种；<b>超级进化 / 超极巨化</b>也在这里，消耗对应的专属道具。</p>`
      + `<p><b>小仙奶 → 霜奶仙</b>：先选一种<b>糖饰</b>决定外观，再进入<b>搅拌</b>小游戏决定口味。按住碗沿绕圈，<b>净转满 3 圈</b>才能点「完成」；口味按<b>方向 + 净圈数</b>——顺时针少于 5 圈 / 5~7 圈 / 7 圈以上分别为奶香香草 / 奶香抹茶 / 奶香薄荷，逆时针分别为奶香红钻 / 奶香雪盐 / 奶香柠檬；来回搅（两个方向都超过 0.6 圈）则按同样三档为焦糖综合 / 红钻综合 / 三色综合。中途继续转可以改口味。</p>`
      + `<p>进化来的宝可梦计进图鉴（不算捕获数）；</p>`,
  },
  {
    title: '培育修正',
    html: `<p><b>薄荷</b>可以把宝可梦的<b>性格</b>改成对应性格：在<b>宝可梦详情页</b>点<b>性格</b>，选一颗薄荷吃掉就改好了。</p>`
      + `<p><b>王冠</b>可以把宝可梦的<b>个体值</b>练满：在<b>宝可梦详情页</b>点<b>个体值标题</b>打开面板，<b>银色王冠</b>练满一维、<b>金色王冠</b>六维一起练满（该维已是 V、或六维全满时按钮置灰）。</p>`
      + `<p>王冠练满的是<b>这一只的能力</b>，<b>不会遗传给后代</b>——繁育按原始个体值算。</p>`
      + `<p>两者都要从<b>宝可梦</b>列表进详情才可用；其中<b>王冠</b>还能在<b>背包第二页</b>点王冠使用。获取渠道详见「<b>道具</b>」章节。</p>`,
  },
  {
    title: '孵蛋器',
    html: `<p>在<b>手机</b>主页打开<b>孵蛋器</b>应用，将背包里的<b>神秘蛋</b>或繁殖得到的<b>宝可梦蛋</b>放入空闲槽位开始<b>孵化</b>。</p>`
      + `<p><b>神秘蛋</b>从<b>全图鉴</b>随机孵化（<b>神兽与超级进化/超极巨化形态除外</b>）。</p>`
      + `<p>孵蛋得到的宝可梦还能学会本物种的<b>蛋招式</b>，另有独立的个体值、性格与闪光判定。</p>`
      + `<p>孵化里程由宝可梦的体重和稀有度决定（<b>${HATCH_DIST_MIN / 1000}~${HATCH_DIST_MAX / 1000}</b> 公里）。</p>`
      + `<p>主角行走累计到所需里程即孵化完成——停下不走不推进，跑步/骑车走得更快。</p>`
      + `<p>不同移动方式的推进速度（走完 <b>1 公里</b>所需时间）：</p>`
      + tutorialTable([
        ['走路（挂机默认）', `<b>${Math.round((1000 * PX_PER_METER) / (ROAD_SPEED_WALK * 60) / 60 * 10) / 10}</b> 分钟`],
        ['跑步（增益生效）', `<b>${Math.round((1000 * PX_PER_METER) / (ROAD_SPEED_RUN * 60) / 60 * 10) / 10}</b> 分钟`],
        ['骑行', `<b>${Math.round((1000 * PX_PER_METER) / (ROAD_SPEED_BIKE * 60) / 60 * 10) / 10}</b> 分钟`],
      ], ['移动方式', '1 公里耗时'], [92, 'auto'])
      + `<p>孵化完成后点击孵化按钮即可获得宝可梦。<b>神秘蛋</b>孵出闪光的概率是 <b>1/${Math.round(1 / SHINY_CHANCE)}</b>；</p>`,
  },
  {
    title: '培育',
    html: `<p>在<b>手机</b>主页打开<b>饲育屋</b>：点<b>告示牌</b>放入两只宝可梦配对。普通配对要求<b>一雄一雌</b>且<b>至少共有一个蛋组</b>——只有<b>同蛋组</b>的宝可梦才能一起孵蛋。</p>`
      + `<p><b>百变怪</b>可无视性别，与<b>任意非「未发现蛋组」</b>的宝可梦繁殖（后代按那一族的最低阶算）；但<b>「未发现蛋组」</b>的宝可梦<b>不能</b>与百变怪配对。</p>`
      + `<p>投喂它们爱吃的<b>树果</b>开始繁殖：先选择<b>连续繁殖轮数</b>（<b>1~10 轮</b>），树果按轮数 <b>×N</b> 一次性扣除；每轮 <b>2~8 分钟</b>产一枚蛋并<b>自动入库</b>、自动续下一轮，无需手动收蛋；一批完成后直接恢复轮数选择界面，可立即开始下一批。</p>`
      + `<p>每枚蛋的<b>闪光</b>在产出的瞬间就已定好：闪光率为 <b>1/${Math.round(1 / EGG_SHINY_CHANCE)}</b>。</p>`
      + `<p>繁殖期间取出亲本会<b>终止剩余轮次</b>（树果不退，已产蛋不丢）；产出的<b>宝可梦蛋</b>放入<b>孵蛋器</b>里孵化（详见「<b>孵蛋器</b>」章节）。</p>`
      + `<p><b>个体值遗传</b>：<b>1 项</b>完全随机，<b>5 项</b>继承自双亲（默认 50% 随机取父或母）。可从这 5 项中<b>锁定一项</b>，指定该维固定继承父方或母方的数值。</p>`
      + `<p><b>如何培育 6V</b>：优先找两只高个体亲本繁殖，用后代中更优秀的替换亲本，反复迭代拉高双亲基础。遗传的 5 项中，双亲都到 31 的项必然还是 31（从双亲二选一，任意一方都是 31）；但唯一纯随机项完全随机（0~31），有 1/6 概率正好落在某一维——所以最终要赌的还是这 <b>1 个随机项</b>（出 31 的概率 1/32）。锁定功能可在关键维缺一只亲本时帮补短板。</p>`
      + `<p>「<b>纸箱</b>」里可以查看仓库中所有宝可梦蛋；点击某一行可把它<b>收藏</b>起来。收藏的蛋会单独收进蛋页面右上角的「<b>收藏</b>」页，不再和别的蛋混在一起（也不会出现在孵蛋器的放入列表里），在收藏页点同一行可取消收藏。</p>`
      + `<p>有的族要开「<b>熏香</b>」开关才产得出最低阶的幼体，不开就产中间阶。</p>`
  },
  {
    title: '钓鱼',
    html: `<p>经过有<b>垂钓点</b>的水域场景（如石桥）时会停下<b>钓鱼</b>。每段场景只钓一次：进入场景 <b>${FISH_TRIGGER_MIN}~${FISH_TRIGGER_MAX}</b> 秒后开始，等待上钩（<b>${FISH_WAIT_MIN}~${FISH_WAIT_MAX}</b> 秒）后收获随机道具 <b>${FISH_QTY_MIN}~${FISH_QTY_MAX}</b> 个。</p>`
      + `<p>钓到宝可梦的概率：</p>`
      + tutorialTable([
        ['无增益时', `<b>${Math.round(FISH_POKEMON_CHANCE * 100)}</b>%`],
        ['增益期间', `<b>${Math.round(FISH_BUFF_POKEMON_CHANCE * 100)}</b>%`],
      ], ['情况', '概率'], [80, 'auto'])
      + `<p>钓到宝可梦的种类：</p>`
      + tutorialTable([
        ['当地稀有宝可梦', `<b>${Math.round(FISH_RARE_RATE * 100)}</b>%`],
        ['当地水系宝可梦', `<b>${Math.round((1 - FISH_RARE_RATE) * 100)}</b>%`],
      ], ['种类', '占比'], [80, 'auto'])
      + `<p>钓到道具时的种类概率（按掉率权重占比）：</p>`
      + tutorialTable(FISH_ITEM_ROWS, ['道具', '概率'], [52, 'auto'])
      + `<p>此外有 <b>${Math.round(FISH_EVO_CHANCE * 100)}</b>% 的概率改钓到 <b>1 件进化道具</b>（含形态专属道具、薄荷、王冠）。</p>`
      + `<p>增益加成：护符期间钓到的宝可梦更容易<b>闪光</b>；等待上钩时间不计入增益时长。</p>`,
  },
  {
    title: '树果',
    html: `<p><b>树果</b>是<b>农场</b>收获的作物，也是<b>树果混合器</b>的唯一原料，更是宝可梦爱吃的食物。</p>`
      + `<p>获取：种下种子、浇水养护，成熟后收获（详见「<b>农场</b>」章节）；也可从老虎机转盘获得（详见「<b>老虎机</b>」章节）。</p>`
      + `<p>用途：作为配方制成<b>树果方块</b>（详见「<b>树果方块</b>」章节），喂食训练中的宝可梦（详见「<b>训练</b>」章节），在树果委托出售换糖果（详见「<b>农场</b>」章节），作为宝可梦繁殖的消耗品（详见「<b>培育</b>」章节）。</p>`,
  },
  {
    title: '农场',
    html: `<p>在<b>手机</b>主页打开<b>农场</b>，点击空地种下树果种子（消耗 <b>${FARM_PLANT_COST}</b> 糖果）。</p>`
      + `<p>刚种下<b>湿度</b>为 <b>0</b>，点击<b>浇水</b>才会生长；湿度随时间下降（每 <b>${Math.round(1 / FARM_WATER_DROP)}</b> 秒降 <b>1</b> 点，满湿度可撑 <b>${Math.round(FARM_MAX_WATER / FARM_WATER_DROP / 60)}</b> 分钟），归 <b>0</b> 停止生长，需及时补浇。</p>`
      + `<p>历经刚种下→发芽→成长→开花结果后成熟（每棵 <b>${Math.round(FARM_MATURE_MIN / 60000)}~${Math.round(FARM_MATURE_MAX / 60000)}</b> 分钟随机），点击收获得 <b>${FARM_HARVEST_MIN}~${FARM_HARVEST_MAX}</b> 颗树果。</p>`
      + `<p>右键生长的植物可<b>铲除</b>，回收地块重新种植。</p>`
      + `<p>收获的树果存入库存；库存的树果不能当种子，种地只能另买新种子。</p>`
      + `<p>点田地右上角告示牌查看树果委托（每天刷新 <b>${FARM_BOARD_DEMANDS}</b> 条，其中 <b>1</b> 条为大量需求 <b>${FARM_BOARD_BIG_QTY_MIN}~${FARM_BOARD_BIG_QTY_MAX}</b> 颗、<b>1</b> 条为巨量需求 <b>${FARM_BOARD_MEGA_QTY_MIN}~${FARM_BOARD_MEGA_QTY_MAX}</b> 颗，需专门种植较久；需求越多报酬越高）。也可以在此面板招募帮手（详见「<b>招募帮手</b>」章节）。</p>`,
  },
  {
    title: '混合器',
    html: `<p>在<b>手机</b>主页打开<b>混合器</b>，从农场库存选 <b>1~3</b> 颗树果作为<b>配方</b>，确认后消耗它们制成<b>树果方块</b>（详见「<b>树果方块</b>」章节）。</p>`
      + `<p>开始混合：确认后进入<b>转盘 QTE</b>——内指针旋转，内圈顶部有一段色带（中间完美、两侧良好），在内指针扫过色带中央的瞬间按下按钮，共 <b>5</b> 轮、速度渐快；按五轮总分评定方块品质（${Object.values(BLOCK_QUALITY).map(q => q.label).join(' / ')}）。</p>`,
  },
  {
    title: '树果方块',
    html: `<p><b>树果方块</b>是<b>混合器</b>的产物：用配方树果制成，用于吸引特定的宝可梦。</p>`
      + `<p><b>品质</b>决定效果：品质越高，遇敌时直接遇到目标宝可梦的概率越高（${Object.values(BLOCK_QUALITY).map(q => `${q.label} <b>${Math.round(q.chance * 100)}</b>%`).join(' / ')}）。</p>`
      + `<p>按行走里程计时：主角再走 <b>${BLOCK_DISTANCE}</b> 米没被吃掉则风干失效（停下不走不消耗），期间不改变正常遇敌节奏。</p>`
      + `<p>配方在当前地区野外没有宝可梦爱吃则无效；方块只对<b>已解锁图鉴</b>的宝可梦有效，可以在图鉴查看它爱吃的配方；<b>神兽</b>不会被方块吸引。</p>`
      + `<p>注意：方块命中目标的那次遇敌，闪光按默认 <b>1/${Math.round(1 / SHINY_CHANCE)}</b> 判定，不享受闪耀护符加成，也不计入闪耀护符的遭遇计数。</p>`,
  },
  {
    title: '招募帮手',
    html: `<p>点田地右上角<b>告示牌</b>可在弹出的面板中花费糖果招募<b>帮手</b>，可设置连续工作时间段（每阶段 <b>${FARM_HELPER_WORK_STAGE}</b> 分钟），价格按阶段累进。</p>`
      + `<p>帮手自动劳作：每次从<b>随机地块</b>起点扫描——优先收获成熟树果、给干涸树果浇水、在空地播种（「自动种植」开启后自动扣种子钱）；播种时会优先选<b>库存 + 田里已种</b>总数最少的树果，尽量让每种树果数量均衡。</p>`
      + `<p>帮手每工作 <b>${FARM_HELPER_WORK_STAGE}</b> 分钟休息 <b>${FARM_HELPER_REST}</b> 分钟再继续；</p>`,
  },
  {
    title: '游戏厅',
    html: `<p>在<b>手机</b>桌面打开<b>游戏厅</b>应用。点击前台区域可以用<b>糖果</b>兑换<b>游戏币</b>（<b>${COIN_RATE} 糖果 = 1 游戏币</b>），柜台处选择兑换档位即可。</p>`
      + `<p>一层是赌桌区，从左上角的<b>楼梯</b>上二层是游戏机区。游戏厅目前提供：<b>21点</b>、<b>跳企鹅</b>、<b>电球翻牌</b>（详见「<b>小游戏</b>」章节）、<b>老虎机</b>（详见「<b>老虎机</b>」章节）、<b>口袋麻将</b>（详见「<b>口袋麻将</b>」章节），<b>抽卡机</b>（详见「<b>抽卡机</b>」章节），二层 4 号机是<b>对战帐篷</b>（详见「<b>对战帐篷</b>」章节）。</p>`,
  },
  {
    title: '小游戏',
    html: `<p>在<b>手机</b>桌面打开<b>游戏厅</b>应用：<b>21点</b>在一层赌桌，<b>跳企鹅</b>和<b>电球翻牌</b>在二层游戏机区第一、第二台机器。</p>`
      + `<p><b>21点</b>：与庄家比点数更接近 <b>21</b> 且不爆牌；A 可算 <b>1 或 11</b>、J/Q/K 计 <b>10</b>。可<b>要牌</b>补一张、<b>停牌</b>交给庄家、<b>加倍</b>再押一份只补 1 张。庄家不足 <b>${DEALER_STAND}</b> 必须继续要牌；<b>黑杰克</b>（前两张即 21）按 <b>${BJ_MULT} 倍</b>赔付，双方黑杰克平局返还。</p>`
      + `<p><b>跳企鹅</b>：下注后点「<b>前进</b>」让冰砌鹅跳到下一块浮冰，每跳有 <b>${Math.round(PENGUIN_BREAK_CHANCE * 100)}%</b> 概率踩碎浮冰掉进水里（第一跳同样有风险），掉下去本局注额就没了。每站住一次可提现金额 <b>×${PENGUIN_MULT}</b>，点「<b>提现</b>」随时落袋，跳到最右（共 <b>${PENGUIN_STEPS}</b> 跳）自动结算。各跳数对应的提现倍率：</p>`
      + tutorialTable(
        Array.from({ length: PENGUIN_STEPS }, (_, i) => [`${i + 1} 跳`, `×${Math.pow(PENGUIN_MULT, i + 1).toFixed(2)}`]),
        ['跳数', '提现倍率'], ['auto', 'auto'])
      + `<p><b>电球翻牌</b>：在游戏厅二楼<b>第二台</b>游戏机。5×5 牌阵，每行每列都写着「数值合计」和「雷电球数量」。翻开 ×2 / ×3 会连乘连锁，翻到雷电球本局归零；随时可以收手，按连锁档位拿游戏币。</p>`
      + `<p>每局重新下注、重新发牌；连锁最高 <b>3 倍</b>封顶。还有 ×2 / ×3 没挖出来就提前收手，会按剩余高价值比例打折（最多扣 <b>30%</b>）；全部挖完自动结算，不打折。</p>`
      + `<p><b>标记</b>：右键格子，选择 1 / 2 / 3 / 雷电球做笔记；不消耗翻牌次数，也不会翻牌。</p>`
  },
  {
    title: '口袋麻将',
    html: `<p>在<b>手机</b>桌面打开<b>游戏厅</b>应用，点击<b>口袋麻将</b>进入。</p>`
      + `<p><b>基础规则</b>：凑齐<b>三组相同宝可梦的刻子</b>（每组 3 张同种牌）即可胡牌。每局 <b>${HAND_SIZE}</b> 张手牌起手，轮流<b>摸 1 打 1</b>，凑满 9 张胡牌。</p>`
      + `<p><b>碰</b>：他家打出与你手牌 2 张相同的牌时可碰成副露。<b>荣和</b>：他家弃牌直接凑齐你的最后一组刻子。<b>自摸</b>：自己摸牌成胡。</p>`
      + `<p><b>立直</b>：门清（无副露）听牌时可支付 ${RIICHI_COST} 游戏币宣言立直，立直后只能打刚摸的牌；若立直后<b>自摸或荣和</b>，立直棒 ${RIICHI_COST} 游戏币<b>随胡牌一并退还</b>。</p>`
      + `<p>赢家按番数计算倍率（底倍 ×2 + 番数），番型举例：</p>`
      + tutorialTable([
        ['立直 / 自摸 / 一发 / 门清 / 海底', '各 +1', '流程役'],
        ['三色同刻', '+1', '三组不同属性'],
        ['潜力三刻 / 王牌三刻', '+2', '三组全 5 分 / 全 10 分'],
        ['清一色', '+4', '三组同属性'],
        ['天和 / 全同种 / 幻神组合 / 神兽一色', '×10', '役满（封顶不叠加）'],
      ], ['役种', '番数', '说明'], ['auto', 46, 'auto']),
  },
  {
    title: '抽卡机',
    html: `<p>在<b>游戏厅</b>场景点击<b>抽卡机</b>进入。</p>`
      + `<p>消耗<b>游戏币</b>抽卡，<b>${GACHA_DRAW_COST} 币单抽、${GACHA_DRAW_COST * 10} 币十连</b>。抽到重复卡片退还 <b>${GACHA_DUP_REFUND} 币</b>。卡片共分三个品级，概率如下：</p>`
      + tutorialTable([
        ['N（普通）', '60%'],
        ['R（稀有）', '32%'],
        ['SR（超稀有）', '8%'],
      ], ['品级', '概率'], ['auto', 'auto'])
      + `<p>已收集的卡片可在<b>卡册</b>应用中查看，点击缩略图可放大预览。</p>`,
  },
  {
    title: '老虎机',
    html: `<p>在游戏厅二楼<b>第三台</b>游戏机进入，卡册集齐后开放。底部可选择 <b>10 / 50 / 100 / 500 / 1000</b> 游戏币的注额，奖励数量按注额等比放大；中奖概率与注额无关。</p>`
      + tutorialTable([
        ['10', '×1'],
        ['50', '×5'],
        ['100', '×10'],
        ['500', '×50'],
        ['1000', '×100'],
      ], ['下注', '奖励倍率'], ['auto', 'auto'])
      + `<p>点「停止」按钮让转轮依次停下。2 个相同抽 <b>1</b> 次转盘，3 个相同抽 <b>2</b> 次，其余不中奖。</p>`
      + `<p>概率固定，无保底、无动态调整：2 同 <b>37.92%</b>、3 同 <b>2.68%</b>，任意中奖 <b>40.60%</b>。单轮图案权重：</p>`
      + tutorialTable([
        ['糖果', '22%'],
        ['游戏币', '21%'],
        ['精灵球', '13%'],
        ['橙橙果', '12%'],
        ['桃桃果', '12%'],
        ['高级球', '10%'],
        ['神秘蛋', '5%'],
        ['补给箱', '5%'],
      ], ['图案', '单轮权重'], ['auto', 'auto'])
      + `<p>橙橙果与桃桃果各对应 <b>6</b> 种树果，两个图案之间不能互相配对。</p>`
      + `<p>中奖后从对应奖池的 <b>8</b> 个随机格子中停 <b>1</b> 格，每格 <b>1/8</b>，格子上的数量已按注额放大。补给箱按权重开经验糖果、甜甜蜜、糖果、神秘蛋、球、游戏币等。游戏币符号按注额返币，2 同的返币高于本局注额。</p>`
      + `<p>奖励按注额等比放大，10 币和 1000 币用同一套倍率。</p>`,
  },
  {
    title: '对战帐篷',
    html: `<p>在<b>游戏厅二楼</b>的<b>第四台</b>机器进入，图鉴解锁 <b>${TENT_DEX_GATE}</b> 种后开放。下注游戏币后随机租借 <b>3</b> 只宝可梦，不能挑选；每层开始全队满血。</p>`
      + `<p>共 <b>${TENT_FLOOR_LEVELS.length}</b> 层，双方等级依次为 <b>${TENT_FLOOR_LEVELS.join(' / ')}</b>，对手阵容的出场顺序随机。</p>`
      + `<p>战斗手动操作：点「<b>攻击</b>」让宝可梦按性格自动出招，点「<b>宝可梦</b>」换后备；开场前可拖动我方格子调整出场顺序。只剩最后一只时自动出招。</p>`
      + `<p>打赢一层后可以<b>收手</b>拿走当前提现，或<b>继续</b>下一层；继续后可从败者队伍选 1 只替换我方，也可以不换。提现倍率：</p>`
      + tutorialTable(TENT_PAYOUT_MULT.slice(1).map((m, i) => [`${i + 1} 层`, `×${m}`]), ['已赢层数', '提现倍率'], ['auto', 'auto'])
      + `<p>带闪光 / 方闪 / 时空扭曲外观的宝可梦每场可<b>挺住</b>一次致死伤害。战绩保留最近 <b>${TENT_RECORD_MAX}</b> 场。</p>`,
  },
  {
    title: '随从',
    html: `<p>在<b>手机</b>桌面打开<b>随从</b>应用：消耗 <b>${FOLLOWER_DRAW_COST} 颗糖果</b>抽一只宝可梦当随从，跟随期间获得限时增益，<b>同时只能跟随 1 只</b>。</p>`
      + `<p>稀有度概率：N <b>${Math.round(FOLLOWER_TIER_CHANCE.N * 100)}%</b> / R <b>${Math.round(FOLLOWER_TIER_CHANCE.R * 100)}%</b> / SR <b>${Math.round(FOLLOWER_TIER_CHANCE.SR * 100)}%</b> / UR <b>${Math.round(FOLLOWER_TIER_CHANCE.UR * 100)}%</b>。稀有度只决定<b>副增益强度</b>，不影响跟随时长。</p>`
      + `<p>跟随时长只看<b>星级</b>——★1~★5 依次 <b>${FOLLOWER_STAR_MIN.join(' / ')}</b> 分钟。</p>`
      + `<p>抽到即记入随从图鉴：首次抽到是 <b>★1</b>，之后每再抽到同一只 <b>+1 星</b>（最高 <b>★5</b>），跟不跟随、放不放走都不影响。</p>`
      + `<p>随从按<b>属性</b>归入 <b>9</b> 大类：每类有一条<b>幅度固定</b>的主增益，外加一条按稀有度递增（档位幅度 <b>${FOLLOWER_SUB_RANGE}</b> 个百分点）的副增益；双属性跨类时两类<b>同时生效</b>：</p>`
      + tutorialTable(FOLLOWER_TUTORIAL_ROWS, ['属性', '增益'], [32, 'auto'])
  },
  {
    title: '派遣',
    html: `<p>在<b>手机</b>桌面打开<b>派遣</b>应用：把仓库里的宝可梦派出去探险，带回<b>糖果</b>与道具。初始 <b>${DISPATCH_FREE_SLOTS}</b> 格，更多格子用<b>糖果</b>解锁。</p>`
      + `<p>选好时长、点<b>出发</b>才开始计时；速度越快的宝可梦完成得越早。糖果按档位结算（已含档位加成，另有 <b>±${Math.round(DISPATCH_CANDY_JITTER * 100)}%</b> 浮动）：</p>`
      + tutorialTable(DISPATCH_DURATIONS.map((h, i) => [`<b>${h}</b> 小时`, `<b>${Math.round(h * DISPATCH_CANDY_PER_HOUR * DISPATCH_DUR_MULT[i])}</b> 颗`, `×<b>${DISPATCH_DUR_MULT[i]}</b>`]), ['时长', '糖果', '档位加成'], [56, 'auto', 'auto'])
      + `<p>道具方面：便宜的掉得多（精灵球一次能有 <b>10</b> 个），贵重的掉得少。</p>`
      + `<p>派出的宝可梦按<b>主属性</b>侧重带回对应道具（双属性只看第一个）：</p>`
      + tutorialTable(Object.entries(Object.entries(DISPATCH_TYPE_BOOST).reduce((acc, [type, boost]) => {
        for (const k of Object.keys(boost)) { acc[k] = acc[k] || []; acc[k].push(type); }
        return acc;
      }, {})).map(([k, types]) => [ITEM_NAMES[k] || k, types.join('、')]), ['道具', '属性'], ['auto', 'auto'])
      + `<p>此外每次结算另掷一次<b>进化道具、薄荷或王冠</b>：概率随档位上升（<b>1 小时 ${(DISPATCH_EVO_MAX_CHANCE / 24 * 100).toFixed(1)}%</b> → <b>24 小时 ${Math.round(DISPATCH_EVO_MAX_CHANCE * 100)}%</b>），命中随机带回 <b>1</b> 件。</p>`
      + `<p>带特效外观的 <b>RGB</b> / <b>污染</b> / <b>炫彩</b> 宝可梦派遣时糖果额外 <b>+${Math.round(DISPATCH_VARIANT_CANDY_BONUS * 100)}%</b>（详见「<b>事件</b>」章节）。</p>`
      + `<p><b>派遣</b>按真实时间推进，离线也会照常完成；回来后领取奖励，宝可梦留在槽位可直接再出发。</p>`,
  },
  {
    title: '自动操作',
    html: `<p>开启后遇敌自动处理：勾选球种即<b>自动捕获</b>（按捕获率智能选球），一个球都不勾则<b>自动逃跑</b>。</p>`
      + `<p><b>自动丢球</b>：判定为「捕捉」后会自动<b>连续丢球直到捕获或逃跑</b>。球种按<b>智能选球</b>——<b>神兽或捕获率低</b>的宝可梦优先 <b>大师球→高级球→精灵球</b>，捕获率高的普通宝可梦优先 <b>精灵球</b> 省资源；只在勾选的球种中挑选，优先球种没库存自动顺延。</p>`
      + `<p><b>捕捉条件</b>：设置 →「<b>捕捉</b>」页 →「捕捉条件」右边的<b>编辑</b>打开表格，给 <b>普通 / 普通闪 / 神兽 / 神兽闪 / 可悬赏 / 特效</b> 六类各自设置 捕捉 / 暂停 / 逃跑——「逃跑」主角直接逃跑、「暂停」停手留给你手动；还能填<b>捕捉等级</b>范围（范围外的自动逃跑）、勾选<b>仅捕捉未拥有过的</b>（仓库里已有对应形态直接放跑）。<b>特效</b>类对应时空扭曲（RGB/污染）遭遇，优先级最高。</p>`
      + `<p>设置 →「<b>补货</b>」页负责补资源：<b>自动补球</b>——球用光自动用糖果补 1 个（三颗球图标<b>按住拖动排序</b>，左→右为优先级；<b>点按图标</b>可单独启用/停用）；<b>自动补增益道具</b>——甜甜蜜 / 闪耀护符各有独立开关，用光时按商店价自动补 1 个放进背包。</p>`,
  },
  {
    title: '佛系模式',
    html: `<p>与<b>自动操作</b>互斥：遇敌不自动丢球，<b>${AUTO_FLEE_TIMEOUT / 1000}</b> 秒没操作就自动逃跑，挂机不卡进度。</p>`,
  },
  {
    title: '系统日志',
    html: `<p>打开<b>日志</b>应用即可查看最近的活动（获得道具、遇敌、捕捉等），最多存储 <b>50</b> 条记录。</p>`
  },
  {
    title: '状态栏图标',
    desktopOnly: true, // 桌面版的托盘 / 菜单栏图标
    html: (typeof navigator !== 'undefined' && /Macintosh/.test(navigator.userAgent)
      ? `<p>把窗口<b>最小化</b>后主角依然在挂机冒险。在 Mac 屏幕顶部的<b>菜单栏</b>找到口袋挂机图标。</p>`
      : `<p>把窗口<b>最小化</b>后主角依然在挂机冒险。Windows 任务栏右下角（系统托盘）会出现<b>口袋挂机</b>图标。</p>`
      + `<p>Windows 默认会把不常用的图标收进「<b>显示隐藏的图标</b>」弹层里：点开它找到口袋挂机图标，<b>按住拖到外面的任务栏</b>即可固定显示，游戏状态一眼可见。</p>`)
      + `<p>点击图标：窗口<b>打开时</b>点一下收起，<b>最小化或收起后</b>再点一下即可弹回前台。</p>`
      + `<p>鼠标<b>悬停</b>在图标上会弹出多行状态提示：地点、主角动作、操作模式、农场、悬赏、交换、可孵化等信息一目了然；</p>`
      + `<p>图标还会动：角色前进、钓鱼、可孵化、遭遇、可浇水时各有对应提示动画；</p>`,
  },
];

// ===== 教程章节奖励 =====
// 每阅读一个章节可领取一次糖果（统一 30 颗，点击 title 右侧按钮直接领取）
// 新存档默认全部可领；老存档无 tutorialRewards 字段时视为全部可领，一次性吃满福利
const TUTORIAL_REWARD = 30;
// 各章节领取后弹出的总结重点（key 为章节 title，领取时展示）——一句话新手建议
const TUTORIAL_SUMMARIES = {
  '序章': '欢迎来到口袋挂机世界！',
  '目标': '我要成为宝可梦大师！',
  '道具': '挂机来获得更多道具吧！',
  '遭遇': '野生宝可梦最高等级是20级。',
  '手机': '长按桌面图标可以整理图标，拖动换位',
  '图鉴': '没有遇到过的宝可梦无法被搜索到。',
  '统计': '想知道自己欧不欧，看统计里的欧非评定。',
  '成就': '点击一键领取按钮会领取所有成就奖励。',
  '地区': '不同地区的野生宝可梦都不相同且不重复。',
  '导航': '取消导航可以让主角停在当前位置所属地区。',
  '事件': '时不时看看导航以免错过离得近的事件点。',
  '悬赏': '到达对应地区后才可以提交宝可梦。',
  '交换': '有几率遇到特殊的彩蛋NPC来交换宝可梦。',
  '场景': '场景是随机的和导航系统无关。',
  '自行车': '中途不能改变目的地，取消导航会直接下车。',
  '捕捉': '高级球抓稀有和神兽有一定提升。',
  '闪光': '遭遇闪光时会听到提示音，宝可梦名字后面也有闪光图标。',
  '糖果': '奖励你30个糖果。',
  '商店': '点击商品查看简介，右键兑换按钮能批量买。',
  '增益': '闪耀护符有着甜甜蜜同样的增益。',
  '孵蛋器': '拥有两种蛋的时候，需要二次点击选择放入蛋的种类。',
  '培育': '一般情况下只有同蛋组的宝可梦才能生蛋。',
  '钓鱼': '每个可钓鱼场景会自动进行一次钓鱼。',
  '树果': '树果用处很多，多囤树果。',
  '农场': '每日刷新的树果委托可以换到糖果。',
  '宝可梦': '右键列表可以批量放生和高级筛选。',
  '配队': '可以存 6 组队伍，底部一键配队，也能把宝可梦拖到底部移除。',
  '训练': '挂机就长经验，别忘备够爱吃的树果。',
  '对战': 'NPC的等级受到队伍等级的影响。',
  '经验糖果': '经验糖果无法直接购买。',
  '培育修正': '薄荷改性格、王冠练个体值，都在详情页；王冠还可在背包第二页直接点。',
  '招式': '招式机买一次永久解锁，能学的宝可梦直接学会。',
  '配招': '出门前配好 4 招，自动配招不一定是最合适的。',
  '进化': '条件齐了在详情页点一下就能进化。',
  '混合器': '混合好后确认到了对应地区再使用。',
  '树果方块': '方块引诱的宝可梦闪光率为默认值不受增益加成。',
  '招募帮手': '帮手也是会休息的。',
  '游戏厅': '等糖果富余了再来玩吧。',
  '小游戏': '富贵险中求。',
  '口袋麻将': '玩法借鉴自原子碰将，只有对对胡。',
  '抽卡机': '单纯收集卡牌，无特殊作用。',
  '老虎机': '卡册集齐后开放。',
  '对战帐篷': '三只租借，按性格出招，五层封顶。',
  '随从': '不知道干什么的时候可以抽一只随从。',
  '派遣': '离线也计入派遣时长。',
  '自动操作': '好好设置一下，解放双手必备。',
  '佛系模式': '慢节奏玩家可以开启。',
  '系统日志': '开启自动操作后可以经常看看。',
  '宝可梦难度': '稀有度越高越稀有。',
  '状态栏图标': '点击图标可以收起或显示游戏窗口。',
};
const TENT_TUTORIAL_INDEX = TUTORIAL_SECTIONS.findIndex((s) => s.title === '对战帐篷');
function tutorialRewards() {
  if (!gameData.tutorialRewards) gameData.tutorialRewards = { claimed: [] };
  const r = gameData.tutorialRewards;
  if (!Array.isArray(r.claimed)) r.claimed = [];
  // 新章节插在老虎机后面：旧存档按原下标补一位，已领取状态不变
  if (!r.rev) {
    const at = TENT_TUTORIAL_INDEX >= 0 ? TENT_TUTORIAL_INDEX : Infinity;
    r.claimed = r.claimed.map((i) => (Number(i) >= at ? Number(i) + 1 : Number(i)));
    r.rev = 2;
  }
  return r;
}
// 是否还有未领取的教程章节（手机"教程"app 图标与标题栏聚合红点共用）
// 教程章节的平台适配：桌面专属章节整章不展示；正文与总结的触屏措辞替换见 ui.js 的 touchText
function tutorialSectionVisible(i) {
  const sec = TUTORIAL_SECTIONS[i];
  if (!sec || !sec.desktopOnly) return true;
  return !document.body.classList.contains('browser-mode');
}

export function hasUnclaimedTutorialRewards() {
  const r = gameData?.tutorialRewards;
  if (!r) return true; // 老存档尚未有该字段：福利待领取
  // 不参与展示的章节不计入未领取，避免红点永远亮着
  return TUTORIAL_SECTIONS.some((_, i) => tutorialSectionVisible(i) && !r.claimed.includes(i));
}
function claimTutorialReward(idx) {
  const r = tutorialRewards();
  if (r.claimed.includes(idx)) return false;
  r.claimed.push(idx);
  gameData.items.candy = (gameData.items.candy || 0) + TUTORIAL_REWARD;
  gameData.stats.totalItemsEarned.candy = (gameData.stats.totalItemsEarned.candy || 0) + TUTORIAL_REWARD; // 教程奖励计入道具获得
  saveGame();
  updateBackpack('candy');
  updateStats();
  window.dispatchEvent(new Event('tutorial-rewards-changed')); // 通知手机红点即时刷新
  return true;
}


let _tutorialClickGuard = null;
let _tutorialSuppressUntil = 0;

function escapeTutorialText(text) {
  return String(text).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
}

function highlightTutorialKeyword(root, keyword) {
  if (!root || !keyword) return;
  const kw = keyword.toLowerCase();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const text = node.nodeValue;
    const low = text.toLowerCase();
    if (!low.includes(kw)) continue;
    const frag = document.createDocumentFragment();
    let start = 0;
    while (true) {
      const i = low.indexOf(kw, start);
      if (i < 0) { frag.appendChild(document.createTextNode(text.slice(start))); break; }
      frag.appendChild(document.createTextNode(text.slice(start, i)));
      const mark = document.createElement('mark');
      mark.textContent = text.slice(i, i + kw.length);
      frag.appendChild(mark);
      start = i + kw.length;
    }
    node.replaceWith(frag);
  }
}

function setupTutorialSearch(render) {
  const view = $('tutorialView');
  if (!view) return;
  view.querySelector('#tutorialSearchPanel')?.remove();
  view.querySelector('#tutorialCtxMenu')?.remove();
  if (_tutorialClickGuard) view.removeEventListener('click', _tutorialClickGuard, true);
  _tutorialClickGuard = (e) => {
    if (Date.now() < _tutorialSuppressUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  view.addEventListener('click', _tutorialClickGuard, true);

  const index = TUTORIAL_SECTIONS.map((sec, idx) => {
    if (!tutorialSectionVisible(idx)) return null;
    const div = document.createElement('div');
    div.innerHTML = touchText(sec.html);
    const text = div.textContent.replace(/\s+/g, ' ').trim();
    return { idx, title: sec.title, sentences: [sec.title, ...text.split(/[。！？；\n]/).map(x => x.trim()).filter(Boolean)] };
  }).filter(Boolean);

  const closeCtx = () => {
    const menu = document.getElementById('tutorialCtxMenu');
    if (!menu) return;
    if (menu.__outside) document.removeEventListener('pointerdown', menu.__outside, true);
    menu.remove();
  };
  const closeSearch = () => view.querySelector('#tutorialSearchPanel')?.remove();

  const openSearch = () => {
    closeCtx();
    closeSearch();
    const panel = document.createElement('div');
    panel.className = 'tutorial-search-panel';
    panel.id = 'tutorialSearchPanel';
    panel.innerHTML = `
      <div class="tutorial-search-row">
        <input class="tutorial-search-input" id="tutorialSearchInput" placeholder="搜索教程" autocomplete="off">
        <button class="tutorial-search-close" id="tutorialSearchClose">✕</button>
      </div>
      <div class="tutorial-search-drop" id="tutorialSearchDrop" hidden></div>`;
    view.appendChild(panel);
    const input = panel.querySelector('#tutorialSearchInput');
    const drop = panel.querySelector('#tutorialSearchDrop');
    let deb = null;
    const runSearch = () => {
      const q = input.value.trim();
      const kw = q.toLowerCase();
      if (!kw) { drop.hidden = true; drop.innerHTML = ''; return; }
      const results = [];
      const seen = new Set();
      for (const sec of index) {
        for (const sent of sec.sentences) {
          if (!sent.toLowerCase().includes(kw)) continue;
          const key = `${sec.idx}|${sent}`;
          if (seen.has(key)) continue;
          seen.add(key);
          results.push({ idx: sec.idx, title: sec.title, sent });
        }
      }
      if (!results.length) {
        drop.innerHTML = `<div class="tutorial-search-empty">没有找到包含「${escapeTutorialText(q)}」的内容</div>`;
      } else {
        drop.innerHTML = results.slice(0, 20).map(r => {
          const i = r.sent.toLowerCase().indexOf(kw);
          const s = Math.max(0, i - 8);
          const e = Math.min(r.sent.length, i + kw.length + 14);
          const frag = `${s > 0 ? '…' : ''}${escapeTutorialText(r.sent.slice(s, i))}<mark>${escapeTutorialText(r.sent.slice(i, i + kw.length))}</mark>${escapeTutorialText(r.sent.slice(i + kw.length, e))}${e < r.sent.length ? '…' : ''}`;
          return `<div class="tutorial-search-item" data-idx="${r.idx}"><span class="tutorial-search-title">${escapeTutorialText(r.title)}</span><span class="tutorial-search-text">${frag}</span></div>`;
        }).join('');
      }
      drop.hidden = false;
    };
    input.addEventListener('input', () => {
      clearTimeout(deb);
      deb = setTimeout(runSearch, 120);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeSearch();
        return;
      }
      if (e.key === 'Enter') {
        drop.querySelector('.tutorial-search-item')?.click();
      }
    });
    panel.querySelector('#tutorialSearchClose').addEventListener('click', closeSearch);
    drop.addEventListener('mousedown', e => e.preventDefault());
    drop.addEventListener('click', (e) => {
      const item = e.target.closest('.tutorial-search-item');
      if (!item) return;
      const kw = input.value.trim();
      render(Number(item.dataset.idx));
      highlightTutorialKeyword($('tutorialContent'), kw);
      closeSearch();
    });
    setTimeout(() => input.focus(), 0);
  };

  const showCtx = (x, y, above = false) => {
    closeCtx();
    closeSearch();
    const menu = document.createElement('div');
    menu.className = 'tutorial-ctx-menu';
    menu.id = 'tutorialCtxMenu';
    menu.innerHTML = '<div class="tutorial-ctx-item" id="tutorialCtxSearch">搜索</div>';
    document.body.appendChild(menu);
    const rect = menu.getBoundingClientRect();
    let left = above ? x - rect.width / 2 : x + 4;
    let top = above ? y - rect.height - 10 : y + 4;
    if (top < 4) top = y + 14;
    left = Math.max(4, Math.min(window.innerWidth - rect.width - 4, left));
    top = Math.max(4, Math.min(window.innerHeight - rect.height - 4, top));
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
    const outside = (e) => {
      if (!menu.contains(e.target)) closeCtx();
    };
    menu.__outside = outside;
    document.addEventListener('pointerdown', outside, true);
    menu.querySelector('#tutorialCtxSearch').addEventListener('click', openSearch);
  };

  let pressTimer = null;
  let pressX = 0;
  let pressY = 0;
  const clearPress = () => { clearTimeout(pressTimer); pressTimer = null; };

  view.oncontextmenu = (e) => {
    if (e.target.closest('#tutorialSearchPanel, #tutorialCtxMenu')) return;
    e.preventDefault();
    showCtx(e.clientX, e.clientY);
  };
  view.onpointerdown = (e) => {
    if (e.target.closest('#tutorialSearchPanel, #tutorialCtxMenu')) return;
    closeCtx();
    closeSearch();
    if (e.pointerType === 'mouse') return;
    pressX = e.clientX;
    pressY = e.clientY;
    clearPress();
    pressTimer = setTimeout(() => {
      pressTimer = null;
      _tutorialSuppressUntil = Date.now() + 500;
      showCtx(pressX, pressY, true);
    }, 550);
  };
  view.onpointermove = (e) => {
    if (pressTimer && (Math.abs(e.clientX - pressX) > 8 || Math.abs(e.clientY - pressY) > 8)) clearPress();
  };
  view.onpointerup = clearPress;
  view.onpointercancel = clearPress;
  view.onkeydown = (e) => {
    if (e.key !== 'Escape') return;
    if (!view.querySelector('#tutorialSearchPanel, #tutorialCtxMenu')) return;
    e.preventDefault();
    e.stopPropagation();
    closeSearch();
    closeCtx();
  };
}

export function showTutorialView() {
  pushNav('tutorialView');
  const list = $('tutorialList');
  const content = $('tutorialContent');
  const r = tutorialRewards();
  // 渲染左侧导航列表（带图标的章节在标题前显示对应 svg 图标；未领取奖励的章节带红点）
  // 平台不适用的章节整章跳过，data-i 仍用原始章节下标：奖励记录按原下标存档，不受过滤影响
  list.innerHTML = TUTORIAL_SECTIONS.map((s, i) => {
    if (!tutorialSectionVisible(i)) return '';
    return `<div class="tutorial-nav-item" data-i="${i}">${s.icon ? `<svg class="tutorial-nav-icon"><use xlink:href="#${s.icon}"/></svg>` : ''}${s.title}${r.claimed.includes(i) ? '' : '<span class="tutorial-nav-badge"></span>'}</div>`;
  }).join('');
  function render(idx) {
    const sec = TUTORIAL_SECTIONS[idx];
    content.innerHTML = `<div class="tutorial-title-row"><p class="tutorial-title">${sec.title}</p>${r.claimed.includes(idx)
        ? ''
        : `<button class="ach-btn ach-btn-ready tutorial-claim-btn" data-claim="${idx}"><img class="candy-icon" src="./items/goods/candy.png" alt="">×${TUTORIAL_REWARD} 领取</button>`
      }</div>` + touchText(sec.html);
    list.querySelectorAll('.tutorial-nav-item').forEach((el) => el.classList.toggle('active', Number(el.dataset.i) === idx));
    // 点击领取：直接发糖果，弹章节总结，重绘当前章节（按钮消失），并移除左侧导航红点
    const btn = content.querySelector('.tutorial-claim-btn');
    if (btn) btn.onclick = (e) => {
      e.stopPropagation();
      if (claimTutorialReward(idx)) {
        list.querySelector(`.tutorial-nav-item[data-i="${idx}"] .tutorial-nav-badge`)?.remove();
        showConfirmBar(touchText(TUTORIAL_SUMMARIES[sec.title] || ''), null, null, { singleButton: true });
        render(idx);
      }
    };
    content.scrollTop = 0;
  }
  // 用 onclick 赋值，避免每次进入页面重复累加监听
  list.onclick = e => {
    const item = e.target.closest('.tutorial-nav-item');
    if (!item) return;
    render(Number(item.dataset.i));
  };
  list.onwheel = e => {
    e.preventDefault();
    list.scrollTop += e.deltaY * 0.35;
  };
  setupTutorialSearch(render);
  render(0);
  showView('tutorialView');
  import('./guide.js').then((m) => m.maybeShowGuide('tutorial'));
}

// ===== 赞助者鸣谢 =====
// 名单在 src/sponsors.js 里维护
const SPONSOR_URL = 'https://ifdian.net/a/ztmyo';
const SPONSOR_IMAGE = './icons/afdian-ZTMYO.jpg';

function openExternalUrl(url) {
  if (window.__POKEIDLE_MOBILE__?.openExternal) window.__POKEIDLE_MOBILE__.openExternal(url);
  else if (window.__TAURI__?.opener?.openUrl) window.__TAURI__.opener.openUrl(url);
  else window.open(url, '_blank');
}

function allowImageSave(img) {
  // 全局禁用了右键菜单；图片单独放行给系统菜单，长按/右键才能“保存图片”。
  // data-native-longpress 让 iOS 的合成长按跳过它，否则系统长按会被合成右键截走
  img.setAttribute('data-native-longpress', '');
  img.addEventListener('contextmenu', (e) => e.stopPropagation());
}

// 点击赞助卡片时，从点击位置冒出一小簇爱心
function popSponsorHearts(event, row) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  if (document.documentElement.classList.contains('power-save')) return;
  const rect = row.getBoundingClientRect();
  const x = event.clientX || rect.left + rect.width / 2;
  const y = event.clientY || rect.top + rect.height / 2;
  const point = logicViewport(x, y); // zoom 下还原逻辑坐标
  const fx = document.createElement('div');
  fx.className = 'sponsor-heart-fx';
  fx.setAttribute('aria-hidden', 'true');
  fx.style.left = `${point.x}px`;
  fx.style.top = `${point.y}px`;
  for (let i = 0; i < 8; i++) {
    const heart = document.createElement('i');
    heart.innerHTML = '<svg viewBox="0 0 24 24"><use xlink:href="#icon-liked"/></svg>';
    heart.style.left = `${(Math.random() * 2 - 1) * 16}px`;
    heart.style.top = `${(Math.random() * 2 - 1) * 8}px`;
    heart.style.setProperty('--hsize', `${(9 + Math.random() * 5).toFixed(1)}px`);
    heart.style.transform = `translate(-50%, -50%) rotate(${((Math.random() * 2 - 1) * 22).toFixed(0)}deg)`;
    fx.appendChild(heart);
  }
  document.body.appendChild(fx);
  setTimeout(() => fx.remove(), 1100);
}

// 赞助页淡粉色主题：和航海配色一样，只换承载页面的屏，离开就收回
function sponsorScreenEls() {
  const app = document.getElementById('appScreen');
  return isDualLayout() ? [app] : [app, document.getElementById('screen')];
}

function applySponsorTheme(on) {
  const els = sponsorScreenEls().filter(Boolean);
  if (!els.length || els.every((sc) => sc.classList.contains('sponsor') === on)) return;
  els.forEach((sc) => sc.classList.add('no-theme-trans'));
  els.forEach((sc) => sc.classList.toggle('sponsor', on));
  void els[0].offsetWidth;
  els.forEach((sc) => sc.classList.remove('no-theme-trans'));
}

function syncSponsorTheme() {
  applySponsorTheme($('sponsorView')?.style.display === 'flex');
}
window.addEventListener('view-changed', syncSponsorTheme);

function openSponsorImage() {
  document.getElementById('sponsorImageMask')?.remove();
  const mask = document.createElement('div');
  mask.id = 'sponsorImageMask';
  mask.className = 'sponsor-image-mask';
  mask.innerHTML = `<div class="sponsor-image-box">
    <img src="${SPONSOR_IMAGE}" alt="爱发电支持">
    <div class="sponsor-image-hint">点击空白处关闭</div>
  </div>`;
  document.body.appendChild(mask);
  const img = mask.querySelector('img');
  if (img) allowImageSave(img);
  const close = () => {
    window.removeEventListener('view-changed', close);
    mask.remove();
  };
  mask.addEventListener('click', (e) => { if (e.target === mask) close(); });
  window.addEventListener('view-changed', close);
}

export function showSponsorView() {
  pushNav('sponsorView');
  const content = $('sponsorContent');
  if (!content) return;
  const firstChar = (s) => Array.from(String(s.name || '').trim())[0] || '';
  const sortedSponsors = SPONSORS.slice().sort((a, b) => {
    const fa = firstChar(a);
    const fb = firstChar(b);
    return fa.localeCompare(fb, 'zh-Hans-CN') || String(a.name || '').localeCompare(String(b.name || ''), 'zh-Hans-CN');
  });
  const list = sortedSponsors.length
    ? `<div class="sponsor-list">${sortedSponsors.map(s => {
        const vars = [];
        if (Array.isArray(s.colors) && s.colors.length >= 2) {
          vars.push(`--card-a:${escapeTutorialText(s.colors[0])}`, `--card-b:${escapeTutorialText(s.colors[1])}`);
        }
        if (s.ink) vars.push(`--card-ink:${escapeTutorialText(s.ink)}`);
        if (s.stripe) vars.push(`--card-stripe:${escapeTutorialText(s.stripe)}`);
        const style = vars.length ? ` style="${vars.join(';')}"` : '';
        return `<div class="sponsor-row"${style}>
          <span class="sponsor-person">
            ${s.icon ? `<img class="sponsor-icon" data-sponsor-icon="${escapeTutorialText(s.icon)}" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="${escapeTutorialText(s.name)}">` : ''}
            <span class="sponsor-name">${escapeTutorialText(s.name)}</span>
          </span>
          ${s.note ? `<span class="sponsor-note">${escapeTutorialText(s.note)}</span>` : ''}
        </div>`;
      }).join('')}</div>`
    : `<div class="sponsor-empty">感谢每一位支持者。名单整理中，若你已赞助但未列出，请联系作者补充。</div>`;
  content.innerHTML = `
    <div style="text-align:center;padding:8px 0 8px;">
      <div style="font-size:16px;font-weight:700;">赞助者鸣谢</div>
      <div style="font-size:10px;opacity:0.6;margin-top:2px;">非常感谢每一份支持！</div>
    </div>
    <div style="font-size:11px;line-height:1.9;">
      <p style="margin:2px 0;text-align:center;">赞助完全自愿，不影响游戏内容。</p>
      <p style="text-align:center;margin:8px 0 2px;"><img class="sponsor-qr" id="sponsorQr" src="${SPONSOR_IMAGE}" alt="爱发电支持"></p>
      <p style="text-align:center;margin:6px 0;"><span class="sponsor-support-link" id="sponsorLink"><svg class="sponsor-support-icon" viewBox="0 0 1322 1024" aria-hidden="true"><path d="M495.899049 634.906371c-17.304811 0-31.251971 13.947161-31.251971 31.251971S478.594238 697.410314 495.899049 697.410314c17.304811 0 31.251971-13.947161 31.251971-31.251972 0-17.304811-13.947161-31.251971-31.251971-31.251971zM790.855671 728.662285c-17.304811 0-31.251971 13.947161-31.251972 31.251971s13.947161 31.251971 31.251972 31.251972 31.251971-13.947161 31.251971-31.251972c0-17.04653-13.947161-30.993691-31.251971-31.251971z" fill="currentColor"></path><path d="M1262.99289 719.622459c-13.430599-8.264984-28.927445-13.430599-44.68257-14.980284 34.867902-84.974368 57.080047-196.293374-18.596215-306.837537-115.193217-168.657333-280.75118-256.73107-491.766556-260.863562-60.179416-1.291404-130.948343 1.549685-205.849762 4.649054-87.040614 3.35765-203.008673 8.006703-281.526023 1.549684 15.755126-8.523265 32.543375-16.788249 47.007098-23.761829 55.530362-27.119479 98.921529-48.04022 84.457807-85.232649-7.748423-21.695583-30.218848-33.059937-67.411277-34.09306C206.624604-1.755689 37.967271 43.443443 7.748423 119.636265c-17.04653 42.874605-19.887618 125.524447 152.902206 198.876182 71.027208 30.218848 271.969635 66.894715 349.453861 74.643138 17.563091 1.549685 34.867902 5.165615 51.397871 11.364353-17.821372 11.622634-35.901025 24.02011-54.238959 36.417586-31.768533-18.079653-83.941245-39.516955-122.683358-13.172318-14.463722 9.298107-23.503549 25.053233-24.02011 42.358044-0.516562 21.179022 12.397476 42.099763 26.861198 58.629731-57.080047 45.715694-103.312302 89.881703-119.84227 123.974762-18.337934 41.841482-25.828075 110.544163 8.523265 177.438879 43.391167 84.974368 138.955046 144.120661 284.625391 176.147474 190.352916 41.583202 354.619476 4.132492 463.355674-53.205835 60.437697-32.026814 103.570583-69.994085 124.233043-103.828864 6.457019 2.066246 12.914038 4.132492 19.629338 6.198738 9.298107 2.841088 18.596214 5.682177 27.37776 8.781546 28.669164 10.072949 60.695977 8.523265 85.232649-3.61593l1.291403-0.774843c17.821372-9.039826 31.510252-25.053233 37.708991-44.166009 15.238565-51.139589-29.444006-79.033911-56.563486-96.08044z m-811.776412-239.684541l-17.30481 12.655757c-5.165615-5.165615-9.814669-11.106072-13.430599-17.563091 6.7153-2.066246 18.337934 0.258281 30.735409 4.907334zM1262.99289 798.139808c-1.291404 3.874211-4.132492 6.97358-9.298107 9.814669-10.33123 5.165615-25.569795 5.423896-39.258675 0.774842-9.298107-3.35765-19.371057-6.457019-29.444006-9.556388-18.596214-5.682177-49.848186-15.238565-55.788643-22.470426-9.814669-12.914038-28.152602-15.755126-41.32492-5.940457s-15.755126 28.152602-5.940458 41.324921c3.615931 4.390773 7.490142 8.264984 12.139196 11.622634-44.940851 62.245662-242.267348 186.220424-521.468844 125.007885-125.782728-27.636041-210.498815-77.742507-244.850155-145.412065-24.794952-48.815063-19.112776-98.921529-7.231861-126.299289 34.09306-71.027208 280.75118-234.518925 438.30244-327.241716 13.947161-8.264984 18.596214-26.344637 10.33123-40.291798s-27.119479-19.629337-40.291797-10.33123c-12.655757 7.490142-55.788643 33.059937-111.060725 68.186119-18.596214-12.655757-50.881309-27.894322-102.537459-33.059936-81.874999-8.264984-270.936512-44.42429-332.149051-70.252366C139.471608 245.418993 40.033517 196.34565 61.987381 141.073568c5.165615-12.914038 29.185725-33.576498 81.100157-53.464116 35.384463-13.430599 72.318611-22.470426 109.769321-27.119479l-11.622634 5.682176c-35.384463 17.304811-73.868296 36.417586-99.954652 59.146293-1.807965-1.033123-3.615931-2.324527-5.165615-3.874211-10.847792-11.622634-29.185725-12.397476-41.06664-1.291404l-0.516562 0.516561c-11.880915 11.106072-12.139195 29.702287-1.033123 41.583202 10.589511 11.106072 26.086356 19.371057 45.715694 25.569795 0.774842 0.258281 1.291404 0.516562 2.066246 0.774842 68.702681 21.179022 190.611197 18.596214 362.367899 11.622634 74.126577-2.841088 144.120661-5.682177 202.492111-4.649054 193.710566 3.874211 339.122631 80.841876 444.75946 235.552049 64.828469 95.047318 41.583202 188.544951 4.390773 269.903388-4.649054-3.615931-9.039826-7.748423-12.655757-12.139195-10.33123-12.397476-28.669164-14.463722-41.324921-4.649054-12.655757 10.072949-14.722003 28.669164-4.649054 41.324921 5.940457 7.490142 36.675867 42.874605 74.643138 39.775236h2.066246c1.291404-0.258281 2.324527 0 3.615931-0.258281 25.828075-4.649054 42.358044-3.615931 57.596608 6.198738 20.40418 12.914038 30.218848 20.40418 28.410883 26.861199z" fill="currentColor"></path></svg>请我喝杯咖啡</span></p>
      <div style="margin:12px 0 4px;padding-top:8px;border-top:1px dashed rgba(var(--ui-color-rgb),0.2);"><b>赞助者名单</b></div>
      ${list}
    </div>`;
  const qr = content.querySelector('#sponsorQr');
  if (qr) {
    qr.addEventListener('click', openSponsorImage);
    allowImageSave(qr);
  }
  content.querySelectorAll('[data-sponsor-icon]').forEach(img => {
    const poke = getPokemonByIndex(img.dataset.sponsorIcon);
    if (poke) tryLoadPokemonIcon(img, poke);
  });
  content.querySelector('#sponsorLink')?.addEventListener('click', () => openExternalUrl(SPONSOR_URL));
  content.querySelectorAll('.sponsor-row').forEach(row => {
    row.addEventListener('click', (event) => popSponsorHearts(event, row));
  });
  showView('sponsorView');
}

// ===== 版权声明 =====
export function showDeclarationView() {
  pushNav('declarationView');
  const content = $('declarationContent');
  content.innerHTML = `
    <div style="text-align:center;padding:14px 0;">
      <div style="font-size:16px;font-weight:700;">口袋挂机</div>
      <div style="font-size:10px;opacity:0.6;margin-top:2px;">POKEMON IDLE · 粉丝自制挂机游戏</div>
    </div>
    <div style="font-size:11px;line-height:1.9;">
      <p style="margin:6px 0;"><b>作者</b>：@ZTMYO</p>
      <p style="margin:6px 0;"><b>项目地址</b>：<span id="declarationLink" style="text-decoration:underline;cursor:pointer;">github.com/ZTMYO/PokeIdle</span></p>
      <p style="margin:12px 0 4px;padding-top:8px;border-top:1px dashed rgba(var(--ui-color-rgb),0.2);"><b>免费游玩 · 禁止倒卖</b></p>
      <p style="margin:4px 0;">本游戏<b>完全免费</b>，作者未在任何渠道出售或授权出售。凡以「付费下载 / 激活码 / 会员 / 代充 / 众筹」等名义向你收费的，均与作者无关，<b>请勿付款</b>并向平台举报。</p>
      <p style="margin:4px 0;">任何人不得将本游戏（含改名、换图标后的版本）打包售卖、网盘付费下载或引流变现。</p>
      <p style="margin:12px 0 4px;padding-top:8px;border-top:1px dashed rgba(var(--ui-color-rgb),0.2);"><b>版权声明</b></p>
      <p style="margin:4px 0;">宝可梦（Pokémon）及其相关角色、名称、标志、音乐、插图与动画，版权均归 Nintendo / Creatures Inc. / GAME FREAK inc. / The Pokémon Company 所有。</p>
      <p style="margin:4px 0;">本项目为个人学习与娱乐交流的粉丝作品，<b>非官方游戏，与官方无任何关联</b>，不用于任何商业用途。</p>
      <p style="margin:4px 0;">项目使用的宝可梦动画素材来自非官方社区资源（Pokémon Showdown），行走图素材来自 PMD SpriteCollab（CC BY-NC 4.0）；版权均归属其原始权利方，本项目不主张任何所有权。</p>
      <p style="margin:4px 0;">如涉及侵权，请联系作者删除相关内容。</p>
    </div>
  `;
  content.querySelector('#declarationLink')?.addEventListener('click', () => {
    const url = 'https://github.com/ZTMYO/PokeIdle';
    if (window.__POKEIDLE_MOBILE__?.openExternal) window.__POKEIDLE_MOBILE__.openExternal(url);
    else if (window.__TAURI__?.opener?.openUrl) window.__TAURI__.opener.openUrl(url);
    else window.open(url, '_blank');
  });
  showView('declarationView');
}

