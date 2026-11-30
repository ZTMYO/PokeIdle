// ===== 口袋挂机 - 入口模块 =====
// 启动兜底据此区分「加载慢」和「主脚本没跑起来」
window.__POKEIDLE_BOOTED__ = true;
// 禁用全局右键菜单（桌面端 webview 的原生右键菜单）
document.addEventListener('contextmenu', e => e.preventDefault());
import { CATCH_RATES, SAVE_INTERVAL, ITEM_RATES, ITEM_NAMES, ROAD_SPECIAL_CHANCE, ROAD_WIDTH_MIN, ROAD_WIDTH_MAX, ROAD_SWITCH_CYCLES, BIKE_RESTORE_MAX_GAP_MS, PX_PER_METER, AUTO_CATCH_BALLS_DEFAULT } from './config.js';
import { allPokemon, gameData, phase, currentEncounter, honeyBuffActive, charmBuffActive, blockBuffActive, honeyCountdownEnd, charmCountdownEnd, honeyPausedRemaining, charmPausedRemaining, _autoCatching, _pokedexInLogView, _lastRegionId, gameTick, _fishing, setAllPokemon, setGameData, setPhase, setCurrentEncounter, setCurrentIsShiny, setEncounterBallsUsed, setCurrentEncounterBalls, setGameTick, pushNav, popNav, resetNav, setLastRegionId, setIdleMsgIdx, setCatchConfirmStep, setBlockBuffActive, setBlockRecipe, setBlockStartWalk, setBlockQuality, setQteState, getDefaultSave, saveGame, flushSave, getPokemonByIndex, trimEncounterLogs, ensureGpsState, restoreSessionState, flushBuffRecord, markBuffStateRestored, calcOffline, addSystemLog, getCurrentRegion, saveSessionState, setEncounterMsg, addPlaySeconds, addAwaySeconds, inMassZone, inTwistZone, setEncounterSource, setEncounterVariant, nextEncounterTimer , setSimClock, _eggHatching  } from './state.js';
import { migrateEncounterScores } from './scoring.js';
import { massTick, ensureMassInit as ensureMassInitEvents, twistTick, ensureTwistInit } from './events.js';
import { $, showView, updateTextBox, showConfirmBar, isIdleStageVisible, isPageHidden, applyUiMode, getUiMode, isUiMobile, isDualLayout, isStageView, getAppChannelView, closeAppArea, applyWindowBg, isEvolutionShowActive, isEggShowActive, applyCharSprites, updateBackpack, updateStats, setIdleCharacter, renderIncubatorView, updateIncubatorTimers, updateIncubatorBadge, setupFoodTooltip, setupOwnedTooltip, isIncubatorLogOpen, closeIncubatorLog, closeIncubatorEggView, relayoutStage } from './ui.js';
import { spawnItemDrop, hasActiveDrop, activateHoney, activateShinyCharm, restoreHoneyRecord, restoreCharmRecord, grantItem, cancelItemDrop, rollCandyMult, ensureEvoMeta, renewBuffLater, getHatchResultEntryId } from './items.js';
import { syncBlockVisual, startBlockCountdown, clearBlockCountdown, showMixerView } from './mixer.js';
import { scheduleNextEncounter, throwBall, fleeEncounter, goIdle, pauseAutoFleeTimer, showEncounter, tryAutoRefill, catchFilterResult, catchUpEncounters, settleEncounterForBackground, settleStaleEncounter, ensureEncounterTextBox, setEncounterAt, syncBattleMusic, encState, setEncPhase, autoCatch, healStuckBuffPause, getLastCatchEntryId } from './battle.js';
import { startIdleRotation } from './messages.js';
import { tryStartFishing, onRoadChanged, getFishingGuarantee, isFishingPending } from './fishing.js';
import { helperTick, showBerryView, catchUpHelper } from './berry.js';
import { startIntro, advanceIntro, confirmIntro } from './intro.js';
import { restorePokedex, setupRegionDropdown, setupStatusDropdown, setupTypeFilter,
  showPokedex, setupPokedexSearch, isPokedexLogsPage, backFromPokedexLogs } from './pokedex.js';
import { showRosterView, isRosterPicking, leaveRosterPicker, isRosterInDetail, isRosterDetailFromObtain, leaveRosterDetailToSource, restoreRosterList, isRosterDetailFromList, leaveRosterDetailToList, isRosterDetailJumpedToPokedex, returnRosterDetailFromPokedex, isRosterInMoveEdit, leaveMoveEditor, isBatchReleasing, cancelBatchRelease, openCrownPicker, openFeatherPicker } from './roster.js';
import { isTradeInDetail, restoreTradeList, showTradeView } from './trade.js';
import { showShopView, showSettingsView, showSystemLogs, showAchievementView, renderSystemLogs, applyWindowScale } from './views.js';
import { showPhoneView, refreshPhoneBadges, updatePhoneBadge, isPhoneEditing, exitEdit, showIncubatorView } from './phone.js';
import { gpsAddDistance, showGpsView, setRoamEnabled, startBikeTarget, abandonBikeTarget, dropRideRoute } from './gps.js';
import { closeShareCardIfOpen } from './share-card.js';
import { closePlayerCardSetupIfOpen } from './player-card.js';
import { initAudio, playRegion, playCycling, endCycling, stopVictory, stopCongratulation, setMusicEnabled, isMusicEnabled, setSplashLocked, setShowCardOnEncounterEnd, setBattleMusic, setSfxEnabled } from './audio.js';
import { restoreMusicMode } from './music.js';
import { startTelemetry } from './telemetry.js';
import { ensureBounty, updateBountyBadge, isBountyInTrade, restoreBountyList } from './bounty.js';
import { isNurseryPicking, leaveNurseryPick, isNurseryEggView, leaveNurseryEggView, isNurseryFavView, leaveNurseryFavView, isEggBatchDiscarding, cancelEggBatchDiscard, showNurseryView } from './nursery.js';
import { isTrainPicking, leaveTrainPick, showTrainView } from './train.js';
import { isDispatchPicking, leaveDispatchPick, processDispatch } from './dispatch.js';
import { retreatBattle, isBattleActive, isBattleSettled, restoreBattleTier, clearBattleTier, isLogOpen, closeLogPage, syncLogTitle, showBattleView } from './battle-view.js';
import { backFromBattlePick, isBattlePicking, migrateTeams, isTeamEditing, closeTeamEdit, isTeamPicking, leaveTeamPick, showTeamView } from './team.js';
import { showCasinoView } from './casino.js';
import * as road from './road.js';
import { startSkyBg } from './sky-bg.js';
import { initBackgroundCatchup, startBackgroundCatchup, notifyAppState, bgCatchupEnabled, bgAway, bgTakeAccum, bgTakeBike, bgTakeBuffRemainingMs, bgPeekAccum, bgTakeStatSeconds, bgInBackground } from './background-catchup.js';
import { startEventRefresh } from './server-events.js';
import { startActivityRefresh } from './activity.js';
import { startLotteryRefresh } from './lottery.js';
import { DEV } from './build-info.js';
import { initLongPress } from './long-press.js';

// iOS Safari 不派发 contextmenu，长按功能要靠合成长按兜底（只在 iOS 启用）
initLongPress();

// 开发态直服 src 时，清掉同源残留的 Service Worker / Cache Storage：
// 之前在同一地址跑过发布包，SW 会一直从缓存喂旧 JS，刷新也看不到 src 的改动。
if (DEV && typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
  try {
    navigator.serviceWorker?.getRegistrations?.().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
    if (typeof caches !== 'undefined') caches.keys().then((ks) => ks.forEach((k) => caches.delete(k))).catch(() => {});
  } catch (_) {}
}

let ROAD_PRESETS = null;
let ROAD_ALL = []; // 真正能当路段用的下标（road-data.json 里还混着场景地图，见下面筛选）
const SCENE_MAPS = new Set(['intro', 'train', 'nursery', 'casino', 'casino2']); // 与场景渲染器按名字取用的那几个一致
let ROAD_LAND = [];   // 普通陆地路段池（无垂钓点、非自行车道）
let ROAD_WATER = [];  // 水域路段池（有垂钓点，可钓鱼）
let ROAD_BIKE = [];   // 自行车道路段池（不遇敌、不拾取、快速推进里程）
window.__introActive = false; // 开场剧情进行中（gate 挂机推进，拦截箭头/确认点击）
let _roadIdx = 0;
let _roadCycleStart = 0;
let _pendingBike = null; // 过渡加载时暂存新路段的骑行状态，待过渡完成后应用

function _randomWidth() {
  // prob（随机生成）道路长度在 [ROAD_WIDTH_MIN, ROAD_WIDTH_MAX] 间均匀随机
  return ROAD_WIDTH_MIN + Math.floor(Math.random() * (ROAD_WIDTH_MAX - ROAD_WIDTH_MIN + 1));
}

function loadRoad(idx, useTransition, saved) {
  const p = ROAD_PRESETS[idx];
  // 先随机一段长度，再按类型处理：
  // fixed 向上取整到瓦片行宽的整数倍后循环拼接；prob 直接用随机长度逐格生成
  const base = _randomWidth();
  let game;
  if (p.type === 'fixed') {
    const rowLen = p.game.tiles[0]?.length || p.game.width;
    game = { ...p.game, width: rowLen * Math.max(1, Math.ceil(base / rowLen)) };
  } else {
    game = { ...p.game, width: base };
  }
  if (useTransition) {
    if (p.type === 'prob') road.transitionToProb(game);
    else road.transitionTo(game);
  } else {
    if (p.type === 'prob') road.loadProb(game);
    else road.load(game);
  }
  road.setPlace(p.game.place || '');
  road.setFishingRow(p.game.fishingRow || 0);
  // 过渡加载时暂存新路段的骑行状态：过渡期间保持当前骑行/行走状态，
  // 等旧路段完全滑出后再切换，避免自行车道还没骑到头就提前结束骑行
  if (useTransition) {
    _pendingBike = !!p.game.bike;
  } else {
    _pendingBike = null;
    // 大量出没/时空扭曲事件区域内强制非骑行：刷新/初始化恢复时，若玩家正停在事件点
    // 而恢复的场景是自行车场景，避免刷新后站在事件点却在骑行（事件区域内不轮播，
    // 非过渡加载只发生在初始化/刷新恢复）
    road.setBike((inMassZone() || inTwistZone()) ? false : !!p.game.bike);
    // 骑行音乐：自行车道播放骑行曲，离开后恢复地区曲
    if (road.isBike()) playCycling();
    else endCycling();
  }
  // 刷新页面恢复路段时，若该路段本次循环已钓过则不再强制触发
  onRoadChanged(p.game.fishingRow || 0, { fished: !!saved?.fished });
  road.resetScroll();
  _roadCycleStart = 0;
}

// 过渡中新道路滑到角色脚下即切换骑行/行走，自行车道骑到头才下车
road.onTransitionCharReach(() => {
  if (_pendingBike === null) return;
  const wasRoadBike = road.isRoadBike();
  // 大量出没/时空扭曲事件区域内强制非骑行：场景是动态轮播的，玩家可能在到达事件点前
  // 场景恰好是自行车场景（过渡已触发、_pendingBike=true）；若此时过渡完成应用
  // 骑行状态，玩家会站在事件点却无法遭遇事件宝可梦。事件区域内一律忽略目标场景骑行状态。
  road.setBike((inMassZone() || inTwistZone()) ? false : _pendingBike);
  _pendingBike = null;
  // 离开随机自行车路段：结算「自行车 ×1」（手动骑行中不结算，避免路段切换误发/打断）
  if (wasRoadBike && !road.isRoadBike() && !road.isManualBike()) {
    grantItem('bike', 1);
  }
  if (road.isBike()) playCycling();
  else endCycling();
  setIdleCharacter('walk');
  updateBackpack(); // 自动进出自行车道时，增益道具槽位跟着置灰/恢复
});

// 手动骑行状态变更（上车/下车）：同步骑行音乐、角色外观、速度、日志与存档
let _silentBikeRestore = false; 
road.onManualBikeChanged(v => {
  if (!_silentBikeRestore) {
    if (v) addSystemLog('bike_ride', {});
    else addSystemLog('bike_stop', {});
  }
  _silentBikeRestore = false;
  gameData.manualBike = !!v; // 随主存档持久化（saveGame 兜底），刷新/重开可恢复骑行状态
  if (road.isBike()) playCycling();
  else endCycling();
  setIdleCharacter('walk'); // 重新应用骑行/走路外观与速度（isBike 已含手动骑行）
  // 骑行中自行车槽位半透明、数量显示「下车」（下车后恢复数量）
  const slot = document.querySelector('.bag-slot[data-item="bike"]');
  const qtyEl = document.getElementById('bag-bike');
  if (slot && qtyEl) {
    if (v) { slot.classList.add('disabled'); qtyEl.textContent = '下车'; }
    else { slot.classList.remove('disabled'); qtyEl.textContent = gameData.items['bike'] || 0; }
  }
  // 骑行中（手动/自动自行车道）增益道具由 updateBackpack 统一置灰；buff 生效中保持
  updateBackpack();
  updateStats();
  saveGame();
});

// 依次按 水域/自行车道 → 普通陆地 抽取下一段路：
// ROAD_SPECIAL_CHANCE 概率出特殊路段，其中水域与自行车道对半开，
// 目标子池为空时换另一个子池，两个都空则退回普通陆地。
function _pickNextRoad() {
  let pool = ROAD_LAND;
  // 水 / 飞行·妖精随从把特殊路段的倾向推到自己那一侧
  const waterPref = window.__followerBoostMechanic?.('roadWaterPref', 0.5) ?? 0.5;
  const specialChance = window.__followerBoostMechanic?.('roadSpecialChance', ROAD_SPECIAL_CHANCE) ?? ROAD_SPECIAL_CHANCE;
  if (ROAD_WATER.length + ROAD_BIKE.length > 0 && Math.random() < specialChance) {
    pool = Math.random() < waterPref
      ? (ROAD_WATER.length > 0 ? ROAD_WATER : ROAD_BIKE)
      : (ROAD_BIKE.length > 0 ? ROAD_BIKE : ROAD_WATER);
  }
  if (pool.length === 0) pool = ROAD_ALL; // 目标池为空时退回全部真路段
  if (pool.length === 1) return pool[0];
  let next;
  do { next = pool[Math.floor(Math.random() * pool.length)]; } while (next === _roadIdx);
  return next;
}

