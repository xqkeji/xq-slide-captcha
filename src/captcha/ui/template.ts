import { buildModalShell, DEFAULT_BG, el, type LoadingSpec, type ModalShellSpec } from 'xq-captcha-core';
import type { Options } from '../core/options';
import { CLS, SEL } from '../core/selectors';

/**
 * 加载遮罩的结构声明：显隐与失败态的状态机在 core 的 Loading 里，
 * 本包的遮罩纵向排布（spinner + 文案），失败态是两行红字。
 */
export const LOADING_SPEC: LoadingSpec = {
  selector: SEL.loading,
  spinnerClass: 'spinner-border text-primary',
  srLabel: '加载中',
  caption: '加载中...',
  errorClass: CLS.loadingError,
  hiddenClass: CLS.hidden,
  renderError(node) {
    const text = document.createElement('div');
    text.className = 'text-danger small fw-semibold text-center';
    text.append('加载失败', document.createElement('br'), '请刷新重试');
    node.replaceChildren(text);
  },
};

/**
 * 画布层：容器用 aspect-ratio 撑高，加载态是它的绝对定位覆盖层，
 * 因此隐藏画布测量缩放比例时布局也不会塌陷。
 * 背景画布承载合成图第 0 段，滑块图层叠在其上。
 */
function buildCanvasWrap(): HTMLElement {
  const wrap = el('div', `${SEL.canvasWrap.slice(1)} position-relative w-100 overflow-hidden rounded border`);
  const loading = el(
    'div',
    `${SEL.loading.slice(1)} position-absolute top-0 start-0 w-100 h-100 z-3 d-flex flex-column align-items-center justify-content-center gap-2`,
  );

  wrap.append(loading);
  wrap.append(
    el('canvas', `${SEL.bgCanvas.slice(1)} position-relative z-1 d-block w-100 h-auto border-0`, {
      width: String(DEFAULT_BG.width),
      height: String(DEFAULT_BG.height),
      'aria-label': '验证码图片',
    }),
  );
  wrap.append(
    el('canvas', `${SEL.markCanvas.slice(1)} position-absolute top-0 start-0 w-100 h-100 z-2 pe-none`, {
      width: String(DEFAULT_BG.width),
      height: String(DEFAULT_BG.height),
    }),
  );

  return wrap;
}

/** 滑轨：滑块（可键盘操作的 role=slider）+ 文案 + 进度条。 */
function buildSlideArea(options: Options): HTMLElement {
  const slide = el('div', `${SEL.slideArea.slice(1)} position-relative w-100 overflow-hidden rounded-pill border`);
  const block = el(
    'button',
    `btn btn-primary rounded-circle d-flex align-items-center justify-content-center p-0 user-select-none ${SEL.slideBlock.slice(1)}`,
    {
      type: 'button',
      tabindex: '0',
      role: 'slider',
      'aria-label': '拖动滑块完成拼图',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': '0',
    },
  );

  const hint = el('span', `${SEL.slideText.slice(1)} d-flex align-items-center justify-content-center pe-none user-select-none`);
  hint.textContent = options.slideText;

  const progress = el('div', 'progress xq-captcha-progress');
  const bar = el('div', `progress-bar ${SEL.progressBar.slice(1)}`, {
    role: 'progressbar',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    'aria-valuenow': '0',
  });
  progress.append(bar);

  slide.append(block, hint, progress);

  return slide;
}

/**
 * 弹窗骨架完全复用 core 的 Bootstrap Modal 构造，本包只声明差异部分：
 * 自绘的关闭按钮（点击由 core 上报为用户关闭）与画布 / 滑轨两个插槽。
 */
export function shellSpec(options: Options): ModalShellSpec {
  const canvasWrap = buildCanvasWrap();

  return {
    id: SEL.modal.slice(1),
    kind: 'slide',
    rootClass: 'xq-captcha-modal',
    rootAttrs: {
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': '人机验证',
      'aria-hidden': 'true',
      tabindex: '-1',
    },
    dialogClass: SEL.dialog.slice(1),
    contentClass: SEL.content.slice(1),
    title: '安全验证',
    close: { mode: 'manual', class: SEL.close.slice(1) },
    body: { top: [canvasWrap], bottom: [buildSlideArea(options)] },
    // 条塞进画布容器里相对图片定位（.xq-captcha-message 规则），滑轨高度变化就不会把提示挤走；
    // 绝对定位后 Bootstrap 的 mt-* 不再参与布局，故类名里不带。
    messages: {
      container: canvasWrap,
      error: `alert alert-danger fade xq-captcha-message ${SEL.msgError.slice(1)} small text-center mb-0`,
      ok: `alert alert-success fade xq-captcha-message ${SEL.msgOk.slice(1)} small text-center mb-0`,
    },
    copyrightClass: `${SEL.copyright.slice(1)} link-secondary small`,
    refresh: {
      class: `btn btn-outline-secondary btn-sm ${SEL.refresh.slice(1)}`,
      text: '刷新',
    },
  };
}

export function buildModal(options: Options): HTMLElement {
  return buildModalShell(options, shellSpec(options));
}
