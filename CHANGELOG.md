# 更新日志

本文件记录 `xq-slide-captcha`（滑动验证码）的变更，
格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，
版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。
状态机、传输层、响应判定、弹窗外壳等能力在依赖包 [xq-captcha-core](../xq-captcha-core/CHANGELOG.md) 里，本包只提供滑动适配器、拼图图层与几何换算。

## [未发布]

### 变更
- `.githooks/pre-push` 推 `v*` 标签时，除了同步产物，还会在资源包 `xq-res-slide-captcha` 上打**同名** annotated 标签并推送，Packagist 随之自动出新版（原先只推 commit、版本要人工 `git tag`）。一次推多个标签取最后一个当版本号；已有同名标签不覆盖，res 标签推不上去则中止本次 npm 推送。

## [2.1.6] - 2026-12-16

### 变更
- 依赖锁定 `xq-captcha-core` 2.3.0，让 IIFE 产物带上新的成功态时序：判定通过后只有弹窗内的反馈条先显示「✓ 验证成功」，**触发按钮的同一句文案随弹窗关闭才落下**，不再出现按钮先变绿、弹窗还开着两秒的错位；自动关闭前的停留从写死的 2000ms 变成选项 `successHideMs`（默认 1200）。令牌写入、守卫放行与 `success` 回调仍在判定通过的瞬间，宿主自动提交不受影响。

### 修复
- pre-push 钩子里「资源包有无未推送提交」的基准改用 `git ls-remote` 取到的资源包**远端实际 `main`**：仓库缺 `origin/main` 跟踪引用时旧写法恒真放行，会把上次同步失败留下的产物提交静默跳过。断网时才退回本地引用比对，两者都取不到则中止（click / image 同步改，三份钩子保持逐字同构）。

## [2.1.5] - 2026-12-15

### 其他
- 接入 `.githooks/pre-push`：推 `v*` 标签时自动把 `dist/{js,css}` 同步到 Composer 资源包 `xq-res-slide-captcha` 并推其 `main`（只推 commit、不打标签，Packagist 版本仍等人工 tag）；`package.json` 的 `prepare` 负责挂 `core.hooksPath`。

## [2.1.4] - 2026-12-05

### 新增
- 反馈条与点选包共用画布浮层样式（绝对定位浮在画布下沿）。
- 依赖锁定 `xq-captcha-core` 2.2.0，让 IIFE 产物带上画布浮层支持。

## [2.1.3] - 2026-12-05

### 修复
- 依赖锁定 `xq-captcha-core` 2.1.2，让 IIFE 产物带上 3s 失败提示。

## [2.1.2] - 2026-12-03

### 修复
- 依赖锁定 `xq-captcha-core` 2.1.1，让 IIFE 产物带上画布修复。

## [2.1.1] - 2026-12-03

### 变更
- 提示文案跟随后端下发的 `hint`，不再写死。

### 修复
- `attach` / `detach` 调用 `super`，并复用 `repaint` 重绘叠加层。

## [2.1.0] - 2026-12-03

### 变更
- `SlideAdapter` 改继承 core 的 `CanvasAdapter`：背景渲染仪式交给 `paintBackground()`，滑块图层在其后叠加，就绪只走 `markReady()`，换图收场走 `clearCanvas()`。
- 拖动/键盘闸门改问 `ctx.acceptsInput()`，本包只追加「手势未进行中」（`!geo.moving`），不再读 `state.busy`。
- 删除本包重复的 `DEFAULT_BG`，改从 core 取；门面改 `extends BaseCaptcha<SlideAdapter>`。
- 依赖升到 `xq-captcha-core ^2.1.0`；入口类型转出保持手抄清单。

## [2.0.0] - 2026-12-03

### 变更
- 删除本包重复的内核与 UI 桩（`core/` 的 callbacks·data-client·dom·http·state·types、`render/` 的 canvas·image-loader、`verify/` 的 response·submitter、`ui/` 的 hint·loading）与自有的 `track-recorder`，轨迹采集统一由 core 的 `PointRecorder` 承担。
- `SlideAdapter` 只留拼图图层、几何与拖动/键盘输入：提示条改用 `hooks.shell.hint` + `ctx.setHint()`，解码改用 core 的 `loadImage()`，弹窗骨架由 core 的 `buildModalShell` 生成。
- 几何换算独立成 `src/captcha/slide/geometry.ts`，键盘无障碍操作按职责拆到 `keyboard-handler`。
- 依赖升到 `xq-captcha-core ^2.0.0`；README 修正演示后端容差常量（8 像素），把弹窗与主题说明指向 core 的 `ModalHost` / `ThemeController`。

## [1.1.3] - 2026-11-25

### 其他
- 锁定 `xq-captcha-core` 1.1.2（`challenge_id` 载荷与失败文案透传随产物生效）。

## [1.1.2] - 2026-11-25

### 修复
- 提示条改用 `hidden` 属性，恢复验证失败的可见提示。

## [1.1.1] - 2026-11-25

### 变更
- 提交 payload 从字符串化的 `{ captcha_r: String(offset), slide_track: JSON.stringify(track) }` 改为原生的 `{ captcha_r: offset, slide_track: track }`，随 core 1.1.1 的传输层走 `application/json`；演示 mock 同步直接读取数组与数字。
- 依赖升到 `xq-captcha-core ^1.1.1`。

## [1.1.0] - 2026-11-24

### 新增
- 接入 core 1.1.0 的 HTML5 静态守卫（`setCustomValidity` 拦截未验证提交）。

### 修复
- `State.maxOffset` 未初始化导致滑块位移被钳制为 0、完全无法拖动。

### 文档
- README 与演示页接入说明补充守卫 `input` 与 `novalidate` 注意事项。
- 依赖升到 `xq-captcha-core ^1.1.0`。

## [1.0.0] - 2026-11-22

### 新增
- 首个版本：滑动验证码组件（Bootstrap 弹窗、拼图图层与拖动/键盘操作、轨迹采集、提交与令牌回填、演示页）。