// ---------- 返回按钮 ----------
function goBack() {
  stopVictory(); // 任何返回离开当前视图：若胜利/抓捕音效还在播则立即停止（无播放时无副作用）
  if (closeShareCardIfOpen()) return; // 分享图预览开着：返回只关预览层，不穿透到底层页面
  if (closePlayerCardSetupIfOpen()) return; // 名片昵称/性别弹框开着：返回只关弹框
  if (document.getElementById('gameRulesOverlay')) { document.getElementById('gameRulesOverlay').remove(); return; }
  if (document.getElementById('tutorialSearchPanel') || document.getElementById('tutorialCtxMenu')) {
    document.getElementById('tutorialSearchPanel')?.remove();
    document.getElementById('tutorialCtxMenu')?.remove();
    return;
  }
  // 经验糖果使用场景浮层：返回 = 取消并关闭场景（按进入来源回详情页/主界面）
  if ($('expCandyView')?.style.display === 'flex') {
    import('./exp-candy.js').then(m => m.cancelExpCandyScene());
    return;
  }
  // 手机桌面编辑态：返回 = 先退出编辑态，不离开手机页
  if (isPhoneEditing()) { exitEdit(); return; }
  // 手机页面是导航的"安全出口"：无论之前从哪进来、栈里压了什么，在手机页点返回一律回挂机页
  if ($('phoneView')?.style.display === 'flex') {
    resetNav();
    closeAppArea(); // 手游双屏：下半屏回到手机首页
    showView('idleView');
    return;
  }
  // 战斗中点击标题栏返回 = 撤退（配队替换模式在 teamView，返回只取消替换）
  if (isBattleActive() && $('battleView')?.style.display === 'flex') {
    retreatBattle();
    return;
  }
  // 孵蛋动画独立页（appTitle 显示"孵化"）：返回回孵蛋器页面，不弹导航栈（孵化页未压栈）；
  // 动画进行中则由 hatchFromIncubator 的后台结算兜底，完成后自动恢复挂起遭遇 / 回到空闲
  if ($('hatchView')?.style.display === 'flex') {
    stopCongratulation(); // 立即停止祝贺音效，避免残留
    $('catchConfirmBtns').style.display = 'none';
    setCatchConfirmStep(false);
    renderIncubatorView();
    showView('incubatorView');
    return;
  }
  // 孵化全部独立页（appTitle 显示"孵化全部"）：动画进行中锁定不可退出；
  // 全部播完（确认条已弹）时点返回 = 确认离开，回孵蛋器页面（未压栈）
  if ($('hatchAllView')?.style.display === 'flex') {
    import('./items.js').then(m => m.leaveHatchAllPage());
    return;
  }
  // 放入蛋独立页：点击标题栏返回孵蛋器
  if ($('incubatorEggView')?.style.display === 'flex') { closeIncubatorEggView(); return; }
  // 随从图鉴页：返回随从页
  if ($('followerDexView')?.style.display === 'flex') { import('./follower.js').then(m => m.closeFollowerDexView()); return; }
  // 战斗替换选择页（teamView）：主动替换 → 取消选择回战斗操作界面；倒下换人 → 直接撤退回对战列表
  if (isBattlePicking() && $('teamView')?.style.display === 'flex') {
    if (backFromBattlePick()) retreatBattle();
    return;
  }
  // 仓库选取模式（配队/训练点击空位进入）：返回恢复来源页
  if (isRosterPicking() && $('rosterView')?.style.display === 'flex') { leaveRosterPicker(); return; }
  // 批量放生模式：返回 = 取消批量放生（留在仓库列表）
  if (isBatchReleasing() && $('rosterView')?.style.display === 'flex') { cancelBatchRelease(); return; }
  // 手动配招独立页：返回回个体详情
  if (isRosterInMoveEdit() && $('moveEditView')?.style.display === 'flex') { leaveMoveEditor(); return; }
  // 详情页跳转图鉴（第 4 层子页）：返回先回详情页，再按详情返回逻辑走
  if (isRosterDetailJumpedToPokedex()) { returnRosterDetailFromPokedex(); return; }
  // 相遇日志独立页：返回先回它所属的图鉴详情
  if (isPokedexLogsPage()) { backFromPokedexLogs(); return; }
  if (_pokedexInLogView && $('pokedexView')?.style.display === 'flex') { restorePokedex(); return; }
  // 从悬赏提交/交换选择列表进入的详情，或「仓库情况」列表搜索（无详情）：按返回直接回来源视图
  if (isRosterDetailFromList() && $('rosterView')?.style.display === 'flex') {
    leaveRosterDetailToList();
    return;
  }
  if (isRosterInDetail() && $('rosterView')?.style.display === 'flex') {
    // 仅当正显示仓库详情时按返回才离开详情；从详情跳设置/商店等压栈页面返回时走 popNav 回到详情本身
    if (isRosterDetailFromObtain()) { leaveRosterDetailToSource(); }
    else { restoreRosterList(); }
    return;
  }
  if (isTradeInDetail() && $('tradeView')?.style.display === 'flex') { restoreTradeList(); return; }
  // 悬赏提交列表：标题栏返回先回悬赏列表
  if (isBountyInTrade() && $('bountyView')?.style.display === 'flex') { restoreBountyList(); return; }
  // 收藏的蛋视图：返回先退回宝可梦蛋列表（两层子页都不压栈）
  if (isNurseryFavView()) { leaveNurseryFavView(); return; }
  // 蛋仓库批量丢弃：返回先退出批量模式，留在蛋列表
  if (isEggBatchDiscarding()) { cancelEggBatchDiscard(); return; }
  // 饲育屋蛋仓库视图：标题栏返回回饲育屋场地
  if (isNurseryEggView()) { leaveNurseryEggView(); return; }
  // 饲育屋放入列表：标题栏返回回饲育屋场地（选取页未压栈）
  if (isNurseryPicking()) { leaveNurseryPick(); return; }
  // 训练放入列表：标题栏返回回训练场地（放入页未压栈）
  if (isTrainPicking()) { leaveTrainPick(); return; }
  // 派遣放入列表：标题栏返回回派遣主列表（放入页未压栈）
  if (isDispatchPicking()) { leaveDispatchPick(); return; }
  // 配队"加入队伍"放入列表：标题栏返回回队伍编辑页（放入页未压栈）
  if (isTeamPicking()) { leaveTeamPick(); return; }
  // 结算页返回：回 NPC 战斗列表（与「返回列表」按钮一致），不弹栈（列表页仍在 battleView 内）
  if (isBattleSettled() && $('battleView')?.style.display === 'flex') {
    import('./battle-view.js').then(m => m.showBattleView());
    return;
  }
  // 神经衰弱牌桌：返回 = 结算本局（币照给）并回活动页
  if ($('memoryView')?.style.display === 'flex') { import('./memory-game.js').then(m => m.leaveMemoryGame()); return; }
  // 鸟了个鸟：返回 = 结算本局（币照给）并回活动页
  if ($('birdView')?.style.display === 'flex') { import('./bird-game.js').then(m => m.leaveBirdGame()); return; }
  // 宝可连线：返回 = 本局作废（不给气球）并回活动页
  if ($('flowView')?.style.display === 'flex') { import('./flow-game.js').then(m => m.leaveFlowGame()); return; }
  // 电力输送：返回 = 本局作废（不给气球）并回活动页
  if ($('powerFlowView')?.style.display === 'flex') { import('./power-flow.js').then(m => m.leavePowerFlowGame()); return; }
  // 猜宝可梦：返回 = 回活动页（气球在答对时就记过了，不用结算）
  if ($('guessView')?.style.display === 'flex') { import('./guess-game.js').then(m => m.leaveGuessGame()); return; }
  // 甜蜜工坊：返回 = 结算这一轮（币照给）并回活动页
  if ($('sweetView')?.style.display === 'flex') { import('./sweet-game.js').then(m => m.leaveSweetGame()); return; }
  // 符文寻踪：返回 = 本局作废（不给气球）并回活动页
  if ($('treasureView')?.style.display === 'flex') { import('./treasure-game.js').then(m => m.leaveTreasureGame()); return; }
  // 老虎机：返回 = 回游戏厅（奖励在转动时已入账）
  if ($('slotMachineView')?.style.display === 'flex') { import('./slot-machine.js').then(m => m.leaveSlotMachineGame()); return; }
  // 海豹滑冰：返回 = 本局作废（不给气球）并回活动页
  if ($('sealView')?.style.display === 'flex') { import('./seal-slide.js').then(m => m.leaveSealGame()); return; }
  // 球球归位：返回 = 本局作废（不给气球）并回活动页
  if ($('ballHomeView')?.style.display === 'flex') { import('./ball-home.js').then(m => m.leaveBallHomeGame()); return; }
  const target = popNav();
  // 手游双屏：弹回舞台页时下半屏若还停在 app 页面，退回手机首页
  if (isDualLayout() && isStageView(target) && getAppChannelView() !== 'phoneView') {
    closeAppArea(); // 下半屏回手机首页：重建图标/红点，并把当前页记为手机首页（入口高亮）
    return;
  }
  if (target === 'battleView') {
    // 战斗替换选择中从 teamView 跳设置/商店返回：恢复替换选择页，不打断替换
    if (isBattlePicking()) {
      import('./team.js').then(m => { m.rerenderTeamView(); showView('teamView'); });
      return;
    }
    // 战斗进行中：回到战斗页继续（不中断战斗）
    if (isBattleActive()) {
      showView('battleView');
      restoreBattleTier(); // 战斗页重新显示：恢复 NPC 难度边框色
      syncLogTitle(); // 记录页还开着则恢复「对战记录」标题（设置页返回场景）
    } else {
      // 战斗已结束（结算页）或列表页：与「返回列表」按钮一致，回到 NPC 战斗列表
      import('./battle-view.js').then(m => m.showBattleView());
    }
    return;
  }
  if (target === 'rosterView' && isRosterInMoveEdit()) {
    // 配招独立页跳设置/商店返回：恢复配招页（配招页未压栈）
    import('./roster.js').then(m => { m.renderMoveEditor(); showView('moveEditView'); });
    return;
  }
  showView(target);
  // 其它情况（含挑战结算页返回）：清除屏幕难度背景色，避免其它页面沿用战斗配色
  clearBattleTier();
  // 返回手机主页时兜底同步红点（showView 不重建页面，避免漏刷新）
  if (target === 'phoneView') { refreshPhoneBadges(); }
}

// ---------- 背包点击 ----------
// 使用自行车：骑行中再点 = 手动下车；待选骑行目的地中再点 = 放弃待选（未消耗）；
// 有存货且未骑行 = 进入待选骑行目的地（停止当前导航 + 跳转导航页，玩家选好目的地才消耗 1 个上车）。
// 上车前先取消面前滑入/拾取中的道具，保证骑行界面干净（遇敌中不可使用，见 onBagClick）。
function tryUseBike() {
  if (road.isManualBike()) {
    // 骑行中再点 = 手动下车：弹二次确认，下车不返还已消耗的自行车道具
    showConfirmBar('确认下车？不返还自行车', () => { road.setManualBike(false); }, null, { host: $('appScreen') });
    return;
  }
  if (gameData.gps.pendingBike) {
    // 待选中再点：放弃选择，恢复进入待选前的导航（未消耗道具，下次再点重新进入待选）
    abandonBikeTarget();
    return;
  }
  if ((gameData.items['bike'] || 0) <= 0) return;
  cancelItemDrop({ collect: true }); // 上车前清掉面前的掉落演出，但这一件照常收下（不能白丢）
  startBikeTarget();
}

// 告别场景（放生确认/悬赏提交/交换展示）是否打开：期间锁定顶部导航、底部三区与背包，防止误点打断流程
const isGoodbyeActive = () => $('goodbyeView')?.style.display === 'flex';
// 全屏确认场景总锁：告别/派遣结算/孵蛋动画/经验糖/批量放生期间，
// 顶部导航、底部三区、标题返回、全局快捷键一律禁用，防止误触打断流程。
// 注意：NPC 对战（isBattleActive）不在此列——战斗中的「撤退」是合法操作（标题返回/Esc 均可），
// 跳转锁定由各入口自己的 isBattleActive() 拦截单独负责（header/footer 已实现）
const isModalLocked = () =>
  $('goodbyeView')?.style.display === 'flex' ||
  $('dispatchResultView')?.style.display === 'flex' ||
  $('hatchView')?.style.display === 'flex' ||
  $('hatchAllView')?.style.display === 'flex' ||
  $('evoView')?.style.display === 'flex' ||
  $('stirView')?.style.display === 'flex' ||
  $('expCandyView')?.style.display === 'flex' ||
  (isBatchReleasing() && $('rosterView')?.style.display === 'flex');

const slotWheelLocked = () => !!window.__SLOT_WHEEL_LOCK__;

