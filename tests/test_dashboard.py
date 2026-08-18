from functools import lru_cache
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest


ROOT = Path(__file__).resolve().parents[1]


def find_chrome():
    candidates = [
        shutil.which(name)
        for name in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser")
    ]
    candidates.append("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
    for variable in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"):
        root = os.environ.get(variable)
        if root:
            candidates.append(str(Path(root) / "Google/Chrome/Application/chrome.exe"))
    return next((candidate for candidate in candidates if candidate and Path(candidate).is_file()), None)


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, _format, *_args):
        pass


class DashboardBrowserTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        chrome = find_chrome()
        if not chrome:
            raise unittest.SkipTest("google-chrome is required for browser smoke tests")

        def handler(*args, **kwargs):
            return QuietHandler(*args, directory=ROOT, **kwargs)

        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        cls.server_thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.server_thread.start()
        cls.url = f"http://127.0.0.1:{cls.server.server_port}/"
        cls.chrome = chrome
        cls.chrome_profile = tempfile.TemporaryDirectory(prefix="code-screen-chrome-")

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.chrome_profile.cleanup()

    @classmethod
    @lru_cache(maxsize=4)
    def rendered_dom(cls, virtual_time_budget=1800):
        try:
            result = subprocess.run(
                [
                    cls.chrome,
                    "--headless=new",
                    "--no-sandbox",
                    "--disable-gpu",
                    f"--user-data-dir={cls.chrome_profile.name}",
                    "--dump-dom",
                    f"--virtual-time-budget={virtual_time_budget}",
                    cls.url,
                ],
                capture_output=True,
                check=True,
                text=True,
                timeout=45,
            )
            return result.stdout
        except subprocess.TimeoutExpired as error:
            dom = error.stdout or ""
            if isinstance(dom, bytes):
                dom = dom.decode("utf-8", errors="replace")
            if "</html>" not in dom:
                raise
            return dom

    def test_page_exposes_required_dashboard_regions(self):
        dom = self.rendered_dom()
        for panel in ("activity", "source", "system", "training", "telemetry"):
            self.assertIn(f'data-panel="{panel}"', dom)

    def test_panel_headers_use_a_shared_icon_system(self):
        dom = self.rendered_dom()
        self.assertGreaterEqual(dom.count('class="panel__icon"'), 5)
        self.assertIn('id="platform-strip"', dom)

    def test_streams_receive_dynamic_lines(self):
        dom = self.rendered_dom()
        rendered_lines = re.findall(r'class="code-line(?:\s|\")', dom)
        self.assertGreaterEqual(len(rendered_lines), 20)

    def test_streams_advance_at_runtime(self):
        initial_dom = self.rendered_dom(50)
        later_dom = self.rendered_dom(1800)
        initial_lines = re.findall(r'class="code-line(?:\s|\")', initial_dom)
        later_lines = re.findall(r'class="code-line(?:\s|\")', later_dom)
        self.assertGreater(len(later_lines), len(initial_lines))

    def test_stream_dom_growth_is_bounded(self):
        dom = self.rendered_dom(30000)
        limits = {"activity": 18, "source": 72, "training": 18, "telemetry": 20}
        for stream, limit in limits.items():
            container = re.search(
                rf'data-stream="{stream}"[^>]*>(.*?)</div>\s*</section>',
                dom,
                re.DOTALL,
            )
            self.assertIsNotNone(container)
            lines = re.findall(r'class="code-line(?:\s|\")', container.group(1))
            self.assertLessEqual(len(lines), limit)

    def test_process_monitor_refreshes_in_place_like_top(self):
        initial_dom = self.rendered_dom(50)
        later_dom = self.rendered_dom(1800)
        initial_refresh = re.search(r'data-refresh-count="(\d+)"', initial_dom)
        later_refresh = re.search(r'data-refresh-count="(\d+)"', later_dom)
        self.assertIsNotNone(initial_refresh)
        self.assertIsNotNone(later_refresh)
        self.assertGreater(int(later_refresh.group(1)), int(initial_refresh.group(1)))

        for dom in (initial_dom, later_dom):
            activity = re.search(
                r'data-stream="activity"[^>]*>(.*?)</div>\s*</section>',
                dom,
                re.DOTALL,
            )
            self.assertIsNotNone(activity)
            cpu_values = [
                int(value)
                for value in re.findall(r'class="code-line[^>]*process-row[^>]*data-cpu="(\d+)"', activity.group(1))
            ]
            self.assertEqual(len(cpu_values), 10)
            self.assertEqual(cpu_values, sorted(cpu_values, reverse=True))
            self.assertGreaterEqual(len(set(cpu_values)), 4)
            self.assertTrue(all(0 <= value <= 99 for value in cpu_values))

    def test_source_buffer_cycles_from_first_runtime_tick(self):
        initial_dom = self.rendered_dom(50)
        later_dom = self.rendered_dom(1800)
        initial_tick = re.search(r'data-scroll-tick="(\d+)"', initial_dom)
        later_tick = re.search(r'data-scroll-tick="(\d+)"', later_dom)
        self.assertIsNotNone(initial_tick)
        self.assertIsNotNone(later_tick)
        self.assertGreater(int(later_tick.group(1)), int(initial_tick.group(1)))

        for dom in (initial_dom, later_dom):
            source = re.search(
                r'data-stream="source"[^>]*>(.*?)</div>\s*<div class="output-status">',
                dom,
                re.DOTALL,
            )
            self.assertIsNotNone(source)
            self.assertEqual(source.group(1).count('class="code-line'), 72)

    def test_training_stream_advances_epochs_and_metrics(self):
        initial_dom = self.rendered_dom(50)
        later_dom = self.rendered_dom(1800)
        initial_count = re.search(r'data-training-count="(\d+)"', initial_dom)
        later_count = re.search(r'data-training-count="(\d+)"', later_dom)
        self.assertIsNotNone(initial_count)
        self.assertIsNotNone(later_count)
        self.assertGreater(int(later_count.group(1)), int(initial_count.group(1)))

        training = re.search(
            r'data-stream="training"[^>]*>(.*?)</div>\s*</section>',
            later_dom,
            re.DOTALL,
        )
        self.assertIsNotNone(training)
        self.assertGreaterEqual(training.group(1).count('class="code-line'), 6)
        self.assertRegex(training.group(1), r'data-epoch="\d+"[^>]+data-loss="0\.\d{4}"')
        self.assertIn('class="training-row__accuracy"', training.group(1))

    def test_dense_instrumentation_modules_are_present(self):
        dom = self.rendered_dom(1800)
        metric_ids = (
            "top-user",
            "top-system",
            "top-io-wait",
            "top-idle",
            "training-throughput",
            "training-vram",
            "training-eta",
            "fps-value",
            "power-value",
            "p99-value",
            "heap-bank",
            "vram-bank",
            "cache-bank",
        )
        for metric_id in metric_ids:
            self.assertIn(f'id="{metric_id}"', dom)

        telemetry = re.search(
            r'data-stream="telemetry"[^>]*>(.*?)</div>\s*</section>',
            dom,
            re.DOTALL,
        )
        self.assertIsNotNone(telemetry)
        self.assertGreaterEqual(telemetry.group(1).count('class="code-line'), 12)

    def test_memory_bank_metrics_change_over_time(self):
        initial_dom = self.rendered_dom(50)
        later_dom = self.rendered_dom(1800)
        initial_revision = re.search(r'id="memory-banks"[^>]+data-revision="(\d+)"', initial_dom)
        later_revision = re.search(r'id="memory-banks"[^>]+data-revision="(\d+)"', later_dom)
        self.assertIsNotNone(initial_revision)
        self.assertIsNotNone(later_revision)
        self.assertGreater(int(later_revision.group(1)), int(initial_revision.group(1)))

    def test_shared_simulation_exposes_lifecycle_alerts_and_trends(self):
        dom = self.rendered_dom(1800)
        incident = re.search(
            r'id="incident-strip"[^>]+data-simulation-tick="(\d+)"[^>]+data-lifecycle-state="([A-Z]+)"[^>]+data-incident-level="([a-z]+)"',
            dom,
        )
        self.assertIsNotNone(incident)
        self.assertGreater(int(incident.group(1)), 0)
        self.assertIn(incident.group(2), {"INITIALIZING", "NOMINAL", "DEGRADED", "RECOVERING", "RECOVERED"})
        self.assertIn(incident.group(3), {"clear", "advisory", "warning"})
        self.assertIn('id="event-log"', dom)
        self.assertIn('id="cpu-trend"', dom)

        system_cpu = re.search(r'id="cpu-value">(\d+)', dom)
        top_cpu = re.search(r'id="top-cpu-total">(\d+)%', dom)
        self.assertIsNotNone(system_cpu)
        self.assertIsNotNone(top_cpu)
        self.assertEqual(system_cpu.group(1), top_cpu.group(1))

    def test_exploration_controls_are_accessible_in_rendered_dom(self):
        dom = self.rendered_dom(1800)
        self.assertEqual(dom.count("data-feed-speed="), 3)
        self.assertRegex(dom, r'data-feed-speed="1"[^>]+aria-pressed="true"')
        self.assertRegex(dom, r'id="process-filter"[^>]+type="search"')
        self.assertIn('id="process-inspector"', dom)
        self.assertRegex(dom, r'id="performance-chart-frame"[^>]+tabindex="0"')
        self.assertIn('id="chart-tooltip"', dom)
        self.assertRegex(dom, r'<button[^>]+class="code-line[^>]+process-row[^>]+aria-pressed="false"')

    def test_source_output_continuously_advances(self):
        initial_dom = self.rendered_dom(50)
        later_dom = self.rendered_dom(1800)
        initial_count = re.search(r'data-output-count="(\d+)"', initial_dom)
        later_count = re.search(r'data-output-count="(\d+)"', later_dom)
        self.assertIsNotNone(initial_count)
        self.assertIsNotNone(later_count)
        self.assertGreater(int(later_count.group(1)), int(initial_count.group(1)))

        source = re.search(
            r'data-stream="source"[^>]*>(.*?)</div>\s*<div class="output-status">',
            later_dom,
            re.DOTALL,
        )
        self.assertIsNotNone(source)
        self.assertGreaterEqual(source.group(1).count('class="code-line'), 40)

    def test_ascii_task_runner_advances_in_place(self):
        initial_dom = self.rendered_dom(50)
        later_dom = self.rendered_dom(1800)
        initial_revision = re.search(r'id="task-console"[^>]+data-revision="(\d+)"', initial_dom)
        later_revision = re.search(r'id="task-console"[^>]+data-revision="(\d+)"', later_dom)
        later_progress = re.search(r'id="task-progress"[^>]+aria-valuenow="(\d+)"', later_dom)
        self.assertIsNotNone(initial_revision)
        self.assertIsNotNone(later_revision)
        self.assertIsNotNone(later_progress)
        self.assertGreater(int(later_revision.group(1)), int(initial_revision.group(1)))
        self.assertGreater(int(later_progress.group(1)), 0)
        self.assertEqual(later_dom.count("data-task-phase"), 4)

    def test_performance_dashboard_exposes_three_gauges(self):
        dom = self.rendered_dom()
        self.assertGreaterEqual(dom.count('class="metric-dial'), 3)
        for gauge in ("cpu-gauge", "thermal-gauge", "latency-gauge"):
            self.assertIn(f'id="{gauge}"', dom)

    def test_performance_chart_changes_over_time(self):
        initial_dom = self.rendered_dom(50)
        later_dom = self.rendered_dom(1800)
        initial_revision = re.search(r'id="performance-chart"[^>]+data-revision="(\d+)"', initial_dom)
        later_revision = re.search(r'id="performance-chart"[^>]+data-revision="(\d+)"', later_dom)
        self.assertIsNotNone(initial_revision)
        self.assertIsNotNone(later_revision)
        self.assertGreater(int(later_revision.group(1)), int(initial_revision.group(1)))

        initial_path = re.search(r'id="performance-cpu-line"[^>]+d="([^"]+)"', initial_dom)
        later_path = re.search(r'id="performance-cpu-line"[^>]+d="([^"]+)"', later_dom)
        self.assertIsNotNone(initial_path)
        self.assertIsNotNone(later_path)
        self.assertNotEqual(initial_path.group(1), later_path.group(1))

    def test_motion_control_and_live_status_are_accessible(self):
        dom = self.rendered_dom()
        self.assertRegex(dom, r'id="motion-toggle"[^>]+aria-pressed="false"')
        self.assertRegex(dom, r'id="feed-status"[^>]+role="status"')
        self.assertNotRegex(dom, r'<footer[^>]+role="status"')
        self.assertIn('id="system-time"', dom)

    def test_reduced_motion_is_supported(self):
        stylesheet = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertIn("@media (prefers-reduced-motion: reduce)", stylesheet)
        self.assertIn(".scanline", stylesheet)

    def test_mobile_status_rules_do_not_hide_platform_icons(self):
        stylesheet = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertNotIn(".statusbar span:nth-child", stylesheet)
        self.assertIn(".statusbar > span:nth-child", stylesheet)

    def test_desktop_shell_has_a_definite_viewport_height(self):
        stylesheet = (ROOT / "styles.css").read_text(encoding="utf-8")
        shell = re.search(r"\.screen-shell\s*\{(.*?)\n\}", stylesheet, re.DOTALL)
        self.assertIsNotNone(shell)
        self.assertRegex(shell.group(1), r"(?m)^\s*height: 100vh;")
        self.assertRegex(shell.group(1), r"(?m)^\s*height: 100dvh;")

    def test_source_cycle_contains_at_least_64_entries(self):
        source = (ROOT / "terminal-data.js").read_text(encoding="utf-8")
        source_block = re.search(r"const sourceLines = \[(.*?)\n\];", source, re.DOTALL)
        self.assertIsNotNone(source_block)
        entries = re.findall(
            r'^\s*\["(?:dim|plain|accent|warn)",',
            source_block.group(1),
            re.MULTILINE,
        )
        self.assertGreaterEqual(len(entries), 64)

    def test_source_cursor_tracks_latest_rendered_line(self):
        dom = self.rendered_dom(1800)
        source = re.search(
            r'data-stream="source"[^>]*>(.*?)</div>\s*<div class="output-status">.*?</div>\s*<div class="source-footer">',
            dom,
            re.DOTALL,
        )
        cursor = re.search(r'id="cursor-position">Ln (\d+),', dom)
        self.assertIsNotNone(source)
        self.assertIsNotNone(cursor)
        rendered_lines = re.findall(r'class="code-line[^>]*>(\d+)', source.group(1))
        self.assertTrue(rendered_lines)
        self.assertEqual(int(rendered_lines[-1]), int(cursor.group(1)))

    def test_cross_platform_launchers_are_available(self):
        for filename in ("start.py", "start.sh", "start.command", "start.bat"):
            self.assertTrue((ROOT / filename).is_file(), filename)

        result = subprocess.run(
            [sys.executable, str(ROOT / "start.py"), "--help"],
            capture_output=True,
            text=True,
            timeout=5,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("--no-browser", result.stdout)

    def test_readme_documents_windows_macos_and_linux(self):
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        for platform in ("Windows", "macOS", "Linux"):
            self.assertIn(platform, readme)


class DashboardSourceTest(unittest.TestCase):
    def test_mobile_navigation_and_panel_focus_controls_are_present(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        script = (ROOT / "app.js").read_text(encoding="utf-8")
        stylesheet = (ROOT / "styles.css").read_text(encoding="utf-8")

        self.assertIn('class="mobile-panel-nav"', html)
        self.assertEqual(html.count("data-mobile-panel="), 5)
        self.assertEqual(html.count("data-focus-panel="), 5)
        self.assertIn("function setActivePanel(panelName)", script)
        self.assertIn("function togglePanelFocus(panelName)", script)
        self.assertRegex(stylesheet, re.compile(r"@media \(max-width: 700px\).*?\.topbar__status time\s*\{\s*display: none;", re.DOTALL))
        self.assertIn(".dashboard.is-focused", stylesheet)

    def test_dense_labels_keep_a_readable_visual_floor(self):
        stylesheet = (ROOT / "styles.css").read_text(encoding="utf-8")

        self.assertIn("--dim: #738171;", stylesheet)
        self.assertNotIn("font-size: 6px", stylesheet)
        self.assertIn("opacity: 0.2;", stylesheet)

    def test_correlated_simulation_contract_is_present(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        script = (ROOT / "app.js").read_text(encoding="utf-8")
        data = (ROOT / "terminal-data.js").read_text(encoding="utf-8")

        self.assertIn('id="incident-strip"', html)
        self.assertIn('id="event-log"', html)
        self.assertIn("SIMULATED DATA", html)
        self.assertIn("const scenarioStages = [", script)
        self.assertIn("function nextSimulationSample()", script)
        self.assertIn("function renderScenarioState(sample)", script)
        self.assertIn("timestamp: new Date()", script)
        self.assertIn(".filter((event) => currentTick - event.tick <= 19)", script)
        self.assertIn('document.addEventListener("visibilitychange"', script)
        self.assertIn("export function nextProcessSnapshot(loadFactor", data)
        self.assertIn("export function nextTraining(loadFactor", data)

    def test_exploration_interaction_contract_is_present(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        script = (ROOT / "app.js").read_text(encoding="utf-8")

        self.assertEqual(html.count("data-feed-speed="), 3)
        self.assertIn('id="process-filter"', html)
        self.assertIn('id="process-inspector"', html)
        self.assertIn('id="performance-chart-frame"', html)
        self.assertIn('id="chart-tooltip"', html)
        self.assertIn('id="help-dialog"', html)
        self.assertIn("界面说明", html)
        self.assertIn("function setFeedSpeed(multiplier)", script)
        self.assertIn("function selectProcess(process)", script)
        self.assertIn("function updateChartInspection(index)", script)
        self.assertIn("function setHelpOpen(isOpen)", script)
        self.assertIn('if (event.key === "Escape" && helpDialog.open) return;', script)
        self.assertIn('event.key === "ArrowLeft"', script)

    def test_ascii_task_runner_contract_is_present(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        script = (ROOT / "app.js").read_text(encoding="utf-8")
        stylesheet = (ROOT / "styles.css").read_text(encoding="utf-8")

        self.assertIn('id="task-console"', html)
        self.assertIn('id="task-ascii"', html)
        self.assertRegex(html, r'id="task-progress"[^>]+role="progressbar"')
        self.assertGreaterEqual(html.count("data-task-phase"), 4)
        self.assertIn("const taskFrames = [", script)
        self.assertIn("function updateTaskRunner()", script)
        self.assertIn(".task-console", stylesheet)


if __name__ == "__main__":
    unittest.main()
