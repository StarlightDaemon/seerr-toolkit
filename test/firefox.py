"""Standalone loopback-only Violentmonkey installation test. Supply a local XPI and driver."""
import contextlib
import http.server
import json
import os
from pathlib import Path
import threading
import time
from selenium import webdriver
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.by import By
from selenium.webdriver.firefox.service import Service
from selenium.webdriver.support.ui import WebDriverWait
from selenium.common.exceptions import TimeoutException

origin = "http://127.0.0.1:5055/"
version = json.loads(Path("package.json").read_text())["version"]
next_version = version.rsplit(".", 1)[0] + "." + str(int(version.split(".")[-1]) + 1)
feed = b"https://github.com/StarlightDaemon/seerr-toolkit/releases/latest/download/"
script = Path("seerr-toolkit.user.js").read_bytes().replace(feed, origin.encode())
metadata = Path("seerr-toolkit.meta.js").read_bytes().replace(feed, origin.encode())
assert script.startswith(metadata) and metadata.count(origin.encode()) == 2
downloads = []
def upgrade(data):
    return data.replace(version.encode(), next_version.encode())
writes = []
page = b'''<!doctype html><title>Seerr synthetic</title>
<script type="application/json" id="__NEXT_DATA__">{"props":{"currentSettings":{"movie4kEnabled":false,"series4kEnabled":false,"partialRequestsEnabled":true}}}</script>
<style>body{font:16px system-ui;background:#0b1221;color:white;margin:4vw}a{color:#a5b4fc}button{padding:10px}</style>
<div class="sidebar"><nav><a href="/">Discover</a><a href="/requests">Requests</a><a href="/discover/movies">Movies</a></nav></div><main><h1>Discover / Local Firefox fixture</h1><div data-testid="title-card"><a href="/movie/42"><h2 data-testid="title-card-title">Example</h2></a><div><button id="req">Request</button></div></div></main>'''

class Local(http.server.BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, body, mime="application/json", status=200):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/":
            self.reply(page, "text/html")
        elif self.path.startswith("/seerr-toolkit.user.js"):
            downloads.append("script")
            self.reply(upgrade(script) if "metadata" in downloads else script, "application/javascript")
        elif self.path.startswith("/seerr-toolkit.meta.js"):
            downloads.append("metadata")
            self.reply(upgrade(metadata), "application/javascript")
        elif self.path == "/api/v1/status":
            self.reply(b'{"version":"3.5.2"}')
        elif self.path.startswith("/api/v1/request?"):
            self.reply(b'{"pageInfo":{"results":0},"results":[]}')
        elif self.path == "/api/v1/auth/me":
            self.reply(b'{"id":1,"permissions":32}')
        else:
            self.reply(b"{}", status=404)

    def do_POST(self):
        payload = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        writes.append((self.path, payload))
        self.reply(b'{"status":1,"id":7}', status=201)

options = webdriver.FirefoxOptions()
options.binary_location = os.environ.get("FIREFOX_BIN", "/usr/bin/firefox-esr")
options.add_argument("-headless")
for key in ["network.captive-portal-service.enabled", "network.connectivity-service.enabled",
            "extensions.update.enabled", "app.update.auto", "datareporting.healthreport.uploadEnabled",
            "browser.shell.checkDefaultBrowser", "network.dns.disablePrefetchFromHTTPS"]:
    options.set_preference(key, False)
options.set_preference("network.proxy.type", 1)
options.set_preference("network.proxy.no_proxies_on", "127.0.0.1,localhost")
for protocol in ["http", "ssl", "socks"]:
    options.set_preference("network.proxy." + protocol, "127.0.0.1")
    options.set_preference("network.proxy." + protocol + "_port", 1)
