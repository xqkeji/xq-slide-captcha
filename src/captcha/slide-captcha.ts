import {
  BaseCaptcha,
  CanvasSurface,
  CaptchaAdapter,
  loadImage,
  type CaptchaContext,
  type CaptchaData,
  type CaptchaHooks,
  type TrackPoint,
} from 'xq-captcha-core';
import { DEFAULT_BG, resolveOptions, type Options } from './core/options';
import { BOUND_ATTR, CLS, SEL } from './core/selectors';
import { SlideLayer } from './render/slide-layer';
import { SlideGeometry } from './slide/geometry';
import { Slider } from './slide/slider';
import { buildModal, LOADING_SPEC } from './ui/template';

const HOOKS: CaptchaHooks = {
  logPrefix: 'xq-slide-captcha',
  type: 'slide',
  defaultOptions: resolveOptions({}),
  shell: {
    modal: SEL.modal,
    content: SEL.content,
    shakeClass: CLS.shake,
    messages: { msgOk: SEL.msgOk, msgError: SEL.msgError },
    refresh: SEL.refresh,
    hint: SEL.slideText,
    // 关闭按钮由本包自绘，遮罩 / ESC 关闭不算「用户关闭」（与历史行为一致）。
    close: SEL.close,
    closeHook: false,
    boundAttr: BOUND_ATTR,
  },
  loading: LOADING_SPEC,
  // 通过态用本包自有的实心样式，不再依赖 Bootstrap 的 btn-success。
  trigger: {
    selector: SEL.trigger,
    classes: { ripple: CLS.ripple, success: CLS.verified },
  },
};

/**
 * 滑动类型的适配器：画布层、滑块几何与拖动 / 键盘输入。
 * 弹窗骨架、加载遮罩、反馈条、守卫与轮次状态机全部由 core 提供，
 * 偏移与轨迹经 `ctx.commit()` 交回内核，本类不直接发校验请求。
 */
class SlideAdapter extends CaptchaAdapter {
  private canvas!: CanvasSurface;
  private geo!: SlideGeometry;
  private layer!: SlideLayer;
  private slider!: Slider;
  private offset = 0;
  private samples: TrackPoint[] = [];

  override bindContext(ctx: CaptchaContext): void {
    super.bindContext(ctx);
    // 背景 + 滑块两张画布，尺寸始终一致；换图时用 display 收起。
    this.canvas = new CanvasSurface(ctx.dom, ctx.state, {
      selectors: [SEL.bgCanvas, SEL.markCanvas],
      hide: 'display',
      fallbackWidth: () => ctx.dom.query(SEL.canvasWrap)?.clientWidth ?? 0,
    });
    this.geo = new SlideGeometry();
    this.layer = new SlideLayer(this.canvas, ctx.state, this.geo);
    this.slider = new Slider(ctx.dom, ctx.state, this.geo, this.layer, (offset, track) => {
      this.offset = offset;
      this.samples = track;
      ctx.commit();
    });
  }

  buildModal(): HTMLElement {
    return buildModal(this.ctx.options as Options);
  }

  override attach(): void {
    this.slider.attach();
  }

  override detach(): void {
    this.slider.detach();
  }

  override suspend(): void {
    this.slider.suspend();
  }

  reset(): void {
    this.slider.suspend();
    this.slider.reset();
  }

  /** 换图前连滑块图层一起清掉，覆盖默认的 reset()，故不调 super。 */
  override prepareRefresh(): void {
    this.slider.reset();
    this.layer.reset();
    this.canvas.setVisible(false);
    this.canvas.clear();
    this.ctx.loading.show();
  }

  async render(data: CaptchaData): Promise<void> {
    const { state } = this.ctx;
    state.imgWidth = data.bg_width || DEFAULT_BG.width;
    state.imgHeight = data.bg_height || DEFAULT_BG.height;
    this.geo.applyData(data);
    this.ctx.setHint((this.ctx.options as Options).slideText);
    this.canvas.resize(state.imgWidth, state.imgHeight);
    this.ctx.emitRefresh();

    const image = await loadImage(data.image_base64);
    // 解码失败时让异常抛给门面：本轮判失败、遮罩转错误态，不会画出半张图。
    this.canvas.setVisible(true);
    this.canvas.measure();
    this.geo.updateMaxOffset(state.imgWidth, state.scale);
    this.canvas.drawBackground(image);
    this.canvas.clearAt(1);
    this.layer.setImage(image);
    state.imgLoaded = true;
    this.ctx.loading.hide();
    this.slider.reset();
  }

  collectAnswer(): Record<string, unknown> {
    return { offset: this.offset, track: this.samples };
  }

  /** 弹窗真正显示后画布宽度才确定，偏移折算必须重算。 */
  override onShown(): void {
    this.canvas.measure();
    this.geo.updateMaxOffset(this.ctx.state.imgWidth, this.ctx.state.scale);
    this.layer.draw();
  }

  get track(): TrackPoint[] {
    return this.slider.track;
  }
}

/**
 * 滑动拼图验证码前端门面。
 * 公开 API 与轮次状态机由 xq-captcha-core 的 BaseCaptcha 提供。
 */
export class SlideCaptcha extends BaseCaptcha {
  private readonly slideAdapter: SlideAdapter;

  constructor(options: Partial<Options> = {}) {
    const adapter = new SlideAdapter();
    super(adapter, HOOKS, options);
    this.slideAdapter = adapter;
  }

  /** 本轮拖动 / 键盘采到的轨迹（图片像素系），供宿主演示与自测查看。 */
  getSlideTrack(): TrackPoint[] {
    return this.slideAdapter.track;
  }
}
