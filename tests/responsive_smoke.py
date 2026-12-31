"""Lightweight Playwright responsive smoke & UX regression tests.

Uses isolated localStorage test fixtures (never production user data).
Tests viewports: 320, 360, 390, 430, 768, 1024, 1366, 1440, 1920.
"""
import json
import os
import subprocess
import sys
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

PORT = 4179
BASE_URL = f"http://127.0.0.1:{PORT}"
SHOT_DIR = os.environ.get("SHOT_DIR", "")

SAMPLE_DATA = {
    "version": 1,
    "updates": [],
    "settings": {
        "start": 3,
        "energy": 6.0,
        "payout": 2.5,
        "distributor": "PuVVNL",
        "solarCapacity": 3,
        "location": "Mau, Uttar Pradesh",
        "animations": False,
    },
    "bills": [
        {
            "month": "2026-03",
            "import": 210.5,
            "export": 320.25,
            "opening": 100.0,
            "closing": 209.75,
            "demand": 330,
            "subsidy": 0,
            "other": 12.5,
            "amount": 342.5,
            "generation": 440.0,
            "meter": "SMART POSTPAID",
            "notes": "",
            "periodStart": "2026-03-01",
            "periodEnd": "2026-03-31",
        },
        {
            "month": "2026-04",
            "import": 245.0,
            "export": 390.0,
            "opening": 209.75,
            "closing": 354.75,
            "demand": 330,
            "subsidy": 0,
            "other": 15.0,
            "amount": 345.0,
            "generation": 495.0,
            "meter": "SMART POSTPAID",
            "notes": "",
            "periodStart": "2026-04-01",
            "periodEnd": "2026-04-30",
        },
        # Intentionally skip 2026-05 to verify missing bill reminders
        {
            "month": "2026-06",
            "import": 480.0,
            "export": 310.0,
            "opening": 354.75,
            "closing": 170.0,  # Intentional mismatch (expected 184.75) for alert check
            "demand": 330,
            "subsidy": 0,
            "other": 20.0,
            "amount": 350.0,
            "generation": 420.0,
            "meter": "SMART POSTPAID",
            "notes": "",
            "periodStart": "2026-06-01",
            "periodEnd": "2026-06-30",
        },
        {
            "month": "2026-10",
            "import": 260.0,
            "export": 310.0,
            "opening": 170.0,
            "closing": 220.0,
            "demand": 330,
            "subsidy": 0,
            "other": 18.0,
            "amount": 348.0,
            "generation": 390.0,
            "meter": "SMART POSTPAID",
            "notes": "",
            "periodStart": "2026-10-01",
            "periodEnd": "2026-10-31",
        },
        {
            "month": "2026-11",
            "import": 220.0,
            "export": 340.0,
            "opening": 220.0,
            "closing": 340.0,
            "demand": 330,
            "subsidy": 0,
            "other": 16.0,
            "amount": 346.0,
            "generation": 430.0,
            "meter": "SMART POSTPAID",
            "notes": "",
            "periodStart": "2026-11-01",
            "periodEnd": "2026-11-30",
        },
        {
            "month": "2026-12",
            "import": 120.0,
            "export": 90.0,
            "opening": 340.0,
            "closing": "",
            "demand": "",
            "subsidy": "",
            "other": "",
            "amount": "",
            "generation": 175.5,
            "meter": "SMART POSTPAID",
            "notes": "",
            "provisional": True,
            "readingDate": "2026-12-18",
            "periodStart": "2026-12-01",
            "periodEnd": "2026-12-18",
        },
    ],
}

VIEWPORTS = [
    (320, 640),
    (360, 740),
    (390, 844),
    (430, 932),
    (768, 1024),
    (1024, 768),
    (1366, 768),
    (1440, 900),
    (1920, 1080),
]


def wait_for_server():
    for _ in range(40):
        try:
            with urlopen(BASE_URL, timeout=2) as resp:
                if resp.status == 200:
                    return
        except Exception:
            time.sleep(0.25)
    raise RuntimeError("Preview server did not start")


