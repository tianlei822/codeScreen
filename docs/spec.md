# Spec: Cinematic Code Operations Screen

## Objective

Build a local, full-viewport web interface that evokes a cinematic operations terminal. The screen must divide information into visually distinct regions and continuously stream fictional code, process load, model-training metrics, and memory activity without reading files or executing commands on the host.

The refined version adds a consistent inline icon language, a source-code cycle of at least 64 lines, and launchers for Windows, macOS, and Linux.

The performance edition adds three live gauges, a changing multi-series performance chart, and a continuously following source-output buffer of up to 72 rendered lines.

The training edition adds a `top`-style in-place process table with proportional CPU bars, a bounded epoch stream with changing loss and accuracy, larger gauges, and panel-specific semantic accent colors. The source pane starts full and replaces its oldest line from the first runtime tick.

The instrumentation edition increases information density without adding new primary panels: the process summary exposes user/system/I/O-wait/idle CPU shares, training adds throughput/VRAM/ETA, system history adds FPS/power/P99 indicators, and memory activity adds HEAP/VRAM/CACHE bank utilization above a denser bounded telemetry stream.

The task-runner edition adds a character-drawn terminal job that travels through a four-stage pipeline, exposes progress and task details, follows the global pause state, and adds compact RX/TX/jitter telemetry to the secure-link header.

The experience edition replaces independent random metrics with a shared scenario model, adds lifecycle incidents and trend context, introduces panel focus and mobile single-panel navigation, and exposes process/chart exploration controls without adding dependencies or real machine access.

## Tech Stack

- Semantic HTML5
- Modern CSS with Grid, custom properties, and reduced-motion support
- Vanilla ES modules
- Python 3 standard-library HTTP server for local use and tests
- Google Chrome headless mode for runtime verification

No package installation, backend, remote font, image, API, or tracking request is allowed.

## Commands

- Run locally on any platform: `python3 start.py`
- Run without opening a browser: `python3 start.py --no-browser`
- Open: `http://127.0.0.1:4173`
- Test and syntax check: `python3 -B -m unittest discover -s tests -v`
- Browser render: `google-chrome --headless=new --no-sandbox --disable-gpu --dump-dom --virtual-time-budget=1500 http://127.0.0.1:4173`

## Project Structure

- `index.html`: semantic dashboard shell and accessible controls
- `styles.css`: responsive terminal layout, visual system, and motion
- `terminal-data.js`: fictional stream content, cycle state, and formatting helpers
- `app.js`: timers, stream rendering, pause control, and live telemetry
- `tests/test_dashboard.py`: real-browser smoke and source-level accessibility checks
- `docs/spec.md`: requirements and implementation contract
- `README.md`: local run instructions
- `start.py`: dependency-free cross-platform launcher
- `start.sh`, `start.command`, `start.bat`: native platform entry points

## Code Style

Use small, direct functions and descriptive camelCase names. DOM hooks use `data-*` attributes; styling uses class names.

```js
function appendStreamLine(container, entry) {
  const line = document.createElement("div");
  line.className = `code-line code-line--${entry.tone}`;
  line.textContent = entry.text;
  container.append(line);
}
```

## Testing Strategy

- Use Python `unittest` and an ephemeral local HTTP server.
- Render the page in real headless Chrome and inspect the post-JavaScript DOM.
- Assert that the region structure, accessible motion control, live status, and generated stream lines exist.
- Verify responsive screenshots manually at 320, 768, 1024, and 1440 pixels.
- Check browser stderr/console output for runtime errors during final verification.

## Boundaries

- Always: remain offline, use semantic labels, honor `prefers-reduced-motion`, and keep animation bounded.
- Ask first: add dependencies, connect to local files/processes, or introduce external requests.
- Never: execute terminal commands from the UI, expose machine data, add secrets, or commit/push without request.

## Success Criteria

