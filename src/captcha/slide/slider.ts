import { PointRecorder, type Dom, type RoundState, type TrackPoint } from 'xq-captcha-core';
import { CLS, SEL } from '../core/selectors';
import type { SlideLayer } from '../render/slide-layer';
import { DragHandler } from './drag-handler';
import { KeyboardHandler } from './keyboard-handler';
import { SlideGeometry } from './geometry';

/**
 * 滑块交互编排：拖动与键盘两条输入路径汇到同一套位移应用与提交逻辑。
 * 位移状态（本包自有的 SlideGeometry）同步更新，绘制走 requestAnimationFrame，
 * 提交时不会读到滞后的偏移。
 *
 * 提交只上报「答完了」，偏移与轨迹由适配器交出，校验请求仍由内核发出。
 */
export class Slider {
  private readonly recorder = new PointRecorder();
  private drag: DragHandler | null = null;
  private keyboard: KeyboardHandler | null = null;
  private startClientX = 0;
  private startClientY = 0;

  constructor(
    private readonly dom: Dom,
    private readonly state: RoundState,
    private readonly geo: SlideGeometry,
    private readonly layer: SlideLayer,
    private readonly onCommit: (offset: number, track: TrackPoint[]) => void,
  ) {}

  get track(): TrackPoint[] {
    return this.recorder.samples;
  }

  attach(): void {
    const block = this.block;

    if (!block) {
      return;
    }

    // init 可重复调用，先解绑再绑，避免同一滑块挂上多份 pointerdown。
    this.detach();

    const enabled = () => this.enabled();

    this.drag = new DragHandler(block, enabled, {
      onStart: (x, y) => this.start(x, y),
      onMove: (x, y) => this.move(x, y),
      onEnd: () => this.submit(),
      onCancel: () => this.abort(),
    });

    this.keyboard = new KeyboardHandler(block, this.geo, enabled, {
      onOffset: (offset) => this.keyMove(offset),
      onCommit: () => this.submit(),
    });

    this.drag.attach();
    this.keyboard.attach();
  }

  detach(): void {
    this.drag?.detach();
    this.keyboard?.detach();
    this.drag = null;
    this.keyboard = null;
  }

  /** 新一轮验证码：滑块归零、轨迹清空。 */
  reset(): void {
    this.recorder.reset();
    this.geo.reset();
    this.paint();
  }

  /** 弹窗隐藏 / 重置：中止进行中的拖动与待触发的键盘提交，保留事件绑定。 */
  suspend(): void {
    this.drag?.cancel();
    this.keyboard?.cancelCommit();
    this.geo.cancelFrame();
    this.geo.moving = false;
    this.block?.classList.remove(CLS.dragging);
  }

  private start(clientX: number, clientY: number): void {
    this.startClientX = clientX;
    this.startClientY = clientY;
    this.state.busy = true;
    this.geo.moving = true;
    this.recorder.begin();
    this.block?.classList.add(CLS.dragging);
  }

  private move(clientX: number, clientY: number): void {
    const offset = Math.max(0, Math.min(clientX - this.startClientX, this.geo.maxOffset));
    const { invScale } = this.state;

    this.recorder.record(offset * invScale, this.geo.markTopY + (clientY - this.startClientY) * invScale);

    if (offset === this.geo.markOffset) {
      return;
    }

    this.geo.markOffset = offset;
    this.geo.frame(() => this.paint());
  }

  private keyMove(offset: number): void {
    this.recorder.record(offset * this.state.invScale, this.geo.markTopY);
    this.geo.markOffset = offset;
    this.paint();
  }

  private submit(): void {
    this.geo.cancelFrame();
    this.geo.moving = false;
    this.state.busy = true;
    this.block?.classList.remove(CLS.dragging);
    this.paint();

    // offset 是图片像素（基准 bg_width），服务端容差只有 8px，这里不能再做二次缩放。
    this.onCommit(Math.round(this.geo.markOffset * this.state.invScale), this.recorder.samples);
  }

  /** 手势被系统打断：不提交，回到可再次拖动的状态。 */
  private abort(): void {
    this.recorder.reset();
    this.geo.reset();
    this.state.busy = false;
    this.block?.classList.remove(CLS.dragging);
    this.paint();
  }

  private paint(): void {
    const block = this.block;
    const offset = this.geo.markOffset;
    const max = this.geo.maxOffset;
    const percent = max > 0 ? Math.round((offset / max) * 100) : 0;

    if (block) {
      block.style.transform = `translateX(${offset}px)`;
      block.setAttribute('aria-valuenow', String(percent));
    }

    const bar = this.dom.query(SEL.progressBar);
    if (bar) {
      bar.style.width = `${percent}%`;
      bar.setAttribute('aria-valuenow', String(percent));
    }

    this.layer.draw();
  }

  /** 滑块只在图片就绪且本轮未提交时接受输入；类型判定由挂载它的适配器负责。 */
  private enabled(): boolean {
    return this.state.imgLoaded && !this.state.busy;
  }

  private get block(): HTMLElement | null {
    return this.dom.query(SEL.slideBlock);
  }
}
