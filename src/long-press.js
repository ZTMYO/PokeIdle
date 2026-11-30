// ===== iOS 长按补丁 =====
// iOS Safari（含 iPadOS 上所有浏览器，内核都是 WebKit）从 13 起就不派发 contextmenu，
// 长按只会弹系统「搜索/拷贝」菜单，游戏里所有挂在 contextmenu 上的长按功能
// （仓库/图鉴/培育列表菜单、手机桌面整理、战斗中替换宝可梦看详情……）在 iOS 上全部失效。
// 这里在 iOS 触屏上自己计时合成一次 contextmenu，原有的处理器一行都不用改；
// Android / 桌面本来就派发原生 contextmenu，所以不启用，避免重复触发。

const HOLD_MS = 500;        // 与项目里其它长按（手机桌面 500ms）保持一致
const SLOP_PX = 10;         // 手指抖动超过这个距离就当成滑动，取消长按

function isIOS() {
  const ua = navigator.userAgent || '';
  if (/iP(hone|ad|od)/.test(ua)) return true;
  // iPadOS 13+ 的 Safari 会把自己伪装成 Mac，只能靠触点数区分
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

// 这些节点要保留系统长按：输入框（选区/粘贴）和明确标了 data-native-longpress 的
// 图片/文字（赞助二维码、大图、错误详情，长按要能「保存图片」「选中复制」）
function keepNative(el) {
  if (!el || el.nodeType !== 1) return true;
  if (el.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return true;
  return !!el.closest('[data-native-longpress]');
}

let started = false;

export function initLongPress() {
  if (started || !isIOS() || !('ontouchstart' in window)) return;
  started = true;

  let press = null;      // { target, x, y, timer }
  let swallowClick = false; // 长按触发后，松手时吞掉紧随其后的 click

  const cancel = () => {
    if (press) {
      clearTimeout(press.timer);
      press = null;
    }
  };

  document.addEventListener('touchstart', (e) => {
    cancel();
    swallowClick = false;
    if (e.touches.length !== 1) return;
    const target = e.target;
    if (keepNative(target)) return;
    const t = e.touches[0];
    press = {
      target,
      x: t.clientX,
      y: t.clientY,
      timer: setTimeout(() => {
        const p = press;
        press = null;
        if (!p) return;
        swallowClick = true;
        p.target.dispatchEvent(new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          view: window,
          clientX: p.x,
          clientY: p.y,
          button: 2,
          buttons: 2,
        }));
      }, HOLD_MS),
    };
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    if (!press) return;
    const t = e.touches[0];
    if (!t) { cancel(); return; }
    if (Math.abs(t.clientX - press.x) > SLOP_PX || Math.abs(t.clientY - press.y) > SLOP_PX) cancel();
  }, { passive: true });

  // 非 passive：长按松手后阻止浏览器补发 click，否则刚弹出的菜单会被当场点掉
  document.addEventListener('touchend', (e) => {
    cancel();
    if (swallowClick) {
      swallowClick = false;
      if (e.cancelable) e.preventDefault();
    }
  }, { passive: false, capture: true });

  document.addEventListener('touchcancel', () => {
    cancel();
    swallowClick = false;
  }, { passive: true });
}