options.set_preference("network.dns.localDomains", "")
options.set_preference("network.trr.mode", 5)
options.set_preference("network.dns.disablePrefetch", True)
options.set_preference("media.peerconnection.enabled", False)
with http.server.ThreadingHTTPServer(("127.0.0.1", 5055), Local) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with webdriver.Firefox(service=Service(executable_path=os.environ["GECKODRIVER"]), options=options) as d:
        print("Firefox", d.capabilities["browserVersion"], flush=True)
        d.install_addon(str(Path(os.environ["VM_XPI"]).resolve()), temporary=True)
        time.sleep(2)
        d.set_page_load_timeout(5)
        original = d.current_window_handle
        with contextlib.suppress(TimeoutException):
            d.get(origin + "seerr-toolkit.user.js")
        time.sleep(3)
        for tab in d.window_handles:
            d.switch_to.window(tab)
            if d.current_url.startswith("moz-extension:") and "Installing script" in d.title:
                break
        assert f"Seerr Toolkit v{version}" in d.find_element(By.TAG_NAME, "body").text, d.title
        installer = d.current_window_handle
        d.execute_script("browser.runtime.openOptionsPage()")
        time.sleep(1)
        dashboard = next(h for h in d.window_handles if h not in (original, installer))
        d.switch_to.window(installer)
        d.find_element(By.XPATH,"//button[normalize-space()='Install']").click()
        time.sleep(2)
        d.switch_to.window(dashboard)
        d.refresh()
        time.sleep(2)
        d.find_element(By.XPATH, "//*[normalize-space(text())='Installed scripts']").click()
        wait = WebDriverWait(d, 10)
        wait.until(lambda x: f"Seerr Toolkit v{version}" in x.find_element(By.TAG_NAME, "body").text)
        d.execute_async_script("browser.runtime.sendMessage({cmd:'CheckUpdate'}).then(arguments[0])")
        print("Update requests", downloads, flush=True)
        assert downloads[-2:] == ["metadata", "script"]
        d.refresh()
        wait.until(lambda x: f"Seerr Toolkit v{next_version}" in x.find_element(By.TAG_NAME, "body").text)
        assert d.find_element(By.TAG_NAME, "body").text.count("Seerr Toolkit v") == 1
        print("One installed entry after versioned title upgrade", version, next_version, flush=True)
        d.switch_to.window(original)
        d.get(origin)
        wait = WebDriverWait(d, 10)
        wait.until(lambda x: x.find_element(By.XPATH,"//button[normalize-space()='Enable one-click']")).click()
        wait.until(lambda x: x.find_elements(By.CSS_SELECTOR, ".st-card"))
        toggle = wait.until(lambda x: x.find_element(By.CSS_SELECTOR, ".sidebar nav .st-menu"))
        items = d.find_elements(By.CSS_SELECTOR, ".st-submenu button")
        assert len(items) > 1 and all(item.find_element(By.CSS_SELECTOR, "svg[aria-hidden=true] path").get_attribute("d") for item in items)
        toggle.click()
        assert toggle.get_attribute("aria-expanded") == "false"
        toggle.click()
        d.find_element(By.XPATH, "//div[@class='st-submenu']/button[normalize-space()='My Requests']").click()
        wait.until(lambda x: "No requests on this page" in x.find_element(By.CSS_SELECTOR, ".st-inlay .st-tool").text)
        assert d.current_url.endswith("#seerr-toolkit/my-requests")
        d.find_element(By.CSS_SELECTOR, ".st-close").click()
        wait.until(lambda x: x.find_element(By.ID, "req").is_displayed() and "#" not in x.current_url)
        d.find_element(By.XPATH, "//div[@class='st-submenu']/button[normalize-space()='Toolkit Settings']").click()
        wait.until(lambda x: x.find_element(By.XPATH,"//button[normalize-space()='Sidebar']")).click()
        d.find_element(By.CSS_SELECTOR, "[data-slot='movies'] input").click()
        d.find_element(By.CSS_SELECTOR, "[aria-label='Custom Seerr order']").click()
        for source, target in [("menuSearch", "menuRequests"), ("requests", "discover")]:
            handle = d.find_element(By.CSS_SELECTOR, f"[data-slot='{source}'] .st-grip")
            destination = d.find_element(By.CSS_SELECTOR, f"[data-slot='{target}'] .st-grip")
            d.execute_script("arguments[0].scrollIntoView({block:'center'})", handle)
            ActionChains(d).drag_and_drop(handle, destination).perform()
        d.find_element(By.XPATH, "//button[normalize-space()='Save settings']").click()
        wait.until(lambda x: x.find_elements(By.CSS_SELECTOR, "nav[data-st-ordered] .st-submenu button"))
        assert d.find_element(By.CSS_SELECTOR, ".st-submenu button").text == "Quick search"
        links = d.find_elements(By.CSS_SELECTOR, ".sidebar nav a")
        assert not links[2].is_displayed()
        assert links[1].rect["y"] < links[0].rect["y"]
        d.execute_script("for(let i=0;i<5;i++)document.getElementById('req').click()")
        wait.until(lambda x: "Pending approval" in x.find_element(By.TAG_NAME, "body").text)
        assert writes == [("/api/v1/request", {"mediaId":42,"mediaType":"movie","is4k":False})], writes
        assert "Requesting" not in d.find_element(By.TAG_NAME, "body").text
        d.save_screenshot(os.environ.get("EVIDENCE","../../evidence")+"/firefox.png")
        print("Violentmonkey install, opt-in, sidebar icons, My Requests page, drag and drop both lists, hide Movies, five clicks, one synthetic Standard POST, pending approval passed")
    server.shutdown()
