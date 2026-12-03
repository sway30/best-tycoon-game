"""Take the screenshots listed in shots.json from the game's own ?shot= scenes.

Run `node serve.ts` first, then `python3 tools/capture.py` (needs Playwright and Chromium).
"""
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8080/'

with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    for shot in json.loads((ROOT / 'shots.json').read_text()):
        phone = shot['width'] < 700
        context = browser.new_context(
            viewport={'width': shot['width'], 'height': shot['height']},
            device_scale_factor=shot['scale'], has_touch=phone, is_mobile=phone)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(BASE + shot['query'])
        page.wait_for_function('window.__shotReady === true', timeout=60000)
        target = ROOT / 'screenshots' / shot['name']
        page.screenshot(path=str(target), type='jpeg', quality=84)
        print(f"{shot['name']}: {target.stat().st_size:,} bytes, errors: {errors or 'none'}")
        context.close()
    browser.close()
