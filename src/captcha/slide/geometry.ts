import type { CaptchaData } from 'xq-captcha-core';
import { DEFAULT_MARK_WIDTH } from '../core/options';

/**
 * 滑块几何，只有滑动类型用得到，因此留在本包、不进内核状态。
 *
 * `markWidth` / `markTopY` 来自出图数据；`markOffset` / `maxOffset` 是显示像素；
 * 逐帧绘制收在 `frame()` 里，任何状态切换前先 `cancelFrame()`，避免迟到的帧把
 * 已复位的滑块再画回去。
 */
export class SlideGeometry {
  markWidth = DEFAULT_MARK_WIDTH;
  markTopY = 0;
  markOffset = 0;
  maxOffset = 0;
  moving = false;
  private rafId: number | null = null;

  /** 本轮出图数据落一次几何。 */
  applyData(data: CaptchaData): void {
    this.markWidth = data.mark_width || DEFAULT_MARK_WIDTH;
    this.markTopY = typeof data.pos_y === 'number' ? data.pos_y : 0;
  }

  /**
   * 滑块最大位移在显示像素空间：缺口最右 = (图片宽度 - 滑块宽度) × 显示缩放。
   * 不设置会让 move() 把位移钳制到 0，滑块拖不动；
   * 弹窗真正显示后宽度会变，必须跟着重算，否则右侧缺口拖不到。
   */
  updateMaxOffset(imgWidth: number, scale: number): void {
    this.maxOffset = Math.max(0, Math.round((imgWidth - this.markWidth) * scale));
  }

  /** 新一轮：位移归零，尺寸与缺口位置等下一轮出图数据覆盖。 */
  reset(): void {
    this.markOffset = 0;
    this.moving = false;
    this.cancelFrame();
  }

  /** 合并同一帧内的多次位移，只画一次。 */
  frame(draw: () => void): void {
    this.cancelFrame();
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      draw();
    });
  }

  cancelFrame(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