function onBagClick(itemKey) {
  if (slotWheelLocked()) return;
  // 告别场景中锁定背包：禁止点击任何道具
  if (isGoodbyeActive()) return;
  if (phase === 'encounter') {
    // 遇敌中可点击神秘蛋：直接跳孵蛋器（省掉「手机→孵蛋器」两步，没蛋也允许），返回由 showView 自动回战斗页
    if (itemKey === 'mystery-egg') {
      pushNav('incubatorView');
      showView('incubatorView');
      renderIncubatorView();
      return;
    }
    // 遇敌中可点击经验糖果：与放生同理，遭遇转后台自动处理，打开仓库选取宝可梦使用
    if (itemKey === 'exp-candy') {
      import('./exp-candy.js').then(m => m.openExpCandyPicker());
      return;
    }
    // 遇敌中可点击王冠：同经验糖果，打开仓库选取宝可梦使用
    if (itemKey === 'silver-crown' || itemKey === 'golden-crown') {
      openCrownPicker(itemKey);
      return;
    }
    // 遇敌中可点击虹色之羽：同王冠，打开污染宝可梦选取
    if (itemKey === '虹色之羽') {
      openFeatherPicker(itemKey);
      return;
    }
    // 遇敌中不可点击自行车（与甜甜蜜/护符同规则，防止误触放弃当前宝可梦）
    if (gameData.settings?.autoCatch) {
      // 遇敌过滤设为"暂停"的遭遇：停在战斗页等玩家手动丢球，不受自动选球配置限制
      const stoppedForManual = catchFilterResult() === 'stop';
      if (!stoppedForManual) {
        const balls = gameData.settings?.autoCatchBalls || {};
        const hasStock = ['poke-ball', 'ultra-ball', 'master-ball'].some(b => balls[b] !== false && (gameData.items[b] || 0) > 0);
        if (!hasStock) return;
      }
    }
    // 球数量为 0 也放行：throwBall 内部按自动补球配置决定补球或作废（手动模式同样生效）
    if (CATCH_RATES[itemKey]) {
      pauseAutoFleeTimer();
      throwBall(itemKey);
    }
    return;
  }
  if (phase !== 'idle') return;
  const isCrown = itemKey === 'silver-crown' || itemKey === 'golden-crown';
  const isRainbow = itemKey === '虹色之羽';
  // 钓鱼中禁止使用 buff/骑行道具/经验糖果/王冠（会与暂停的道路/角色状态冲突，经验糖果/王冠会打开选取页打断流程）
  if (_fishing && (itemKey === 'sweet-honey' || itemKey === 'shiny-charm' || itemKey === 'bike' || itemKey === 'exp-candy' || isCrown || isRainbow)) return;
  // 骑行中禁止使用增益道具（手动/自动自行车道；骑行速度已封顶且不遇敌，buff 无收益还浪费）
  if (road.isBike() && (itemKey === 'sweet-honey' || itemKey === 'shiny-charm')) return;
  // 钓鱼等待中禁止使用自行车/经验糖果/王冠（会与即将开始的钓鱼动画冲突）
  if ((itemKey === 'bike' || itemKey === 'exp-candy' || isCrown || isRainbow) && isFishingPending()) return;
  if (itemKey === 'sweet-honey') { activateHoney(); }
  else if (itemKey === 'shiny-charm') {
    if (charmBuffActive || honeyBuffActive) return;   // 生效中（槽位置灰）：不弹确认框
    // 保底只在普通野生遭遇生效，事件区/树果方块按当前场景换文案，避免误导
    let charmText = '使用闪耀护符？60秒内大幅提升闪光率，并保底遇到一只闪光宝可梦。';
    if (inMassZone() || inTwistZone()) {
      charmText = '使用闪耀护符？此处不会有普通野生遭遇，护符加成与保底都<b style="color:#b3261e">不生效</b>。';
    } else if (blockBuffActive) {
      charmText = '使用闪耀护符？60秒闪光加成照常，但方块吸引的那次遇敌不吃加成。';
    }
    showConfirmBar(charmText, () => {
      activateShinyCharm();
    }, null, { overlay: true });
  } else if (itemKey === 'bike') {
    tryUseBike();
  } else if (itemKey === 'mystery-egg') {
    // 点击背包神秘蛋：单纯跳转到孵蛋器查看（不放入槽位，没蛋也允许），返回由导航栈回到主界面
    pushNav('incubatorView');
    showView('incubatorView');
    renderIncubatorView();
  } else if (itemKey === 'exp-candy') {
    // 经验糖果：打开仓库选择目标宝可梦使用（库存为 0 时弹提示）
    import('./exp-candy.js').then(m => m.openExpCandyPicker());
  } else if (isCrown) {
    // 王冠：反向入口，打开仓库选取宝可梦使用（正门在个体详情页点「个体值」标题）
    openCrownPicker(itemKey);
  } else if (isRainbow) {
    // 虹色之羽：反向入口，只列污染宝可梦；正门在污染个体详情页点「外观：污染」行
    openFeatherPicker(itemKey);
  }
}
// 道具盒详情卡的「使用」按钮走同一个入口（等价于点背包槽位），避免 itembox ↔ main 循环依赖
window.__useBagItem = onBagClick;

// ---------- 游戏 Tick ----------
let _lastLogTs = -1; // 上次渲染时最新日志的时间戳（新日志或清空日志才会重渲染日志页）

// 后台停摆的秒数补记"挂机时长"：累计值与今日分别入账（跨 0 点只把今天那段算进今日）。
// 停摆期间游戏 tick 不跑，这两项统计只能在这里补，否则挂了一晚上数字不动
function creditAwaySeconds(sec) {
  const s = Math.round(sec || 0);
  if (!(s > 0) || !gameData?.stats) return;
  gameData.stats.totalPlaySeconds = (gameData.stats.totalPlaySeconds || 0) + s;
  addAwaySeconds(gameData, s);
}
// 后台挂机停摆记账与补发入口统一收敛在 background-catchup.js（含开关、visibilitychange 记账、
// 步态/buff 快照），onGameTick 只负责取秒数折算入账；安卓端可通过该模块的 BACKGROUND_CATCHUP 整体关闭
async function onGameTick() {
  if (window.__introActive) return; // 开场剧情期间不推进挂机
  // 自动补球：勾选的球为 0 时每秒自动补 1 个（便宜优先），背包数量即时可见（手动/自动都生效）
  tryAutoRefill();
  setGameTick(gameTick + 1);
  // 隐藏/最小化期间不逐秒计时：这段由 visibilitychange 记账、回前台统一补发，
  // 两处各记一遍会翻倍（窗口最小化时定时器不节流，只有浏览器标签页才会）
  // 原生切后台（安卓壳里 document.hidden 可能恒 false）时不逐秒计时，交给回前台的补记，
  // 否则同一段停摆会被 tick 和补记各记一遍
  if (!document.hidden && !bgInBackground()) {
    gameData.stats.totalPlaySeconds++;
    addPlaySeconds(gameData, 1); // 今日挂机时长（跨天自动清零重计）
  }
  // 招募帮手：在线秒数递减（离线不递减，天然离线暂停），到期终止并刷新农场页
  helperTick();
  // 同步真实行走距离：仅 idle 挂机时道路在滚动，遇敌/战斗/钓鱼不计
  const walked = road.takeDistance();
  // 行走秒数同样每 tick 就地取走：它是"时钟游标差值"，只在这里消费。放在挂机分支里取的话，
  // 骑行这种"道路在走但不产生掉落"的时段会攒到下车的那个 tick 一次性结算，变成道具爆发
  const walkSec = road.takeWalkSeconds();
  if (walked > 0) {
    gameData.stats.walkDistance = (gameData.stats.walkDistance || 0) + walked;
    // 导航由主角实际移动推进（跑步更快）
    gpsAddDistance(walked);
  }


  // 兜底自愈：遭遇态还在、遭遇对象却已经没了 → 说明收尾漏了，清掉它。
  // 不清就会卡死遇敌调度（调度那边只认"挂机中"）
  if (encState() && !currentEncounter) import('./battle.js').then((m) => m.setEncPhase(null));

  // 兜底自愈：战斗中遭遇已收尾（遭遇态清空），上屏却还停在遭遇画面
  // （表现是没贴图、也没文字框）→ 自己切回挂机，不用等玩家点任何按钮
  if (phase === 'battle' && !encState() && $('encounterView')?.style.display !== 'none') {
    import('./ui.js').then((m) => m.showView('idleView'));
  }

  // 兜底自愈：孵蛋页已经不在了、孵蛋流程却还挂在"演出中"（流程异常/被打断没走到收尾）→ 自己收尾。
  // 孵蛋演出不占 phase，所以这里看演出标志 + 页面是否还在
  if (_eggHatching && $('hatchView')?.style.display !== 'flex' && $('hatchAllView')?.style.display !== 'flex') {
    import('./items.js').then((m) => m.finalizeEggResultContext());
  }
  // 兜底自愈：遭遇在屏上却没有文字框（后台/恢复路径可能漏写）→ 补上
  ensureEncounterTextBox();

  const region = getCurrentRegion();
  if (region.id !== _lastRegionId) {
    setLastRegionId(region.id);
    addSystemLog('region_change', { region: region.name });
    playRegion(region.name); // 跨越地区边界 → 切换对应地区歌单
  }

  // 地区悬赏：跨过 0 点自动刷新（日期变化时重新生成，当天保持不变）
  ensureBounty();

  // 大量出没事件：生成 / 到期 / 事件宝可梦滚动出现
  massTick();
  // 时空扭曲事件：生成 / 到期 / 异时空宝可梦滚动出现
  twistTick();

  // 派遣后台推进：到点标记完成并触发 dispatch-changed，手机/标题栏红点即时点亮
  // （派遣页内 startTimer 也会每秒推进，此处覆盖派遣页未打开时的离线完成检测）
  processDispatch();

  // 日志页实时追加：放在挂机分支之前，遇敌/战斗期间主循环提前返回时也要刷
  if ($('systemLogView')?.style.display === 'flex') {
    const logs = gameData.systemLogs || [];
    const ts = logs.length ? logs[logs.length - 1].time : -1;
    if (ts !== _lastLogTs) {
      _lastLogTs = ts;
      const sv = $('systemLogView');
      const st = sv ? sv.scrollTop : 0;
      renderSystemLogs();
      if (sv) sv.scrollTop = st;
    }
  }

  // 屏幕上这只遭遇若跨了停摆（切后台/离线时它就在），结算时间要记回"切走那一刻"：
  // 否则系统日志/相遇日志里会写成回前台的时间，和相遇时刻差几十分钟
  if (phase !== 'idle') {
    const gap = bgPeekAccum();
    if (gap > 0) {
      setEncounterAt(Date.now() - gap * 1000);
      // 人确实挂着：这段时间先记挂机时长；收益补算的停摆秒数（_bgSecAccum）留在账上别消费——
      // 等这只遭遇处理完、回到挂机后走下面的正常分支补，否则挂机时长涨了、里程道具一点不动。
      // 时长取两个源的最大值（两源量的是同一段停摆，不能相加），顺带把 road 帧间隔兜底取走防重复计
      if (bgCatchupEnabled()) creditAwaySeconds(Math.max(bgTakeStatSeconds(), road.takeAfkSeconds()));
    }
    updateStats();
    return;
  }
  setEncounterAt(0); // 那只收完了：清掉跨界时间戳（之后补算自己会用模拟时钟）

  // 浏览器后台挂机补算：后台/最小化期间按当前速度折算里程直接入账，不播放动画；掉落按
  // "实际走路秒数 + 停摆秒数"折算。停摆秒数以 visibilitychange 记录的隐藏时长为主（农场等
  // 非道路页面也有效），road 帧间隔检测作兜底（Tauri 端若 visibility 不触发仍可补）。
  // 遇敌/钓鱼等 road 暂停时两者均为 0，不会误补。Tauri 端窗口可见时均不触发
  // 后台补发开关关闭时（如安卓沿用离线暂停哲学）停摆秒数不参与任何补算，主循环保持前台原行为
  const afkRoadSec = bgCatchupEnabled() ? road.takeAfkSeconds() : 0;   // road 帧间隔兜底（Tauri 最小化可能不发 visibilitychange）
  const afkSec = bgCatchupEnabled() ? Math.max(bgTakeAccum(), afkRoadSec) : 0;
  // 挂机时长补记：停摆期间没有 tick，逐秒累加走不到；离线那段的秒数由 calcOffline 记过，这里不重复
  if (bgCatchupEnabled()) creditAwaySeconds(Math.max(bgTakeStatSeconds(), afkRoadSec));
  // 骑行停摆期间不产生掉落/遭遇（骑行不遇敌、不拾取），里程仍按骑行速度补算：
  // 只把行走时段的停摆秒数计入掉落/遭遇补算，避免骑行结束瞬间的骑行秒数被误补
  const idleAfkSecRaw = bgTakeBike() ? 0 : afkSec;
  let catchUpLog = null; // 补发汇总：后台挂机补算时打印控制台便于核对
  if (afkSec > 0) catchUpLog = { afkSec: Math.round(afkSec), walk: 0, items: {} };
  // 遇敌补算先跑：撞上"暂停"就停在那只上，里程与掉落也按 stalledSec 截到暂停为止
  let grantSec = afkSec;
  let idleAfkSec = idleAfkSecRaw;
  if (catchUpLog) {
    const enc = await catchUpEncounters(idleAfkSecRaw, bgTakeBuffRemainingMs());
    if (enc) {
      catchUpLog.enc = enc;
      if (enc.stalledSec != null) {
        grantSec = Math.min(grantSec, enc.stalledSec);
        idleAfkSec = Math.min(idleAfkSec, enc.stalledSec);
      }
    }
  }
  if (afkSec > 0) {
    // 按当前步速（px/秒）折算里程，与前台推进速率一致
    const spd = road.getPxPerSec();
    const extraWalk = Math.floor(spd * grantSec);
    if (extraWalk > 0) {
      gameData.stats.walkDistance = (gameData.stats.walkDistance || 0) + extraWalk;
      gpsAddDistance(extraWalk);
      catchUpLog.walk = extraWalk;
    }
    // 里程/掉落/帮手已入账
    saveGame(); // 补算入账立即落盘，避免依赖 30 秒周期存档
    // 树果帮手补算：后台 rAF 停摆期间帮手在线时长/劳作暂停，恢复时按前台节奏补齐
    const helper = catchUpHelper(afkSec);
    if (helper && helper.ok) {
      catchUpLog.helper = { works: helper.works, ended: helper.ended, errored: helper.errored };
    }
  }

  // 自动捕捉兜底：遭遇还在、开着自动、不在演出里，却没在丢球 → 重新起一轮。
  // 演出会让 autoCatch 在入口直接返回，演出结束又没人再喊它，就会永久卡成"手动模式"
  if (gameTick % 30 === 0 && currentEncounter && gameData.settings?.autoCatch && !_autoCatching
      && encState() === 'encounter' && !isEggShowActive() && !isEvolutionShowActive()) {
    autoCatch();
  }

  // 遇敌调度心跳：计时器丢失时补排；事件区/钓鱼/自行车/有待开战记录时不排
  if (!nextEncounterTimer && !gameData.wildEncounter && !isFishingPending() && !inMassZone() && !inTwistZone() && !road.isBike()) {
    scheduleNextEncounter();
  }

  // buff 暂停态兜底自愈：没有该暂停的场景却还挂着暂停余量 → 恢复（防止某条收尾路径漏了 resume）
  healStuckBuffPause();

  // 骑行 / 蹲扭曲点期间到期的自动续杯：等离开那儿回到挂机再续上
  renewBuffLater();

  // 过渡完成：应用新路段的骑行状态（骑行/行走与骑行音乐一起切换）
  // 兜底分支：onTransitionCharReach 未触发时（过渡结束仍未消费 _pendingBike）同样结算"离开自行车路段"奖励
  if (_pendingBike !== null && !road.isTransitioning()) {
    const wasRoadBike = road.isRoadBike();
    // 大量出没/时空扭曲事件区域内强制非骑行（同 onTransitionCharReach 的处理）：
    // 场景动态轮播下，到达事件点前后都可能处于自行车场景过渡，事件区域内不允许骑行
    road.setBike((inMassZone() || inTwistZone()) ? false : _pendingBike);
    _pendingBike = null;
    if (wasRoadBike && !road.isRoadBike() && !road.isManualBike()) {
      grantItem('bike', 1);
    }
    if (road.isBike()) playCycling();
    else endCycling();
    setIdleCharacter('walk');
    updateBackpack(); // 过渡兜底应用自行车道后同步增益道具置灰
  }

  // 道路轮播：每 ROAD_SWITCH_CYCLES 个完整循环切下一个（过渡中/钓鱼中/大量出没/时空扭曲事件路段内不切）
  if (!road.isTransitioning() && !_fishing && !inMassZone() && !inTwistZone()) {
    const cyc = road.getCycles();
    if (cyc >= ROAD_SWITCH_CYCLES && _roadCycleStart < cyc) {
      if (ROAD_PRESETS.length > 1) {
        _roadIdx = _pickNextRoad();
        _roadCycleStart = cyc;
        loadRoad(_roadIdx, true);
        setIdleCharacter('walk');
      } else {
        // 只有一个预设时无法切换，重置计数避免 do/while 死循环卡死
        _roadCycleStart = cyc;
      }
    }
  }

  // 漫游自愈：漫游开着却没有目的地。典型成因是自行车道上到达节点时 planRoute 拒绝规划
  // （isRiding），骑行结束/换回普通路段后没人再补下一站 —— 玩家看到的表现就是
  // 「开着漫游却提示点击地图选择目的地」，一直站在原地直到手动关开漫游
  {
    const g = gameData.gps;
    if (g && g.roamEnabled && g.destIdx == null && g.massTarget == null && !g.massArrived
        && !g.pendingBike && phase === 'idle' && !_fishing
        && !road.isBike() && !road.isTransitioning()
        && !inMassZone() && !inTwistZone()) {
      setRoamEnabled(true);
    }
  }

  // 随从（地面/岩石/钢）主效果：这件掉落额外多带的量
  function extraDropQty(item) {
    const chance = window.__followerBoostMechanic?.('itemDropExtra', 0) ?? 0;
    if (!(chance > 0) || Math.random() >= chance) return 0;
    return item === 'candy' ? rollCandyMult() : 1;
  }
  // 钓鱼：有垂钓点的路段随机停下钓鱼（钓鱼期间不生成道路道具；自行车道上不钓鱼不拾取，
  // 过渡到自行车道期间也停止生成，避免遗留道具在骑行开始后滑过；大量出没/时空扭曲事件路段内不钓鱼）
  if (!road.isBike() && !inMassZone() && !inTwistZone()) tryStartFishing();
  // 恢复退出时冻结在路面上的那件道具，否则累积值已扣而道具消失
  // （已经有一件在路面上时不能再生成：切页面会让原道具冻结等待，按记录重生成就是重复发放）
  if (gameData.roadItem && !hasActiveDrop()) {
    const it = gameData.roadItem;
    spawnItemDrop(it.key, { qty: it.qty, remaining: it.left });
  }
  if (!_fishing && !road.isBike() && _pendingBike !== true) {
    for (const [item, rate] of Object.entries(ITEM_RATES)) {
      const key = `_f_${item}`;
      if (!gameData[key]) gameData[key] = 0;
      // 随从增益：龙/火主效果抬神秘蛋掉落率，地面/岩石/钢副效果抬全部掉落率
      const eggRate = item === 'mystery-egg' ? (window.__followerBoostMechanic?.('mysteryEggRate', rate) ?? rate) : rate;
      const effRate = window.__followerBoostMechanic?.('itemDrop', eggRate) ?? eggRate;
      // 按实际走路秒数累积：正常滚动帧间隔累计 + 后台停摆秒数一次补齐，挂机不掉产出
      gameData[key] += effRate * (walkSec + idleAfkSec);
      const gained = Math.floor(gameData[key]);
      if (gained > 0) {
        // 后台/离线/不在主界面（经典布局下开着 app 页）：批量入账，不逐件出日志与存档
        if (afkSec > 0 || isPageHidden() || !isIdleStageVisible()) {
          // 后台补发：批量直接入账不播动画（日志在 grantItem 内记录），避免逐一出补发动画。
          // 糖果按掉落次数逐次 roll 倍率（与前台 spawnItemDrop 同节奏），汇总后一次性入账
          let gainedQty = 0;
          for (let i = 0; i < gained; i++) {
            gainedQty += (item === 'candy' ? rollCandyMult() : 1) + extraDropQty(item);
          }
          setSimClock(0); // 补发的道具统一记在回来的时刻（停摆期间的遭遇仍按模拟时刻铺开）
          grantItem(item, gainedQty);
          setSimClock(0);
          gameData[key] -= gained;
          if (catchUpLog) { // 仅后台补发时汇总打印
            const label = ITEM_NAMES[item] || item;
            catchUpLog.items[label] = (catchUpLog.items[label] || 0) + gainedQty;
          }
        } else {
          // 只扣减真正生成成功的数量：遇敌/钓鱼/锁占用等 spawn 失败时保留累积值，下次 tick 重试，避免道具凭空丢失
          let spawned = 0;
          for (let i = 0; i < gained; i++) {
            // 随从（地面/岩石/钢）主效果：这件掉落有概率额外带一件（糖果按掉落倍率另抽）
            const qty = (item === 'candy' ? rollCandyMult() : 1) + extraDropQty(item);
            if (!spawnItemDrop(item, { qty })) break; // 失败即锁占用/非 idle，短时内重试结果相同，直接退出
            spawned++;
          }
          gameData[key] -= spawned;
        }
      }
    }
  }
  // 补发掉落入账后立即落盘：遇敌补算（battle.js）结束时已存档，这里补掉落部分，
  // 避免 30 秒周期存档前刷新/切走导致本次补发的道具丢失
  if (catchUpLog && Object.keys(catchUpLog.items).length > 0) saveGame();

  // 后台挂机补发汇总：遇敌补算在里程/掉落之前已跑完，这里只把每类补算了多少打印一行便于核对
  if (catchUpLog) {
    const parts = [`挂机补发 ${catchUpLog.afkSec}s`];
    if (catchUpLog.walk > 0) parts.push(`里程 +${Math.round(catchUpLog.walk / PX_PER_METER)}m`);
    const itemNames = Object.keys(catchUpLog.items);
    if (itemNames.length > 0) parts.push(`掉落 ${itemNames.map(k => `${k}×${catchUpLog.items[k]}`).join('、')}`);
    if (catchUpLog.enc && catchUpLog.enc.done > 0) {
      parts.push(`遭遇 ${catchUpLog.enc.done} 只 / 抓到 ${catchUpLog.enc.caught.length} 只`);
      if (catchUpLog.enc.shinies > 0) parts.push(`闪光 ${catchUpLog.enc.shinies} 只`);
    }
    if (catchUpLog.helper) parts.push(`帮手劳作 ${catchUpLog.helper.works} 次${catchUpLog.helper.ended ? '（已到期）' : ''}`);
    console.log('[挂机补发]', parts.join('，'));
    if (catchUpLog.enc && catchUpLog.enc.caught.length > 0) console.log('[挂机补发] 捕获明细：', catchUpLog.enc.caught.join('、'));
  }

  if (gameTick % 5 === 0) {
    updateBackpack(); updateStats();
    // 道具盒/商店的实时刷新跟背包栏同一心跳兜底，避免各自的轮询被意外掐死后不再恢复
    window.__itemboxLive?.();
    window.__shopLive?.();
  }

  // 孵蛋器状态检查（每 tick，先检查再渲染）
  let incubatorChanged = false;
  for (const s of (gameData.incubators || [])) {
    if (s && s.eggIndex != null && !s.hatched) {
      const used = (gameData.stats?.walkDistance || 0) - s.hatchStart;
      // 随从（龙/火）辅效果：蛋的里程需求降低
      const need = (s.hatchDuration || 0) * (window.__followerBoostMechanic?.('hatchDist', 1) ?? 1);
      if (!Number.isFinite(used) || used < 0) {
        // 存档里程比蛋的起点还小（旧档/回滚）：从当前里程重新起算，别一次判熟
        s.hatchStart = gameData.stats?.walkDistance || 0;
        incubatorChanged = true;
      } else if ((used + 100) >= need) {
        s.hatched = true;
        incubatorChanged = true;
      }
    }
  }
  if (incubatorChanged) {
    updateIncubatorBadge();
    updatePhoneBadge(); // 孵蛋完成也同步手机图标红点
    if ($('incubatorView')?.style.display === 'flex') renderIncubatorView();
  }

  // 孵蛋器里程刷新（每 tick）：轻量更新进度条与剩余里程，不重建 DOM，
  // 避免每秒整页重建导致按钮点击在重建瞬间丢失（要点两下才有反应）
  if ($('incubatorView')?.style.display === 'flex') {
    updateIncubatorTimers();
  }
  // badge 同步
  if (gameTick % 5 === 0) {
    updateIncubatorBadge();
    updateBountyBadge();
    refreshPhoneBadges();
  }
}