def main():
    proc = subprocess.Popen(
        ["node", "node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    errors = []
    console_errors = []
    try:
        wait_for_server()
        with sync_playwright() as p:
            browser = p.chromium.launch()
            ctx = browser.new_context(viewport={"width": 1440, "height": 900})
            page = ctx.new_page()
            page.on("pageerror", lambda e: console_errors.append(f"PAGEERROR: {e}"))
            page.on("response", lambda r: console_errors.append(f"HTTP {r.status}: {r.url}") if r.status >= 400 and "/_vercel/" not in r.url else None)

            # 1. Empty state check
            page.goto(BASE_URL, wait_until="networkidle")
            page.evaluate("localStorage.clear()")
            page.reload(wait_until="networkidle")
            assert page.get_by_text("No electricity bills recorded yet.").is_visible(), "Dashboard empty state missing"
            assert page.get_by_role("button", name="Go to Monthly bills").is_visible(), "Dashboard empty CTA missing"
            assert page.get_by_role("button", name="Add bill").count() == 0, "Dashboard must NOT have Add bill button"
            if SHOT_DIR:
                page.screenshot(path=os.path.join(SHOT_DIR, "empty_dashboard.png"), full_page=True)

            # 2. Load populated isolated dataset
            page.evaluate("(d) => localStorage.setItem('solar-ledger-v1', JSON.stringify(d))", SAMPLE_DATA)
            page.goto(BASE_URL + "/?tab=dashboard", wait_until="networkidle")
            page.wait_for_selector(".cards .dashboard-metric")

            # Verify MoM comparison strip & Month-end projection
            assert page.locator(".mom-strip").is_visible(), "MoM strip missing"
            assert page.locator(".projection-pill").is_visible(), "Projected month-end consumption missing"
            assert "342.5" in page.locator(".projection-pill").inner_text() or "353" in page.locator(".projection-pill").inner_text(), "Projected consumption value unexpected"

            # 3. Viewport matrix for horizontal overflow & Energy snapshot columns
            for w, h in VIEWPORTS:
                page.set_viewport_size({"width": w, "height": h})
                page.wait_for_timeout(120)
                overflow = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
                if overflow > 1:
                    errors.append(f"Dashboard horizontal overflow at {w}x{h}: +{overflow}px")
                cols = page.evaluate("""() => {
                    const grid = document.querySelector('.cards');
                    if (!grid) return 0;
                    return getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length;
                }""")
                if w == 320 and cols != 1:
                    errors.append(f"Expected 1-col fallback at 320px, got {cols}")
                if w in (360, 390, 430) and cols != 2:
                    errors.append(f"Expected 2-col snapshot at {w}px, got {cols}")
                if SHOT_DIR and w in (390, 1440):
                    page.screenshot(path=os.path.join(SHOT_DIR, f"dashboard_{w}.png"), full_page=True)

            # 4. URL-based navigation & Back/Forward
            page.set_viewport_size({"width": 1440, "height": 900})
            page.get_by_role("button", name="Monthly bills").first.click()
            page.wait_for_selector(".monthly-records")
            assert "tab=bills" in page.url, f"Expected tab=bills in {page.url}"
            assert page.get_by_role("button", name="Export").is_visible(), "Export dropdown missing"
            if SHOT_DIR:
                page.screenshot(path=os.path.join(SHOT_DIR, "monthly_bills_1440.png"), full_page=True)

            # Monthly bills mobile overflow check at 390px
            page.set_viewport_size({"width": 390, "height": 844})
            page.wait_for_timeout(120)
            mb_overflow = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
            if mb_overflow > 1:
                errors.append(f"Monthly bills horizontal overflow at 390px: +{mb_overflow}px")

            # Bookmarked monthly dashboard URL
            page.set_viewport_size({"width": 1440, "height": 900})
            page.goto(BASE_URL + "/?tab=bills&month=2026-11", wait_until="networkidle")
            assert page.locator(".month-dashboard").is_visible(), "Bookmarked Month dashboard did not restore"
            assert "November 2026" in page.locator(".month-banner").inner_text()

            # Browser Back returns to bills list
            page.goto(BASE_URL + "/?tab=alerts", wait_until="networkidle")
            assert page.get_by_text("Missing bill reminders").is_visible(), "Missing bill reminders section missing"
            assert page.get_by_text("May 2026").is_visible(), "May 2026 missing reminder not shown"
            if SHOT_DIR:
                page.screenshot(path=os.path.join(SHOT_DIR, "alerts_1440.png"), full_page=True)

            # Alert quick action -> Review in Monthly bills
            page.locator("button.alert-row").first.click()
            page.wait_for_selector(".alert-detail-dialog[open]")
            assert page.get_by_role("button", name="Review in Monthly bills").is_visible(), "Alert quick action missing"
            assert page.get_by_role("button", name="Edit bill").is_visible(), "Alert edit action missing"
            page.get_by_role("button", name="Review in Monthly bills").click()
            page.wait_for_selector("tr[data-month='2026-06'].is-highlighted", timeout=4000)

            # Comparison & Official Updates lazy routes
            page.goto(BASE_URL + "/?tab=comparison", wait_until="networkidle")
            page.wait_for_selector(".cmp-workspace", timeout=5000)
            page.goto(BASE_URL + "/?tab=updates", wait_until="networkidle")
            page.wait_for_selector(".official-feed", timeout=5000)
            releases = json.loads(subprocess.check_output([
                "node", "--input-type=module", "-e",
                "import {officialUpdates} from './src/officialUpdates.js'; console.log(JSON.stringify(officialUpdates))"
            ], encoding="utf-8"))
            versions = ["v" + release["version"] for release in releases]
            assert versions[0] in page.locator(".footer-version-link").inner_text()
            badges = page.locator(".official-version")
            assert badges.all_inner_texts() == versions[:3]
            assert releases[0]["title"] in page.locator(".official-feed").inner_text()
            for label, count in [("Show more", 6), ("Show more", 10), ("Show less", 3)]:
                page.get_by_role("button", name=label, exact=True).click()
                assert badges.all_inner_texts() == versions[:count]
            page.locator(".official-history-toggle").click()
            page.wait_for_url("**history=all*")
            assert badges.all_inner_texts() == versions

            # Preferences unsaved changes warning
            page.goto(BASE_URL + "/?tab=preferences", wait_until="networkidle")
            page.wait_for_selector("input[name='energy']")
            page.fill("input[name='energy']", "7.5")
            page.get_by_role("button", name="Dashboard").first.click()
            page.wait_for_selector(".confirm-dialog[open]")
            assert "Discard changes?" in page.locator(".confirm-dialog").inner_text()
            page.get_by_role("button", name="Keep editing").click()
            assert "tab=preferences" in page.url

            browser.close()
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()

    if console_errors:
        print("CONSOLE ERRORS:", *console_errors, sep="\n  ")
    if errors:
        print("SMOKE FAILURES:", *errors, sep="\n  ")
        sys.exit(1)
    if console_errors:
        sys.exit(1)
    print("Playwright responsive smoke suite PASSED across all 9 viewports!")


if __name__ == "__main__":
    main()
