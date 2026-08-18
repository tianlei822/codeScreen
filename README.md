# Kernel Observatory

一个在本机运行的电影化代码监控界面。五个独立区域会以不同速率生成虚构的源码、进程 CPU、模型训练与内存数据；页面不会读取本机文件，也不会执行系统命令。

A local cinematic code-operations display. Five independent regions generate fictional source, process CPU, model-training, and memory data at different rates. The page does not read local files or execute system commands.

- 5 个统一矢量图标标识的监控区域 / Five monitoring regions with a unified vector icon language
- 84 行源码循环，配合独立速率的日志流 / An 84-line source cycle with independently paced data streams
- CPU、热状态与延迟动态仪表盘 / Live CPU, thermal-state, and latency gauges
- 类似 `top` 的固定进程表、CPU 分项、排序与原地刷新 / A `top`-style fixed process table with CPU breakdown, sorting, and in-place refresh
- 训练吞吐量、VRAM、ETA、loss、accuracy 与学习率 / Training throughput, VRAM, ETA, loss, accuracy, and learning rate
- FPS、功耗、P99 延迟与 HEAP/VRAM/CACHE 分区遥测 / FPS, power, P99 latency, and HEAP/VRAM/CACHE bank telemetry
- 持续变化的 CPU/GPU 性能图表与始终满载的 72 行循环代码输出 / A changing CPU/GPU chart and continuously cycling full 72-line code buffer
- 字符绘制的移动任务执行器、四阶段流水线与实时链路遥测 / A moving character-drawn task runner, four-stage pipeline, and live link telemetry
- 统一负载模型驱动 CPU、GPU、温度、延迟、功耗、内存与训练指标 / One correlated load model drives CPU, GPU, thermal, latency, power, memory, and training metrics
- 生命周期告警、趋势变化、事件历史与图表事件标记 / Lifecycle alerts, deltas, event history, and chart event markers
- 桌面聚焦模式、移动端面板导航、进程筛选与图表检查 / Desktop focus mode, mobile panel navigation, process filtering, and chart inspection
- Windows、macOS、Linux 原生入口脚本 / Native launcher scripts for Windows, macOS, and Linux
- 无第三方依赖、无外部请求 / No third-party dependencies or external requests

## 快速运行 / Quick start

需要 Python 3.8 或更高版本。启动器只监听本机 `127.0.0.1`，不会连接外部服务。

Python 3.8 or newer is required. The launcher only listens on local `127.0.0.1` and never connects to an external service.

### Windows

双击 `start.bat`，或在 PowerShell / Command Prompt 中执行：

Double-click `start.bat`, or run from PowerShell / Command Prompt:

```bat
start.bat
```

### macOS

双击 `start.command`，或在 Terminal 中执行：

Double-click `start.command`, or run in Terminal:

```bash
./start.command
```

如果系统阻止首次运行，请在 Finder 中右键 `start.command` 并选择“打开”。

If macOS blocks the first launch, right-click `start.command` in Finder and choose Open.

如果出现权限错误，请先执行 `chmod +x start.command start.sh`。

If a permission error appears, run `chmod +x start.command start.sh` once.

### Linux

在终端执行：

```bash
./start.sh
```

### 通用方式 / Universal command

```bash
python3 start.py
```

启动器会自动打开 [http://127.0.0.1:4173](http://127.0.0.1:4173)。如只需启动服务，可使用 `python3 start.py --no-browser`；如需更改端口，可使用 `--port 8080`。

The launcher opens [http://127.0.0.1:4173](http://127.0.0.1:4173) automatically. Use `python3 start.py --no-browser` to suppress browser launch, or `--port 8080` to select another port.

## 控制 / Controls

- 点击右上角 `[ PAUSE FEED ]` 暂停或恢复动态数据。
- 点击面板标题右侧的 `[+]` 进入聚焦模式，按 `Esc` 退出。
- 移动端使用 `SOURCE / TOP / LOAD / TRAIN / MEM` 切换单面板视图。
- 使用底部 `0.5× / 1× / 2×` 控制模拟速度。
- 进程面板支持名称/PID 筛选；选择进程可查看实时详情。
- 鼠标移动到性能图上，或聚焦图表后按方向键，可检查历史样本。
- 按 `Space` 暂停或恢复；按 `1–5` 选择面板；按 `?` 打开中英文指标说明。
- 系统启用“减少动态效果”时，页面默认暂停动画。
- 页面进入后台时会自动停止高频更新，返回前台后按原状态恢复。

- Click `[ PAUSE FEED ]` in the top-right corner to pause or resume the feed.
- Click `[+]` in a panel header to enter focus mode; press `Esc` to exit.
- On mobile, switch the single-panel view with `SOURCE / TOP / LOAD / TRAIN / MEM`.
- Use `0.5× / 1× / 2×` in the footer to control simulation speed.
- Filter processes by name/PID and select one to inspect its live state.
- Hover the performance chart, or focus it and use the arrow keys, to inspect history.
- Press `Space` to pause, `1–5` to select panels, and `?` for the bilingual metric guide.
- The display starts paused when reduced motion is enabled at the system level.
- High-frequency updates suspend while the page is in the background.

## 验证 / Verify

```bash
python3 -B -m unittest discover -s tests -v
```

浏览器测试使用本机 Google Chrome 渲染实际 DOM，不需要安装第三方包。

The browser smoke tests render the actual DOM with the local Google Chrome installation and require no third-party packages.