// ---------- 开场剧情音乐开关（顶栏按钮，仅开场显示） ----------
// 与设置面板「音乐」开关共用同一逻辑（settings.musicEnabled）
function syncIntroMusicIcon() {
  const btn = document.getElementById('btnIntroMusic');
  const on = document.getElementById('introMusicIconOn');
  const off = document.getElementById('introMusicIconOff');
  const enabled = isMusicEnabled();
  if (on) on.style.display = enabled ? '' : 'none';
  if (off) off.style.display = enabled ? 'none' : '';
  if (btn) { btn.title = enabled ? '关闭音乐' : '打开音乐'; btn.setAttribute('aria-label', btn.title); }
}

function onIntroMusicClick() {
  const enabled = !isMusicEnabled();
  gameData.settings.musicEnabled = enabled;
  setMusicEnabled(enabled);
  saveGame();
  syncIntroMusicIcon();
  // 玩家点击过音乐开关：引导文案不再显示
  const hint = document.getElementById('introMusicHint');
  if (hint) hint.style.display = 'none';
}

// ---------- 初始化 ----------
// 全局快捷键：G 导航 / T 图鉴 / B 仓库 / J 交换 / F 孵蛋器 / N 农场 / H 混合器 / C 成就 / R 日志 / S 饲育屋 / X 训练 / P 配队 / D 对战 / Y 游戏厅
// 组合键、输入框聚焦、确认框弹出、开场剧情期间均不响应，避免误触打断流程
function setupShortcuts() {
  document.addEventListener('keydown', (e) => {
    // 输入法/合成事件里 e.key 可能是 undefined，统一兜底成空串
    const rawKey = typeof e.key === 'string' ? e.key : '';
    // 老板键：Ctrl+W 收回托盘，等同点系统托盘图标收起；任何页面、输入框、弹窗下都生效
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.code === 'KeyW' || rawKey.toLowerCase() === 'w')) {
      const invoke = window.__TAURI__?.core?.invoke;
      if (!invoke) return; // 网页版没有托盘，交给浏览器自己处理
      e.preventDefault();
      invoke('hide_to_tray').catch(() => {});
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (window.__introActive) return;
    if (slotWheelLocked()) return;
    const key = rawKey.toLowerCase();
    // 全屏场景锁定：字母快捷键一律不响应防误触跳页；Esc 放行（走 goBack 逐级安全退出场景）
    // 战斗中同样禁用字母键（跳页会打断对局），Esc 保留用于撤退
    if ((isModalLocked() || isBattleActive()) && key !== 'escape') return;
    const ae = document.activeElement;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) return;
    if (document.getElementById('confirmBar')) return;
    switch (key) {
      case 'g': showGpsView(); break;
      case 't': showPokedex(); break;
      case 'b': showRosterView(); break;
      case 'j': showTradeView(); break;
      case 'f': showIncubatorView(); break;
      case 'n': showBerryView(); break;
      case 'h': showMixerView(); break;
      case 'c': showAchievementView(); break;
      case 'r': showSystemLogs(); break;
      case 's': showNurseryView(); break;
      case 'x': showTrainView(); break;
      case 'p': showTeamView(); break;
      case 'd': showBattleView(); break;
      case 'y': showCasinoView(); break;
      // Esc 等同标题栏返回（与点击返回按钮同一套逐级逻辑）
      case 'escape': goBack(); break;
    }
  });
}