1. A local command opens a polished, full-screen terminal dashboard with at least five distinct regions.
2. Multiple regions continuously append fictional code/log data at independent rates while keeping DOM size bounded.
3. The layout remains usable at 320, 768, 1024, and 1440 pixel widths.
4. A keyboard-accessible control pauses and resumes data motion; reduced-motion users receive a stable presentation.
5. The page makes no external requests and loads without JavaScript errors or warnings.
6. Automated browser smoke tests pass and screenshots confirm the intended cinematic visual hierarchy.
7. Every main panel has a consistent vector icon and the footer exposes supported platform indicators.
8. The fictional source cycle contains at least 64 distinct lines before repeating.
9. Windows, macOS, and Linux users have documented launch commands and native wrapper scripts.
10. CPU load, thermal state, and frame latency are represented by independently changing gauges.
11. The performance history chart changes as simulated samples arrive and remains bounded.
12. The central source output begins with at least 40 lines, continuously follows new output, and keeps no more than 72 rendered lines.
13. A stable ten-row process table refreshes in place, remains sorted by CPU, and exposes proportional load bars plus `top`-style summary metrics.
14. The training panel advances epochs and reports changing loss, accuracy, learning rate, duration, and step metrics.
15. The larger system gauges remain readable at desktop and mobile breakpoints, with color used alongside text labels.
16. The source buffer starts at its 72-line limit and visibly replaces the oldest line from the first runtime tick.
17. The process summary exposes independently changing user, system, I/O-wait, and idle CPU shares.
18. Training rows include throughput, VRAM use, and ETA alongside the existing optimization metrics.
19. The system panel exposes changing FPS, power, and P99 latency indicators below the bounded history chart.
20. The memory panel shows changing HEAP, VRAM, and CACHE utilization and starts with at least twelve bounded telemetry rows.
21. The source panel includes a moving character-drawn task runner with visible phase, progress, elapsed time, and worker details.
22. The task runner and its decorative motion stop with the global pause control and remain stable for reduced-motion users.
23. The desktop header exposes changing RX, TX, and jitter values; compact breakpoints hide the strip without horizontal overflow.
24. CPU, GPU, thermal, latency, power, memory, process load, and training throughput derive from one shared simulated load state.
25. The shared simulation cycles through initializing, nominal, degraded, recovering, and recovered states with text-based severity, bounded event history, and chart markers.
26. Each desktop panel offers a keyboard-accessible focus control; `Escape` restores the dashboard.
27. At widths up to 700 pixels, a five-button navigator shows one complete panel at a time while the pause control remains visible.
28. Dense helper text never uses a six-pixel font and low-priority text retains usable contrast against the terminal background.
29. Process rows support name/PID filtering, keyboard selection, and an in-panel detail inspector.
30. The performance chart supports pointer and arrow-key history inspection; feed speed supports 0.5×, 1×, and 2×.
31. A bilingual guide identifies the display as fictional, explains compact metrics, and documents keyboard shortcuts; background tabs suspend high-frequency updates.

## Open Questions

None. The first version intentionally uses fictional English telemetry for a compact film-terminal appearance; interface help text is bilingual.

## Implementation Tasks

- [x] Establish the semantic panel shell and tests for required regions and controls.
- [x] Add fictional content streams and bounded animation logic.
- [x] Apply responsive visual styling and reduced-motion behavior.
- [x] Verify tests, rendered screenshots, accessibility structure, and local network requests.
- [x] Expand the vector icon system and refine panel details.
- [x] Extend the source cycle to at least 64 lines.
- [x] Add and document Windows, macOS, and Linux launchers.
- [x] Re-run browser, responsive, and launcher verification.
- [x] Add live CPU, thermal, and latency gauges.
- [x] Replace the static sparkline with changing CPU/GPU performance history.
- [x] Convert the source pane to a dense continuously following output buffer.
- [x] Verify performance behavior, responsive layouts, and reduced motion.
- [x] Replace fixed-width activity text with variable process CPU load bars.
- [x] Replace the network stream with bounded model-training epoch metrics.
- [x] Enlarge system gauges and add panel-specific semantic colors.
- [x] Convert the process panel from appended rows to a `top`-style in-place snapshot.
- [x] Start the source panel at a full buffer and cycle it from the first timer tick.
- [x] Add CPU breakdown and secondary training instrumentation.
- [x] Add system event indicators and memory-bank utilization telemetry.
- [x] Verify the denser layout across 320, 768, 1024, and 1440 pixel widths.
- [x] Add the animated character task runner, phase pipeline, and secure-link telemetry.
- [x] Integrate task motion with pause and reduced-motion behavior.
- [x] Replace independent telemetry with a correlated lifecycle scenario model.
- [x] Add incident severity, trend deltas, bounded event history, and performance-chart event markers.
- [x] Add desktop panel focus, mobile single-panel navigation, and narrow-header overflow protection.
- [x] Raise dense-label legibility and reduce decorative scanline intensity.
- [x] Add process filtering/details, feed speed, chart inspection, keyboard shortcuts, and a bilingual guide.
- [x] Suspend high-frequency simulation work while the document is hidden.
