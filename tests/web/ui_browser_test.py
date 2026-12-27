#!/usr/bin/env python3
"""Optional local browser smoke test (requires already-installed Playwright + Chromium).
No downloads, external requests, API keys, or changes to project data.
Run: python3 tests/web/ui_browser_test.py
"""
import functools
import json
import os
import pathlib
import shutil
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright, expect

ROOT = pathlib.Path(__file__).resolve().parents[2]
WEB = ROOT / "Web"


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def click(page, label):
    page.get_by_role("button", name=label, exact=True).click()


def assert_no_overflow(page):
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
    assert page.locator("#room").evaluate("(node)=>node.width === 920 && node.height === 640")


def assert_character_art(frame, name):
    image = frame.locator(".character-render")
    fallback = frame.locator(".avatar")
    expect(image).to_have_attribute("src", f"assets/characters/{name}.png")
    if (WEB / "assets" / "characters" / f"{name}.png").is_file():
        expect(image).to_be_visible()
        expect(fallback).to_be_hidden()
        assert image.evaluate("(img)=>img.complete && img.naturalWidth>0")
    else:
        expect(image).to_be_hidden()
        expect(fallback).to_be_visible()


def finish_care(page):
    click(page, "聯繫專業人員")
    click(page, "查看專業回覆")
    click(page, "完成記錄")
    click(page, "結算當日")


def main():
    chromium = os.environ.get("DL_CHROMIUM") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chromium:
        raise SystemExit("Chromium unavailable; not installing.")
    handler = functools.partial(Handler, directory=str(WEB))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    url = f"http://127.0.0.1:{server.server_port}/"
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
        browser = p.chromium.launch(executable_path=chromium, args=["--no-sandbox"])
        errors = []
        desktop = browser.new_page(viewport={"width": 1280, "height": 920})
        desktop.on("pageerror", lambda err: errors.append(str(err)))
        desktop.goto(url)
        expect(desktop.locator("#teamGrid")).to_contain_text("陳護理師")
        expect(desktop.locator("#teamGrid")).to_contain_text("張護理師")
        expect(desktop.locator("#teamGrid")).to_contain_text("林醫師")
        for index, name in enumerate(("chen", "chang", "lin")):
            assert_character_art(desktop.locator("#teamGrid .character-art").nth(index), name)
        expect(desktop.locator("#homeStage")).to_be_hidden()
        assert_no_overflow(desktop)
        desktop.get_by_label("患者").select_option("P05")
        expect(desktop.locator(".profile")).to_contain_text("阿明")
        assert_character_art(desktop.locator(".profile .character-art"), "ming")
        desktop.get_by_label("患者").select_option("P06")
        expect(desktop.locator(".profile")).to_contain_text("美玲")
        assert_character_art(desktop.locator(".profile .character-art"), "meiling")
        desktop.get_by_label("患者").select_option("P05")
        desktop.get_by_label("工作人員").select_option("N02")
        click(desktop, "安排機位 1")
        expect(desktop.locator("#events")).to_contain_text("阿明 · 機位 1")
        expect(desktop.locator("#events")).to_contain_text("張護理師")
        desktop.reload()
        expect(desktop.locator("#events")).to_contain_text("阿明 · 機位 1")
        finish_care(desktop)
        expect(desktop.locator("#credits")).to_have_text("970")
        click(desktop, "下一天")
        expect(desktop.locator("#day")).to_contain_text("第 2")
        screenshot_folder = os.environ.get("DL_UI_SCREENSHOTS")
        if screenshot_folder:
            pathlib.Path(screenshot_folder).mkdir(parents=True, exist_ok=True)
            desktop.screenshot(path=f"{screenshot_folder}/desktop.png", full_page=True)
        # Replay a pre-v0.3 state using the existing saved action format.
        old_actions = [{"type":"mode","mode":"patient"},{"type":"story","choice":"music"},{"type":"visit"}]
        desktop.evaluate("(data)=>localStorage.setItem('dialysis-life-web-v1',data)", json.dumps({"v":1,"actions":old_actions}))
        desktop.reload()
        expect(desktop.locator("#events")).to_contain_text("林小禾")
        expect(desktop.locator("#events")).to_contain_text("陳護理師")
        expect(desktop.locator("#homeStage")).to_be_hidden()
        # New isolated mobile context: all 7 days with intact game rules and local storage.
        phone = browser.new_page(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True, device_scale_factor=1)
        phone.on("pageerror", lambda err: errors.append(str(err)))
        phone.goto(url)
        assert_no_overflow(phone)
        click(phone, "患者故事")
        expect(phone.locator("#homeStage")).to_be_visible()
        expect(phone.locator(".home-placeholder")).to_be_visible()
        prompts = []
        for day in range(1,8):
            assert_no_overflow(phone)
            expect(phone.locator("#homeStage")).to_be_visible()
            expect(phone.locator("#day")).to_contain_text(f"第 {day}")
            prompts.append(phone.locator(".story>p").first.inner_text())
            click(phone, "安靜地休息一下")
            expect(phone.locator(".story-feedback")).to_contain_text("獨處")
            if screenshot_folder and day==1:
                phone.screenshot(path=f"{screenshot_folder}/mobile-patient.png", full_page=True)
            click(phone, "前往照護中心")
            expect(phone.locator("#homeStage")).to_be_hidden()
            expect(phone.locator("#room")).to_be_visible()
            if day==1:
                phone.reload()
                expect(phone.locator("#room")).to_be_visible()
                expect(phone.locator(".story-feedback")).to_contain_text("獨處")
            finish_care(phone)
            if day<7:
                click(phone, "下一天")
        assert len(set(prompts)) == 7
        expect(phone.locator("#next")).to_be_disabled()
        assert not errors, errors
        browser.close()
    server.shutdown()
    server.server_close()
    print("PASS: desktop roster / staff / save replay; pre-v0.3 saved action compatibility; mobile home image, 7 story days, all care actions, day cap and no horizontal overflow. No browser errors.")


if __name__ == "__main__":
    main()