async function init() {
  // 热更可能把安卓壳换成没注入 bridge 标签的 index.html（清单按 src/ 生成，源文件本来就没这个标签），
  // 少了它存档读写、导出分享会退化成网页版分支。兜底补上，得赶在下面读存档之前。
  // 只能写在 async 函数里：模块顶层的 await 要 Chrome 89+，老内核整页白屏
  if (window.Capacitor && !window.__POKEIDLE_MOBILE__) {
    await import('./mobile-bridge.js').catch(() => {});
  }
  try { await window.__TAURI__?.core?.invoke('mark_show'); } catch (_) {}
  // 兜底：启动中任何一步抛错都不会让整页一直藏着（正常由 splash/开场剧情提前摘掉）
  setTimeout(() => document.body.classList.remove('booting'), 6000);

  // 布局缩放：经典模式按 console 基准 274×342 整体等比缩放，与 Tauri 端画面一致
  //（Rust set_window_scale 用 JS 真实 dpr 计算 zoom，CSS 视口恒为 274×342）；
  // 手游模式改为宽度固定 274、高度按屏幕比例拉长（详见 fitLayout）。
  // 经典桌面模式必须缩放 <html> 而非 .console：局部 CSS zoom 会让 getBoundingClientRect()
  // 与渲染坐标不一致（Chromium 已知 bug），导致道路道具/遭遇贴图/丢球动画错位
  const consoleEl = document.querySelector('.console');
  const _isBrowser = !!consoleEl && !window.__TAURI__?.core?.invoke;
  const _isMobileUA = /Android|iPhone|iPad|iPod|Mobile|mobile/i.test(navigator.userAgent);
  let _layoutScale = 1; // 当前缩放倍率：布局重算与 rect 补偿共用
  let _transformLayout = false; // 走 transform 缩放（手游模式/移动浏览器）时，逻辑坐标要再减去布局原点
  // 机身逻辑高度下限：保证下屏 213 + 舞台 ≥200 放得下
  const MIN_MOBILE_CONSOLE_H = 540;
  // 桌面双屏模式的机身逻辑高度：经典 342 + 下屏 213 + 屏幕区间隙
  const DUAL_CONSOLE_H = 561;
  if (_isBrowser) document.body.classList.add('browser-mode');

  // 缩放是纯视觉变换（zoom / transform）：getBoundingClientRect 返回缩放后坐标，而 style.left/top
  // 赋值是逻辑值，这里把 console 内的 rect 统一除以缩放倍率还原逻辑坐标，
  // 避免战斗贴图、道路道具、遭遇图标、随从等基于 rect 差值的定位双重缩放错位
  const _origGetBRC = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    const r = _origGetBRC.call(this);
    if (_layoutScale === 1 || !consoleEl || !consoleEl.contains(this)) return r;
    const w = r.width / _layoutScale, h = r.height / _layoutScale;
    if (!_transformLayout) return new DOMRect(r.left / _layoutScale, r.top / _layoutScale, w, h);
    // transform 以机身中心为原点：先把物理坐标还原到布局空间，再移回机身左上角坐标系
    const cr = _origGetBRC.call(consoleEl);
    const cx = cr.left + cr.width / 2, cy = cr.top + cr.height / 2;
    const W = consoleEl.offsetWidth, H = consoleEl.offsetHeight;
    return new DOMRect((r.left - cx) / _layoutScale + W / 2, (r.top - cy) / _layoutScale + H / 2, w, h);
  };

  // 布局缩放：经典与桌面双屏都整体等比缩放 .console（桌面 html 级 zoom / 移动端 transform），双屏基准更高；
  // 手游模式（html.ui-mobile）宽度固定 274、高度按屏幕比例拉长，只缩放到铺满屏幕。
  // 桌面端窗口尺寸由 Rust set_window_scale 按模式基准（经典 274×342 / 手游 274×540）设置。
  // 切换界面风格后由 'ui-mode-changed' 事件重新调用
  function fitLayout() {
    if (!consoleEl) return;
    if (isUiMobile()) {
      // 缩放与逻辑高度同源，矮窗口整体缩小不压塌舞台
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scale = Math.min(vw / 274, vh / MIN_MOBILE_CONSOLE_H) || 1;
      // 居中由 body 的 flex 布局负责，这里只做缩放（缩放原点在 CSS 里设为机身中心）
      consoleEl.style.marginLeft = '';
      consoleEl.style.transform = `scale(${scale})`;
      consoleEl.style.height = Math.max(Math.round(vh / scale), MIN_MOBILE_CONSOLE_H) + 'px';
      document.documentElement.style.zoom = '';
      _layoutScale = scale;
      _transformLayout = true;
      return;
    }
    const vw = window.visualViewport?.width || window.innerWidth;
    const vh = window.visualViewport?.height || window.innerHeight;
    const baseH = document.documentElement.classList.contains('ui-dual') ? DUAL_CONSOLE_H : 342;
    consoleEl.style.transform = '';
    consoleEl.style.height = '';
    if (!_isBrowser) { _layoutScale = 1; _transformLayout = false; return; } // Tauri：窗口缩放由 Rust 负责，rect 保持逻辑值
    if (_isMobileUA) {
      // 移动端浏览器用 transform：canvas 保持逻辑尺寸绘制、由 GPU 合成缩放，不额外增加重绘开销
      const scale = Math.max(0.2, Math.min(vw / 274, vh / baseH));
      consoleEl.style.transform = `scale(${scale})`;
      document.documentElement.style.zoom = '';
      _layoutScale = scale;
      _transformLayout = true;
    } else {
      _transformLayout = false;
      // 宽屏取高为限（上下贴边），窄屏取宽为限（左右贴边）；窗口不足基准尺寸时也等比缩小，避免裁切
      const scale = Math.max(0.2, Math.min(innerWidth / 274, innerHeight / baseH));
      document.documentElement.style.zoom = scale;
      _layoutScale = scale;
    }
  }
  fitLayout();
  // 尺寸变化后补一次舞台重排：布局缩放要先落定，所以延后一点再量
  let _relayoutTimer = null;
  const onViewportChanged = () => {
    fitLayout();
    clearTimeout(_relayoutTimer);
    _relayoutTimer = setTimeout(() => relayoutStage(), 60);
  };
  window.addEventListener('resize', onViewportChanged);
  window.visualViewport?.addEventListener('resize', onViewportChanged);
  // 设置页切换「手游模式」后：重新布局 + 舞台重排（道路画布/随从/遭遇贴图都按新容器重算）
  window.addEventListener('ui-mode-changed', () => {
    fitLayout();
    setTimeout(() => relayoutStage(), 60);
  });

  // 系统托盘走路动画（异步加载，失败不影响主流程）
  import('./tray.js').then(m => m.startTrayAnimation()).catch(() => {});

  document.addEventListener('wheel', e => {
    const dv = document.getElementById('dataView');
    const dc = document.getElementById('dataContent');
    if (dv && dv.style.display !== 'none' && dv.contains(e.target)) {
      e.preventDefault();
      // #dataView 只负责弹框定位（overflow:hidden），真正的滚动容器是 #dataContent
      if (dc) dc.scrollTop += e.deltaY * 0.4;
    }
  }, { passive: false });

  // 全局快捷键（输入框聚焦 / 确认框弹出 / 开场剧情期间不响应）
  setupShortcuts();

  // 加载宝可梦数据
  try {
    const resp = await fetch('./pokemon-data/pokedex.json');
    setAllPokemon(await resp.json());
    // 评分模型迁移：旧日志按新概率模型重算一次（一次性，带版本标记），否则旧的高分会永久抬高欧气评定
    if (migrateEncounterScores(gameData)) await saveGame();
  } catch (e) {
    console.error('加载数据失败');
    document.body.classList.remove('booting');
    return;
  }

  // 进化表：派遣掉落、商店货架、道具盒都要，开局先备好
  await ensureEvoMeta();

  // 加载存档（localStorage 与 Tauri 文件取较新者）
  let gameDataRaw = null;
  const candidates = [];
  // 每个来源各自解析：某一档损坏（半截 JSON）只丢它自己，不能连累其它好档
  const pushCandidate = (raw) => {
    if (!raw) return false;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.items) { candidates.push(parsed); return true; }
    } catch (_) {}
    return false;
  };
  if (window.__TAURI__?.core?.invoke) {
    try { pushCandidate(await window.__TAURI__.core.invoke('load_game_data')); } catch (_) {}
  }
  // 主档能解析就不读备份/镜像（只可能更旧），少读少解析两份存档
  if (window.__POKEIDLE_MOBILE__?.readSave) {
    let mainOk = false;
    try { mainOk = pushCandidate(await window.__POKEIDLE_MOBILE__.readSave()); } catch (_) {}
    if (!mainOk) {
      // 移动端备份档：主档缺失/损坏时才可能胜出
      try { pushCandidate(await window.__POKEIDLE_MOBILE__.readSaveBackup?.()); } catch (_) {}
      // 移动端外部目录镜像：内部档丢了（清数据/写坏）时靠它
      try { pushCandidate(await window.__POKEIDLE_MOBILE__.readSaveMirror?.()); } catch (_) {}
    }
  }
  try { pushCandidate(localStorage.getItem('pokemon_idle_save')); } catch (_) {}
  if (candidates.length > 0) {
    candidates.sort((a, b) => (b.stats?.lastSaveTime || 0) - (a.stats?.lastSaveTime || 0));
    gameDataRaw = candidates[0];
  }
  setGameData(gameDataRaw || getDefaultSave());
  // 离线结算只后移不走的计时器（农场/训练/交换/随从）；大退不补发资源，只有派遣按真实时间推进。
  // pendingOfflineSec 留给待开战遭遇的时间戳，不再喂补发管线。
  const offlineSec = calcOffline(gameData);
  gameData.pendingOfflineSec = offlineSec > 0 ? offlineSec : 0;
  // 应用存档中的窗口倍率（未设置时默认 2 倍）
  applyWindowScale(gameData?.settings?.windowScale);
  // 应用夜间模式
  if (gameData.settings?.darkMode) document.documentElement.dataset.theme = 'dark';
  // 省电模式：限帧与停动画都靠根节点状态类
  document.documentElement.classList.toggle('power-save', !!gameData.settings?.powerSave);
  applyWindowBg(); // 安卓窗口底色（状态栏那条）跟着主题走
  // 界面风格：未设置时按平台取默认；手游的开场剧情仍按单屏演，剧情结束再切双屏
  const targetUiMode = getUiMode();
  const introWillPlay = gameData.introDone === false;
  applyUiMode(introWillPlay && targetUiMode !== 'classic' ? 'classic' : targetUiMode);
  // 手游双屏：下半屏默认显示手机首页
  if (isDualLayout()) import('./phone.js').then(m => m.showPhoneHome());
  ensureGpsState(); // 初始化 GPS 状态（默认从丰缘出发）
  // 蹲在事件点上时不要恢复漫游：漫游会重划路线、把 massArrived 清掉，人直接从事件点走开；
  // 离线补发也靠这个站位（见 catchUpEncounters 的事件区补算）
  if (gameData.gps.roamEnabled && gameData.gps.destIdx == null && !(inMassZone() || inTwistZone())) setRoamEnabled(true);
  if (!gameData.achievements) gameData.achievements = {}; // 旧存档补齐成就进度
  if (!gameData.collectedCards) gameData.collectedCards = {}; // 旧存档补齐卡牌收集
  if (!gameData.gachaLogs) gameData.gachaLogs = {}; // 旧存档补齐抽卡记录
  migrateTeams(); // 6 组配队：旧档 team 迁入队伍 1，并建立 gameData.team 镜像引用
  import('./dispatch.js').then(m => m.ensureDispatch()); // 旧档补齐派遣槽
  initAudio(gameData.settings?.musicVolume ?? 0.6); // 背景音乐：读取存档音量并初始化
  // 旧档迁移：静音开关已并入「音乐」开关（默认播放音乐），清理孤立的 muted 字段
  if (gameData.settings?.muted !== undefined) delete gameData.settings.muted;
  // 旧档迁移：战斗系统引入等级后，旧存档精灵没有 level 字段 → 统一按 1 级处理
  if (Array.isArray(gameData.roster)) {
    let upgraded = 0;
    for (const p of gameData.roster) {
      if (p && typeof p.level !== 'number') { p.level = 1; upgraded++; }
      if (p && typeof p.exp !== 'number') p.exp = 0;
      if (p && !p.evs) p.evs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    }
    if (upgraded > 0) console.log(`[迁移] 为 ${upgraded} 只旧存档精灵补充默认等级 Lv1`);
  }
  setMusicEnabled(gameData.settings?.musicEnabled !== false); // 音乐开关：沿用上次状态
  setBattleMusic(gameData.settings?.battleMusic !== false); // 战斗音乐开关：沿用上次状态
  restoreMusicMode(); // 音乐点播：沿用上次选中的歌单（当前地区 / 某一世代 / 我的喜爱）
  startTelemetry(); // 匿名在线统计
  // 后台常驻：上次开着就恢复（只有安卓包带这个能力，其它平台静默跳过）
  // 常驻通知只做"服务在运行"的标记，不报游戏状态：切后台 JS 被冻结，报出来的都是旧值
  if (gameData.settings?.backgroundService) window.__POKEIDLE_MOBILE__?.foregroundStart?.().catch(() => {});
  setSfxEnabled(gameData.settings?.sfxEnabled !== false); // 音效开关：沿用上次状态
  ensureBounty();   // 生成/恢复当日地区悬赏
  ensureMassInitEvents(); // 大量出没事件：初始化下次生成时间
  ensureTwistInit();      // 时空扭曲事件：初始化下次生成时间
  setupFoodTooltip(); // 游戏内自制 tooltip 委托：全局激活，配招/战斗等所有页面 hover 可用
  setupOwnedTooltip(); // 遭遇页「已拥有」图标：手机点一下也能看首次捕获时间
  updateBountyBadge(); // 初始化标题栏悬赏红点
  updatePhoneBadge(); // 初始化标题栏手机聚合红点

  setLastRegionId(getCurrentRegion().id);
  await saveGame();

  // 调试命令统一在 debug.js 中登记（F12 控制台 window.__* 系列）
  await import('./debug.js');

  // 固定窗口
  if (gameData.settings?.windowPinned) {
    try {
      const tw = window.__TAURI__?.window;
      if (tw?.getCurrentWindow) tw.getCurrentWindow().setAlwaysOnTop(true);
      else if (tw?.appWindow?.setAlwaysOnTop) tw.appWindow.setAlwaysOnTop(true);
    } catch (_) {}
  }

  // 加载道路预设数据
  try {
    ROAD_PRESETS = await (await fetch('./road-data.json')).json();
  } catch (e) {
    console.error('加载道路数据失败', e);
    ROAD_PRESETS = [];
  }
  // 构建 自行车道/水域/普通陆地 三个池子（自行车道优先，其次有垂钓点的水域）
  ROAD_LAND = [];
  ROAD_WATER = [];
  ROAD_BIKE = [];
  ROAD_ALL = [];
  ROAD_PRESETS.forEach((p, i) => {
    // 这份数据里除了路段还放着场景地图，混进池子会被当路段铺出来
    // （渲染 fixed 时直接展开 tiles，游戏厅的地板就上路面了）。
    // 除了固定名字，没写「地点」的也按场景图跳过——场景图没有 place 文案，
    // 这样以后新加一层场景忘了改名单也不会漏到路面上
    if (SCENE_MAPS.has(p.name) || !(p.game && p.game.place)) {
      if (!SCENE_MAPS.has(p.name)) console.warn('[道路] 未登记的场景图已被跳过：', p.name);
      return;
    }
    ROAD_ALL.push(i);
    if (p.game.bike) ROAD_BIKE.push(i);
    else if (p.game.fishingRow) ROAD_WATER.push(i);
    else ROAD_LAND.push(i);
  });

  // 加载路面数据：新存档固定第一段路（草地预设），老存档恢复上次道路
  let savedRoad = null;
  if (gameDataRaw) {
    try {
      const saved = localStorage.getItem('pokemon_idle_road');
      if (saved) {
        savedRoad = JSON.parse(saved);
        if (savedRoad && typeof savedRoad.roadIdx === 'number' && ROAD_ALL.includes(savedRoad.roadIdx)) {
          _roadIdx = savedRoad.roadIdx;
          _roadCycleStart = 0;
        }
      }
    } catch (_) {}
  }
  loadRoad(_roadIdx, false, savedRoad);

  // 界面
  updateBackpack();
  updateStats();
  applyCharSprites();

  // 老存档的一次性纠正：曾经缺 autoCatchBalls 时会被回填成「大师球也开着」，
  // 自动丢球会在难抓/神兽/闪光时优先花掉大师球。这里按新默认纠正一次（之后按玩家自己的设置走）
  if (gameData.settings && !gameData.settings.ballDefaultsV) {
    const b = gameData.settings.autoCatchBalls;
    if (!b || b['master-ball'] === true) {
      gameData.settings.autoCatchBalls = { ...AUTO_CATCH_BALLS_DEFAULT, ...(b || {}) };
      gameData.settings.autoCatchBalls['master-ball'] = false;
    }
    gameData.settings.ballDefaultsV = 1;
  }

  // 老存档回填「捕获球种」：个体原本没记球，用遭遇日志按物种 + 获得时刻对回来
  // （日志里只有各球种用了几颗、没有"最后一颗是哪颗"，取用过的里面最强的那个近似，够排查用）
  if (gameData.stats && !gameData.stats.ballBackfillV) {
    const STRENGTH = { 'master-ball': 3, 'ultra-ball': 2, 'poke-ball': 1 };
    const logs = gameData.encounterLogs || {};
    let filled = 0;
    for (const p of (gameData.roster || [])) {
      if (!p || p.ball || p.source === 'egg' || !p.obtainedAt) continue;
      const arr = logs[String(p.originSpecies || p.species)] || [];
      let best = null, bestGap = Infinity;
      for (const l of arr) {
        if (!l || l.result !== 'caught' || !l.time || !l.balls) continue;
        const gap = Math.abs(l.time - p.obtainedAt);
        if (gap < bestGap) { bestGap = gap; best = l; }
      }
      if (best && bestGap <= 5000) { // 建档与日志同一刻写；放宽到分钟级会把"同时抓的另一只"的球套上来
        const used = Object.keys(best.balls).filter(b => (best.balls[b] || 0) > 0)
          .sort((a, b) => (STRENGTH[b] || 0) - (STRENGTH[a] || 0));
        if (used.length) { p.ball = used[0]; filled++; }
      }
    }
    gameData.stats.ballBackfillV = 1;
    if (filled) console.log(`[存档] 已用遭遇日志补回 ${filled} 只宝可梦的捕获球种`);
  }

  // 相遇日志瘦身：旧档可能堆了几万条，超出的直接抹掉并回写存档
  const droppedLogs = trimEncounterLogs();
  if (droppedLogs > 0) {
    console.log(`[存档] 相遇日志超出上限，已清理 ${droppedLogs} 条`);
    await saveGame();
  }

  // 旧存档无 introDone 字段 → 视为已完成开场，跳过剧情
  if (gameData.introDone === undefined) gameData.introDone = true;

  // 首次进入：先播开场剧情（选角色 → 与小田卷碰面 → 确认开始），完成前不启动挂机，中途退出需重来
  if (gameData.introDone !== true) {
    // 剧情期间隐藏底部背包/统计栏与顶部应用按钮（纯剧情画面）；最小化/关闭保持可用
    document.body.classList.add('boot-no-ui');
    window.__introActive = true;
    // 开场剧情顶栏音乐开关（仅开场显示，位于最小化按钮左侧）
    syncIntroMusicIcon();
    const musicBtn = document.getElementById('btnIntroMusic');
    if (musicBtn) {
      musicBtn.style.display = 'flex';
      musicBtn.addEventListener('click', onIntroMusicClick);
    }
    // 音乐引导文案：与按钮一同显示在左侧，点击后消失
    const musicHint = document.getElementById('introMusicHint');
    if (musicHint) musicHint.style.display = 'flex';
    startIntro(() => {
      window.__introActive = false;
      gameData.introDone = true;
      // 开场结束：音乐开关与引导文案随开场一起隐藏
      const btn = document.getElementById('btnIntroMusic');
      if (btn) btn.style.display = 'none';
      const hint = document.getElementById('introMusicHint');
      if (hint) hint.style.display = 'none';
      // 剧情演完切到存档里的界面风格：先释放开场收缩布局，再切模式并回手机首页
      const sw = document.querySelector('.screen-wrapper');
      if (sw) {
        sw.classList.remove('boot-collapse');
        sw.style.flex = '';
        sw.style.height = '';
        sw.style.transition = '';
      }
      applyUiMode(targetUiMode);
      applyWindowScale(gameData.settings?.windowScale); // 开场是 classic；切回 dual/mobile 后窗口高度要跟着重设
      if (isDualLayout()) closeAppArea();
      // 底部背包/统计栏与顶部按钮的恢复由 startSplashDrop 统一处理（splash 显示后淡入，避免闪现）
      // 首次 splash（开场剧情结束后的首个开机动画）不静音：未白镇开场曲顺势延续
      flushSave().then(() => { beginGameplay(); startSplashDrop(null, false); });
    });
  } else {
    // 老玩家启动：splash 动画期间全局禁声。必须在 beginGameplay（恢复会话可能同步触发
    // showEncounter → playShiny 闪光音效）之前锁定，否则闪光提示音会绕过 splash 静音。
    // 此阶段背景曲尚未起播（playRegion 在 splash 落位动画结束后调用），提前锁定无副作用
    setSplashLocked(true);
    beginGameplay();
    startSplashDrop(() => playRegion(getCurrentRegion().name));
  }

  // 主游戏流程：显示挂机界面、恢复会话、启动循环与遇敌调度
  // 背景音乐在 splash 落位动画结束后统一启动（startSplashDrop 的 onDone 回调），避免音乐盖过开机动画
  function beginGameplay() {
    // 开场已结束，恢复标题栏按钮（开场期间保持禁用防止切走）
    const controls = document.querySelector('.window-controls');
    if (controls) controls.classList.remove('controls-disabled');

    startIdleRotation();
    showView('idleView');
    road.start();
    if (gameData?.settings?.idleBackground === true) startSkyBg();   // 视差背景默认关，开了才初始化

    // 随从跟随状态在重启后重建：road.start() 清空了 road-layer，需重挂随从 DOM；
    // 同时恢复上次未处理的抽卡结果（未选跟随/放走就退出），重进随从页可继续处理
    import('./follower.js').then(m => {
      m.ensureRoadFollower();
      m.restorePendingFollower();
    });

    // 上次退出时若停留在「待选骑行目的地」（点了背包自行车、未选目的地就关闭游戏）：
    // 恢复进入待选前的导航，避免角色 GPS 停止推进、下次进导航页卡在选择骑行目的地
    if (gameData?.gps?.pendingBike && gameData?.gps?.bikePrevNav) {
      abandonBikeTarget();
    }

    // 恢复会话状态
    const sessionState = restoreSessionState();
    const willEncounter = !!sessionState && sessionState.phase === 'encounter' && !!sessionState.encounter;
    let sessionEncounterRestored = false;
    if (sessionState) {
    // 恢复树果方块（混合器冷却）：按里程判定（主角再走满 BLOCK_DISTANCE 米失效），重新挂上里程轮询
    if (sessionState.blockBuffActive) {
      if (typeof sessionState.blockStartWalk === 'number') {
        setBlockBuffActive(true);
        setBlockRecipe(sessionState.blockRecipe || []);
        setBlockStartWalk(sessionState.blockStartWalk);
        setBlockQuality(sessionState.blockQuality);
        syncBlockVisual();
        startBlockCountdown();
        if (isIdleStageVisible()) {
          $('idleText').textContent = '✦ 树果方块已摆放在路旁 ✦';
          setIdleMsgIdx(-1);
        }
      } else {
        setBlockBuffActive(false);
        clearBlockCountdown();
      }
    }

    // 恢复树果混合 QTE 进行中状态：重连后直接接着进度玩（不给重置机会）
    if (sessionState.qteState) setQteState(sessionState.qteState);
    }

    // 恢复生效中的增益：会话记录优先，但会话里余量已经归零（过期瞬间/被中断）时不能挡掉主存档的好记录，
    // 否则"自动续杯后立刻退出"回来就没 buff；会话分支还要带上保底，别把没兑现的必闪刷掉。
    // 大退（进程被系统杀掉，beforeunload/pagehide 没触发、没有会话快照）时主存档 gameData.buffs 才是唯一来源，
    // 所以这段必须放在 if (sessionState) 外面，否则重开游戏 buff 不激活、粒子和倒计时也不恢复（道具白消耗）
    const buffKeepPaused = willEncounter || !!gameData.wildEncounter;
    const sessHoney = sessionState?.honeyBuffActive
      ? { left: sessionState.honeyRemaining || 0, paused: sessionState.honeyPausedRemaining || 0 }
      : null;
    const sessCharm = sessionState?.charmBuffActive
      ? { left: sessionState.charmRemaining || 0, paused: sessionState.charmPausedRemaining || 0,
          count: sessionState._charmEncounterCount || 0, guaranteed: !!sessionState.charmGuaranteed }
      : null;
    const honeyRec = (sessHoney && (sessHoney.left > 0 || sessHoney.paused > 0)) ? sessHoney : gameData.buffs?.honey;
    const charmRec = (sessCharm && (sessCharm.left > 0 || sessCharm.paused > 0)) ? sessCharm : gameData.buffs?.charm;
    restoreHoneyRecord(honeyRec, buffKeepPaused);
    restoreCharmRecord(charmRec, buffKeepPaused);
    markBuffStateRestored();   // 到此 buff 状态已就绪，之后存档才会重写 buffs 字段

    if (sessionState) {
    // 恢复战斗状态
    if (sessionState.phase === 'encounter' && sessionState.encounter) {
      const poke = getPokemonByIndex(sessionState.encounter.index);
      if (poke) {
        setCurrentEncounter(poke);
        setCurrentIsShiny(!!sessionState.encounter.isShiny, !!sessionState.encounter.squareShiny);
        setEncounterBallsUsed(sessionState.encounter.ballsUsed || 0);
        setCurrentEncounterBalls(sessionState.encounter.balls || { 'poke-ball': 0, 'ultra-ball': 0, 'master-ball': 0 });
        // 球已从背包扣除（存档已保存），不重复回退；currentEncounterBalls 保留原值以便捕获日志完整记录
        setEncPhase('encounter'); // 遭遇子状态，刷新后丢球等判断仍认它
        // 恢复自定义遭遇文案（如钓鱼"上钩了"），避免刷新后退化为默认"跳出来了"
        setEncounterMsg(sessionState.encounter.msg || null);
        // 恢复遭遇来源与外观变体（时空扭曲 RGB/污染）：刷新后特效与捕获来源不丢失
        setEncounterSource(sessionState.encounter.source || 'normal');
        setEncounterVariant(sessionState.encounter.variant || null);
        // 不跳过自动操作：恢复遭遇后，自动捕捉/佛系模式由 showEncounter 统一接管
        showEncounter(poke);
        sessionEncounterRestored = true;
        // 启动即遭遇：splash 后 playRegion 被覆盖曲压住不弹歌曲卡，等这场遭遇结束再补弹
        setShowCardOnEncounterEnd(true);
      }
    }
  }

  // 手动骑行必须从主存档恢复：大退没有 session 快照时也要生效
  if ((sessionState?.manualBike || gameData.manualBike) && Date.now() - (gameData.stats.lastSaveTime || 0) < BIKE_RESTORE_MAX_GAP_MS) {
    _silentBikeRestore = true;
    road.setManualBike(true);
  } else {
    dropRideRoute();
  }
  setIdleCharacter('walk');

  // 主存档的待开战记录：按同一只继续，不给重摇机会
  if (gameData.wildEncounter && !sessionEncounterRestored) {
    // 这只跨了离线：把日志/入袋时间钉在退出那一刻（pendingOfflineSec 只用于时间戳，不参与补发）
    const gapSecs = bgCatchupEnabled() ? (gameData.pendingOfflineSec || 0) : 0;
    import('./battle.js').then(m => m.restoreWildEncounter(gameData.wildEncounter, gapSecs));
  }
  // 孵化器 badge 初始同步（无 session 时也要同步，数据在 gameData 持久存档中）
  updateIncubatorBadge();
  updatePhoneBadge(); // 手机图标聚合红点（孵蛋/交换/树果）

  // 启动循环与遇敌调度（开场期间 onGameTick 已被 gate 拦截，此处仅正常启动一次）
  setInterval(onGameTick, 1000);
  setInterval(() => saveGame(), SAVE_INTERVAL * 1000);

  setTimeout(() => {
    // 当前处于未钓过的垂钓路段时，不预排遇敌：让钓鱼流程先走（钓完/进战斗后由钓鱼逻辑统一调度）
    if (allPokemon.length > 0 && !(road.getFishingRow() && !getFishingGuarantee().fished)) scheduleNextEncounter(5000);
  }, 2000);
  }

  // 事件绑定 — 背包槽
  document.querySelectorAll('.bag-slot').forEach(slot => {
    const item = slot.dataset.item;
    if (item) slot.addEventListener('click', () => onBagClick(item));
  });

  // 背包翻页：鼠标滚轮在背包区域滚动切换第一/第二页
  const backpackEl = $('backpack');
  if (backpackEl) {
    let _bagPage = 1;
    const showBagPage = p => {
      // splash 落位动画期间禁止翻页：道具飞入背包依赖第一页槽位显示与 pop 缩放
      if ($('splash')?.style.display === 'flex') return;
      if (p === _bagPage) return; // 已在目标页：不重复切换
      _bagPage = p;
      const p1 = $('bagPage1'), p2 = $('bagPage2');
      if (p1) p1.style.display = p === 1 ? 'flex' : 'none';
      if (p2) p2.style.display = p === 2 ? 'flex' : 'none';
      // 页码指示条：亮起对应短段
      const ind = $('bagPageIndicator');
      if (ind) {
        ind.querySelectorAll('.seg-page').forEach(s => {
          s.classList.toggle('on', Number(s.dataset.page) === p);
        });
      }
    };
    backpackEl.addEventListener('wheel', e => {
      e.preventDefault();
      if (e.deltaY > 0 && _bagPage < 2) showBagPage(2);
      else if (e.deltaY < 0 && _bagPage > 1) showBagPage(1);
    });
    // 触屏横滑翻页：记录滑动起点，结束时按横向位移与方向翻页
    let _bagTouchX = null;
    backpackEl.addEventListener('touchstart', e => {
      if (e.touches.length !== 1) return;
      _bagTouchX = e.touches[0].clientX;
    }, { passive: true });
    backpackEl.addEventListener('touchend', e => {
      if (_bagTouchX == null) return;
      const dx = e.changedTouches[0].clientX - _bagTouchX;
      _bagTouchX = null;
      if (Math.abs(dx) < 30) return; // 位移过小视为点击
      if (dx < 0 && _bagPage < 2) showBagPage(2);
      else if (dx > 0 && _bagPage > 1) showBagPage(1);
    }, { passive: true });
    // 点击页码指示条的短段直接翻到对应页
    const bagInd = $('bagPageIndicator');
    if (bagInd) {
      bagInd.querySelectorAll('.seg-page').forEach(seg => {
        seg.addEventListener('click', () => showBagPage(Number(seg.dataset.page)));
      });
    }
  }

  // 文字框箭头推进：舞台框与下屏（app）框共用一套。孵蛋/孵蛋结果等 app 页面的文案发在下屏，
  // 箭头也要能点，并且「查看/放弃」按钮得跟着提问的那个框走，不能留在上屏
  const advanceTextBox = (host) => {
    const box = $(host === 'app' ? 'appTextBox' : 'textBox');
    const arrow = $(host === 'app' ? 'appTextBoxArrow' : 'textBoxArrow');
    // 开场剧情中：箭头推进台词
    if (window.__introActive) { advanceIntro(); return; }
    // 手动捕获（自动捕捉未实际接管，如闪光暂停转手动）/ 孵蛋成功 → 询问是否查看仓库详情
    if ((encState() === 'caught' && !_autoCatching) || isEggShowActive()) {
      if (arrow) arrow.style.display = 'none';
      updateTextBox('是否查看该宝可梦的详情？', false, host);
      const btns = $('catchConfirmBtns');
      if (btns) {
        box?.appendChild(btns);
        btns.style.display = 'flex';
      }
      return;
    }
    setCatchConfirmStep(false);
    goIdle();
  };
  $('textBoxArrow')?.addEventListener('click', () => advanceTextBox('stage'));
  $('appTextBoxArrow')?.addEventListener('click', () => advanceTextBox('app'));

  // 文字框「继续」：等待玩家推进时（箭头亮着），点屏幕任意位置都算，不再只认右下角那个小三角
  // ——三角只有 22px，很多玩家找不到就以为游戏卡死。
  // 双屏（手游/桌面双屏）下点下屏也推进：捕捉成功时提示挂在上屏，玩家的手却常在下屏。
  const awaitingAdvance = host => {
    const box = $(host === 'app' ? 'appTextBox' : 'textBox');
    const arrow = $(host === 'app' ? 'appTextBoxArrow' : 'textBoxArrow');
    // 文字框收起时子元素的 computed display 仍是 flex，必须连框的显示状态一起判断
    return !!arrow && !!box && box.classList.contains('show') && box.style.display !== 'none'
      && getComputedStyle(arrow).display !== 'none';
  };
  document.addEventListener('click', e => {
    // 开场剧情有自己的节奏（第一次点击先补全整句），不在这里抢
    if (window.__introActive) return;
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    // 只在两块屏幕内生效：标题栏/背包等控件各管各的，别把提示顺手推过去
    if (!t.closest('#screen, #appScreen')) return;
    // 小三角自己已绑过；「确定/取消」「逃跑」各有各的语义，这些点击不再额外推进
    if (t.closest('.text-box-arrow, #catchConfirmBtns, #fleeBtn')) return;
    const stageReady = awaitingAdvance('stage');
    const appReady = awaitingAdvance('app');
    if (!stageReady && !appReady) return;
    // 点在哪块屏就优先推进哪块；那块没在等继续（例如双屏下屏是普通页面）就推进另一块
    const inApp = !!t.closest('#appScreen');
    advanceTextBox(inApp ? (appReady ? 'app' : 'stage') : (stageReady ? 'stage' : 'app'));
  }, true); // 捕获阶段：下屏很多控件会 stopPropagation，冒泡阶段收不到

  // 捕捉/孵蛋确认（查看仓库个体详情，非图鉴）
  $('confirmYes')?.addEventListener('click', () => {
    // 开场剧情中：点击确定开始游戏
    if (window.__introActive) { confirmIntro(); return; }
    stopVictory(); // 交互完图鉴对话框 → 停止胜利音效
    $('catchConfirmBtns').style.display = 'none';
    setCatchConfirmStep(false);
    // 这条确认框属于谁：孵蛋结果的确认条挂在下屏的 app 文字框里，捕获的挂在上屏舞台框里。
    // 按框判断而不是按 phase —— 孵蛋演出不占 phase，而且双屏下屏幕里可能正打着遭遇
    const fromEgg = !!$('appTextBox')?.contains($('catchConfirmBtns'));
    // 孵蛋和捕获共用这条确认条，但各自的「最近获得」要分开取：
    // 全局那个会被同时发生的另一边顶掉（表现是孵化出来的那只点详情，打开的却是大师球抓的那只）
    const entryId = fromEgg ? getHatchResultEntryId() : getLastCatchEntryId();
    if (fromEgg) {
      import('./items.js').then(async items => {
        await items.finalizeEggResultContext();
        if (entryId) import('./roster.js').then(m => m.showRosterDetailById(entryId, 'incubatorView'));
      });
      return;
    }
    // 先跳详情页再收尾：双屏下详情在下屏、上屏还停在遭遇页，只有显式 goIdle 才退得回去
    if (entryId) {
      import('./roster.js').then(m => {
        m.showRosterDetailById(entryId, 'idleView');
        import('./battle.js').then(b => b.finalizePendingCatch());
      });
    } else {
      goIdle();
    }
  });
  $('confirmNo')?.addEventListener('click', () => {
    stopVictory(); // 交互完图鉴对话框 → 停止胜利音效
    $('catchConfirmBtns').style.display = 'none';
    setCatchConfirmStep(false);
    const fromEgg = !!$('appTextBox')?.contains($('catchConfirmBtns')); // 同上：按确认框挂在哪块屏判断
    if (fromEgg) {
      import('./items.js').then(async items => {
        await items.finalizeEggResultContext();
        showView('incubatorView');
      });
      return;
    }
    goIdle();
  });

  // 逃跑
  $('fleeBtn')?.addEventListener('click', () => fleeEncounter(false));

  // 导航按钮
  // header 图标：当前页面体系内（图标高亮）再次点击 → 直接返回首页挂机页；否则打开对应页面
  const bindHeaderIcon = (btn, open) => {
    btn?.addEventListener('click', () => {
      // 全屏确认场景（告别/派遣结算）锁定：顶部导航全部禁用
      if (isModalLocked()) return;
      if (slotWheelLocked()) return;
      // 战斗中锁定：仅允许进入设置（返回仍回战斗页），其余页面一律拦截；
      // 中途退出战斗只能通过战斗页的标题栏返回按钮撤退
      if (isBattleActive()) {
        if (btn.dataset.view === 'settingsView') open();
        return;
      }
      if (btn.classList.contains('active')) {
        resetNav(); // 再次点击当前页图标：直接回挂机页并清空导航栈
        closeAppArea(); // 手游双屏：下半屏同时回到手机首页
        showView('idleView');
      } else {
        open();
      }
    });
  };
  bindHeaderIcon($('btnPhone'), showPhoneView);
  bindHeaderIcon($('btnShop'), showShopView);
  bindHeaderIcon($('btnSettings'), showSettingsView);
  bindHeaderIcon($('btnStation'), () => import('./bounty.js').then(m => m.showBountyView()));

  // 底部三区点击：糖果→商店、状态文字→日志、当前道路→导航。
  // 统一逻辑：在挂机页面时点击跳转对应页面；不在挂机页面时点击直接返回挂机页面（即"再次点击返回"）。
  // 跳转时同步 prevView，保证标题栏返回按钮也回到挂机/战斗页。
  const footerNav = (open) => () => {
    if (isModalLocked()) return; // 全屏确认场景锁定：底部三区禁止点击跳转
    if (slotWheelLocked()) return;
    if (isBattleActive()) return; // 战斗中锁定：底部三区同样禁止点击跳转
    open(); // 打开目标页，返回目标由导航栈记录（从哪来回哪去）
  };
  $('statProgress')?.addEventListener('click', footerNav(showShopView));
  $('statAutoStatus')?.addEventListener('click', footerNav(showSystemLogs));
  $('statDropHint')?.addEventListener('click', footerNav(showSystemLogs));
  $('statTime')?.addEventListener('click', footerNav(showGpsView));
  // 标题栏返回逻辑：点击 appTitle 与鼠标后侧键（button 4）共用
  const handleAppTitleBack = () => {
    if ($('appTitle').dataset.action !== 'back') return;
    if (slotWheelLocked()) return;
    // 经验糖果使用场景尚未结算时：返回 = 取消并关闭场景（结算后只能点「确定」退出，标题返回维持锁定）
    if ($('expCandyView')?.style.display === 'flex' && $('expCandyBox')?.style.display !== 'flex') {
      import('./exp-candy.js').then(m => m.cancelExpCandyScene());
      return;
    }
    if (isModalLocked() && !(isBatchReleasing() && $('rosterView')?.style.display === 'flex')) return; // 全屏确认场景锁定：标题返回也不处理，只能通过场景内确定退出（派遣结算确定=返回）；批量放生除外——其本身由 isModalLocked 锁定，但点标题应直接取消批量放生
    // 批量放生模式：点击标题 = 取消批量放生（留在仓库列表）
    if (isBatchReleasing() && $('rosterView')?.style.display === 'flex') { cancelBatchRelease(); return; }
    // 孵蛋记录页打开且正处孵蛋器视图：点击标题只关记录页回主列表，否则走正常返回
    if (isIncubatorLogOpen() && $('incubatorView')?.style.display === 'flex') { closeIncubatorLog(); return; }
    // 对战记录页打开且正处战斗视图：点击标题只关记录页，否则走正常返回
    if (isLogOpen() && $('battleView')?.style.display === 'flex') { closeLogPage(); return; }
    // 配队"加入队伍"放入页打开：只退出放入页回队伍编辑页
    if (isTeamPicking() && $('teamView')?.style.display === 'flex') { leaveTeamPick(); return; }
    // 配队子页（队伍编辑页）打开：只回队伍列表页
    if (isTeamEditing() && $('teamView')?.style.display === 'flex') { closeTeamEdit(); return; }
    goBack();
  };
  $('appTitle')?.addEventListener('click', handleAppTitleBack);
  // 手游模式底部「返回」按钮：等价标题栏返回。
  // 置灰态点击不响应，系统返回键不受影响
  $('btnBack')?.addEventListener('click', (e) => {
    if (e.currentTarget.classList.contains('inert')) return;
    handleAppTitleBack();
  });
  // 鼠标后侧键（后退键，button 3）返回：mousedown 先阻止浏览器历史导航的默认行为，
  // mouseup 时模拟点击 appTitle
  document.addEventListener('mousedown', e => { if (e.button === 3) e.preventDefault(); });
  document.addEventListener('mouseup', e => { if (e.button === 3) { e.preventDefault(); handleAppTitleBack(); } });

  // 图鉴搜索
  setupPokedexSearch();
  // 地区筛选
  setupRegionDropdown();
  // 解锁/稀有度/闪光多级筛选
  setupStatusDropdown();
  // 属性筛选
  setupTypeFilter();

  // 标题栏拖拽窗口：覆盖 title-bar 全部区域（含 appTitle 与返回图标），排除窗口控制按钮。
  // Tauri 的 data-tauri-drag-region 只对 mousedown 目标自身带属性的元素生效，
  // 子元素（appTitle、SVG 图标）上无法拖拽，故统一在此处理。
  // 拖动超过阈值才启动拖拽，原地点击（如返回按钮）不启动，click 正常触发。
  document.querySelector('.title-bar')?.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    if (e.target.closest?.('.control-btn')) return;
    const sx = e.screenX, sy = e.screenY;
    const onMove = ev => {
      if (Math.hypot(ev.screenX - sx, ev.screenY - sy) < 4) return;
      cleanup();
      try {
        const tw = window.__TAURI__?.window;
        if (tw?.getCurrentWindow) tw.getCurrentWindow().startDragging();
        else if (tw?.appWindow?.startDragging) tw.appWindow.startDragging();
      } catch (_) {}
    };
    const onUp = () => cleanup();
    const cleanup = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  });

  // 关闭二次确认（右上角叉 / 任务栏关闭共用，由 Rust 拦截后触发）
  // 外壳里它挂在 app 屏内部（屏幕是隔离的层叠上下文），会被屏内浮层压住 —— 挪到 body，配合 CSS 抬到最上层
  const quitEl = $('quitDialog');
  if (quitEl && quitEl.parentElement !== document.body) document.body.appendChild(quitEl);
  const openQuitDialog = () => $('quitDialog')?.classList.add('open');
  const closeQuitDialog = () => $('quitDialog')?.classList.remove('open');

  // 窗口控制
  document.querySelector('.control-btn.minimize')?.addEventListener('click', async () => {
    try {
      const tw = window.__TAURI__?.window;
      if (tw?.getCurrentWindow) await tw.getCurrentWindow().minimize();
      else if (tw?.appWindow?.minimize) await tw.appWindow.minimize();
    } catch (_) {}
  });
  document.querySelector('.control-btn.close')?.addEventListener('click', async () => {
    // 触发窗口关闭流程：Rust 拦截 close-requested 后弹出二次确认，存档在确认框出现前统一保存
    if (window.__POKEIDLE_MOBILE__) {
      try { await flushSave(); } catch (_) {}
      openQuitDialog();
      return;
    }
    try {
      const tw = window.__TAURI__?.window;
      if (tw?.getCurrentWindow) await tw.getCurrentWindow().close();
      else if (tw?.appWindow?.close) await tw.appWindow.close();
    } catch (_) {}
  });
  $('quitHide')?.addEventListener('click', async () => {
    closeQuitDialog();
    try { await window.__TAURI__.core.invoke('hide_to_tray'); } catch (_) {}
  });
  $('quitExit')?.addEventListener('click', async () => {
    closeQuitDialog();
    if (window.__POKEIDLE_MOBILE__) {
      try { await flushSave(); } catch (_) {}
      window.__POKEIDLE_MOBILE__.exitApp();
      return;
    }
    try { await window.__TAURI__.core.invoke('force_close_window'); } catch (_) {}
  });
  $('quitClose')?.addEventListener('click', closeQuitDialog);
  // 点击空白遮罩处关闭确认框
  $('quitDialog')?.addEventListener('click', (e) => {
    if (e.target === $('quitDialog')) closeQuitDialog();
  });

  window.__POKEIDLE_MOBILE__?.attach({
    saveNow: () => flushSave(),
    // 壳里的原生切后台信号：挂机补发用它记账（document.hidden 在 WebView 里不可靠）
    onAppStateChange: (isActive) => notifyAppState(isActive),
    back: () => {
      if (closeShareCardIfOpen()) return; // 分享图预览开着：系统返回先关它
      if ($('appTitle')?.dataset.action === 'back') handleAppTitleBack();
      else openQuitDialog();
    },
  });
  if (window.__TAURI__?.event?.listen) {
    window.__TAURI__.event.listen('close-requested', async () => {
      // 任务栏右键关闭时窗口可能已最小化，先恢复显示并聚焦再弹确认框
      try {
        const win = window.__TAURI__.window.getCurrentWindow();
        await win.unminimize();
        await win.show();
        await win.setFocus();
      } catch (_) {}
      try { await flushSave(); } catch (_) {} // 先落盘；存档失败不阻塞确认框弹出
      openQuitDialog();
    }).catch(() => {});
  }

  // 最后一道防线：同步写 localStorage（浏览器/WebView 保证落盘，进程被杀也不丢），
  // 只同步写这一份，异步写文件来不及。安卓被杀、锁屏清后台都靠它兜
  const saveLastChance = () => {
    if (window.__resettingSave) return;
    saveSessionState({ manualBike: road.isManualBike() }); // 骑行中刷新/关闭：记录骑行状态供恢复
    if (gameData) {
      flushBuffRecord();   // 先把"生效中的 buff"同步进 gameData，最后一道防线也不能漏
      gameData.stats.lastSaveTime = Date.now();
      try { localStorage.setItem('pokemon_idle_save', JSON.stringify(gameData)); } catch (_) {}
    }
    try { localStorage.setItem('pokemon_idle_road', JSON.stringify({ roadIdx: _roadIdx, fished: getFishingGuarantee().fished })); } catch (_) {}
  };
  window.__saveLastChance = saveLastChance; // 供刷新按钮在 reload 前同步落盘
  window.addEventListener('beforeunload', saveLastChance);
  window.addEventListener('pagehide', saveLastChance); // 移动端 WebView 更可靠的是 pagehide

  // 浏览器最小化/切后台：记账 + 立即结算进行中的遭遇——遭遇中的自动丢球由 showEncounter 的
  // 1.5s 定时器触发，该定时器会被浏览器冻结导致画面卡住；切后台立即启动后台快速结算。
  // 记账/开关统一收敛在 background-catchup.js，此处只注入运行依赖
  initBackgroundCatchup({
    // 按“路面时钟是否在跑”判断，不是按当前页面：手机/图鉴/商店等页面路面仍 active，切后台照样补；
    // 钓鱼/孵蛋/单屏对战等路面被主动暂停的场合不记账。遭遇 phase 单独放行，跨后台的遭遇要能结算。
    isIdleRoadActive: () => (phase === 'idle'
      ? road.isActive()
      : phase === 'encounter' || phase === 'caught' || phase === 'fled'),
    isBike: () => road.isBike(),
    buffRemaining: () => {
      const now = Date.now();
      let ms = 0;
      if (honeyBuffActive) ms = Math.max(ms, honeyCountdownEnd > now ? honeyCountdownEnd - now : honeyPausedRemaining);
      if (charmBuffActive) ms = Math.max(ms, charmCountdownEnd > now ? charmCountdownEnd - now : charmPausedRemaining);
      return ms;
    },
    onHidden: () => settleEncounterForBackground(),
    // 回前台：离开得久就把屏上那只当"早该打完"静默结算并刷新画面（阈值与暂停守卫在函数里）；
    // 离开得短就什么都不做，让自动丢球计时器等原流程接着跑
    onShown: (awaySec) => settleStaleEncounter(awaySec).catch(() => {}),
  });
  startBackgroundCatchup();
  startEventRefresh(); // 全服事件排期：先吃缓存再拉最新（拉不到就退回本地随机事件）
  startActivityRefresh(); // 限时活动：服务端发开关+时间段，入口长在手机第三页（拉不到就不显示）
  startLotteryRefresh(); // 每日抽奖：连上服务器才摆手机入口，默认跟在「全服事件」后面
  // 资源热更：延后几秒跑，别跟开局抢带宽；失败/不支持都静默跳过（PC 端自定义协议没有 SW 就自动不跑）
  setTimeout(() => { import('./hot-update.js').then(m => m.startHotUpdate()).catch(() => {}); }, 4000);

  // 回前台：后台期间遭遇可能已结算完，校准战斗曲，避免残留的战斗曲与地区曲叠加播放
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncBattleMusic();
    else saveLastChance(); // 切后台/最小化先同步存一份：红米这类系统随时可能直接杀进程
  });
}

