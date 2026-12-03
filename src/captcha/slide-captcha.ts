import {
  BaseCaptcha,
  CanvasAdapter,
  CanvasSurface,
  type CaptchaContext,
  type CaptchaData,
  type CaptchaHooks,
  type TrackPoint,
} from 'xq-captcha-core';
import { resolveOptions, type Options } from './core/options';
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
 * 背景图的渲染仪式走 `CanvasAdapter`，偏移与轨迹经 `ctx.commit()` 交回内核，本类不直接发校验请求。
 */
class SlideAdapter extends CanvasAdapter {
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
    this.slider = new Slider(ctx, this.geo, this.layer, (offset, track) => {
      this.offset = offset;
      this.samples = track;
      ctx.commit();
    });
  }

  buildModal(): HTMLElement {
    return buildModal(this.ctx.options as Options);
  }

  override attach(): void {
    super.attach();
    this.slider.attach();
  }

  override detach(): void {
    super.detach();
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
    this.clearCanvas();
  }

  async render(data: CaptchaData): Promise<void> {
    this.geo.applyData(data);
    this.ctx.setHint(data.hint ?? (this.ctx.options as Options).slideText);

    const image = await this.paintBackground(data);

    if (!image) {
      // 解码在途时已换图：新轮次的 render 会重画，这里落笔只会盖住新图。
      return;
    }

    // 滑块最大位移要在画布测量之后算，图层画完才收遮罩放行作答。
    this.geo.updateMaxOffset(this.ctx.state.imgWidth, this.ctx.state.scale);
    this.canvas.clearAt(1);
    this.layer.setImage(image);
    this.markReady();
    this.slider.reset();
  }

  collectAnswer(): Record<string, unknown> {
    return { offset: this.offset, track: this.samples };
  }

  /** 弹窗真正显示后画布宽度才确定，偏移折算必须重算。 */
  override onShown(): void {
    this.canvas.measure();
    this.repaint();
  }

  /** 背景按新尺寸重画后，位移折算与滑块图层都要跟着重来。 */
  protected override repaint(): void {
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
export class SlideCaptcha extends BaseCaptcha<SlideAdapter> {
  constructor(options: Partial<Options> = {}) {
    super(new SlideAdapter(), HOOKS, options);
  }

  /** 本轮拖动 / 键盘采到的轨迹（图片像素系），供宿主演示与自测查看。 */
  getSlideTrack(): TrackPoint[] {
    return this.adapter.track;
  }
}