// 启动画面落位：旋转结束后道具依次飞向各自对应的背包槽位/糖果计数
// 偏移值写死（相对环中心，与真实 UI 大致对应：精灵球/糖果在左下角，高级球中左，护符在右）
const SPLASH_DROP = [
  { dx: -200, dy: 240 }, // 精灵球 → 左下角槽位
  { dx: -120, dy: 240 }, // 高级球 → 中左
  { dx: -40,  dy: 240 }, // 大师球
  { dx: 40,   dy: 240 }, // 神秘蛋
  { dx: 120,  dy: 240 }, // 甜甜蜜
  { dx: 200,  dy: 240 }, // 闪耀护符 → 右侧槽位
  { dx: -200, dy: 290 }, // 糖果 → 左下角糖果计数
];

// 开机落位动画：道具环旋转结束后依次飞向背包槽位/糖果计数实际位置，最后一个道具（糖果）落位完成后淡出并回调
// silent=true 时 splash 动画期间禁声（老玩家启动），首次 splash（开场剧情后）silent=false 让开场曲延续
function startSplashDrop(onDone, silent = true) {
  const splash = $('splash');
  const ring = document.getElementById('splashRing');
  const items = [...document.querySelectorAll('.splash-item')];
  const slots = [...document.querySelectorAll('#bagPage1 .bag-slot')];
  const candy = document.getElementById('statProgress');
  const autoStatus = document.getElementById('statAutoStatus');
  const timeEl = document.getElementById('statTime');
  document.body.classList.remove('booting'); // 首帧藏起来的整页在这里放开（提前于早退分支，避免一直黑屏）
  if (!splash || !ring || items.length === 0) { onDone?.(); return; }
  if (silent) setSplashLocked(true);
  splash.style.display = 'flex';
  // splash 期间背包顶部只留一条线：指示条自己变形，盒子尺寸不变（藏起来会在动画结束时挤布局）
  const bagInd = $('bagPageIndicator');
  if (bagInd) bagInd.classList.add('splash-line');
  // 启动画面期间禁用标题栏右侧按钮（图鉴/商店/统计/设置/最小化/关闭），动画结束后恢复
  const controls = document.querySelector('.window-controls');
  if (controls) controls.classList.add('controls-disabled');
  // 启动期间背包槽位、糖果计数与底部统计栏先隐藏，道具落位时再依次浮现
  slots.forEach(s => s.classList.add('splash-hidden'));
  if (candy) candy.classList.add('splash-hidden');
  if (autoStatus) autoStatus.classList.add('splash-hidden');
  if (timeEl) timeEl.classList.add('splash-hidden');
  // 手游模式底部入口行：与统计栏同拍依次淡入
  const navBtns = isDualLayout() ? [...document.querySelectorAll('.window-controls .control-btn')] : [];
  navBtns.forEach(b => b.classList.add('splash-hidden'));
  // 开场剧情结束后恢复布局：splash 已显示，此时释放 screen-wrapper 的收缩高度（避免屏幕在 splash 出现前跳回原高度闪现）
  const sw = document.querySelector('.screen-wrapper');
  if (sw) {
    sw.classList.remove('boot-collapse');
    sw.style.flex = '';
    sw.style.height = '';
    sw.style.transition = '';
  }
  // 底部背包/统计栏与顶部按钮统一恢复：splash 已显示且槽位已隐藏，背包栏整体淡入，避免瞬间闪现
  if (document.body.classList.contains('boot-no-ui')) {
    document.body.classList.remove('boot-no-ui');
    const bar = document.querySelector('.backpack-bar');
    if (bar) bar.classList.add('splash-reveal');
  }
  setTimeout(() => {
    ring.style.animation = 'none';
    items.forEach(el => {
      const s = el.classList.contains('splash-item--sm') ? 18 / 22 : 18 / 30;
      el.style.transition = 'transform 0.35s ease';
      el.style.transform = `translate(0, 0) scale(${s})`;
    });
    // 聚拢完成后依次飞向各自的目标槽位，偏移实时测量
    setTimeout(() => {
      items.forEach((el, i) => {
        const target = slots[i] || (i === 6 ? candy : null);
        let t = SPLASH_DROP[i] || { dx: 0, dy: 240 };
        if (target && el.getBoundingClientRect && target.getBoundingClientRect) {
          const er = el.getBoundingClientRect();
          const tr = target.getBoundingClientRect();
          t = {
            dx: (tr.left + tr.width / 2) - (er.left + er.width / 2),
            dy: (tr.top + tr.height / 2) - (er.top + er.height / 2),
          };
        }
        const s = el.classList.contains('splash-item--sm') ? 18 / 22 : 18 / 30;
        el.style.animation = 'none';
        el.style.transition = 'none';
        el.style.opacity = '1';
        void el.offsetHeight;
        el.style.transition = 'transform 0.55s cubic-bezier(0.4, 0, 1, 1), opacity 0.55s ease';
        el.style.transitionDelay = i * 0.12 + 's';
        el.style.transform = `translate(${t.dx}px, ${t.dy}px) scale(${s})`;
        el.style.opacity = '0';
        // 对应背包槽位浮现
        if (target) {
          setTimeout(() => {
            target.classList.remove('splash-hidden');
            target.classList.add(i === 6 ? 'stats-fade' : 'bag-slot--pop');
            // 糖果（左）浮现后，统计栏中（自动状态）、右（挂机时间）按同一 120ms 节奏依次跟随
            if (i === 6) {
              // 底部入口行同拍：按同一 120ms 节奏从左到右依次淡入
              navBtns.forEach((b, k) => setTimeout(() => {
                b.classList.remove('splash-hidden');
                b.classList.add('stats-fade');
              }, k * 120));
              if (autoStatus) {
                setTimeout(() => {
                  autoStatus.classList.remove('splash-hidden');
                  autoStatus.classList.add('stats-fade');
                }, 120);
              }
              if (timeEl) {
                setTimeout(() => {
                  timeEl.classList.remove('splash-hidden');
                  timeEl.classList.add('stats-fade');
                }, 240);
              }
            }
          }, i * 120 + 300);
        }
      });
      setTimeout(() => {
        const splash = $('splash');
        if (splash) {
          splash.classList.add('hide');
          setTimeout(() => {
            splash.remove();
            // 开场期间保持禁用；先解除禁用再清渐显类，避免按钮组闪一次压暗
            if (controls && !window.__introActive) controls.classList.remove('controls-disabled');
            // splash 结束：恢复背包页码指示条（两段短的重新出现）
            if (bagInd) bagInd.classList.remove('splash-line');
            // 清理第一页槽位的落位弹出类：类还在时第一页从隐藏恢复显示（翻回第一页）会重放缩放动画
            slots.forEach(s => s.classList.remove('bag-slot--pop'));
            // 移除开机渐显动画类：否则 statAutoStatus/statTime 与入口按钮每次从隐藏恢复都会重播淡入
            if (autoStatus) autoStatus.classList.remove('stats-fade');
            if (timeEl) timeEl.classList.remove('stats-fade');
            navBtns.forEach(b => b.classList.remove('stats-fade'));
            if (silent) setSplashLocked(false);
            onDone?.();
          }, 550);
        } else {
          if (silent) setSplashLocked(false);
          onDone?.();
        }
      }, (items.length - 1) * 120 + 550);
    }, 250);
  }, 1000);
}

document.addEventListener('DOMContentLoaded', init);
