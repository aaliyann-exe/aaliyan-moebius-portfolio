"""Capture above-the-fold hero screenshots into public/projects/<slug>.webp.

Usage: python scripts/capture_project_covers.py [slug ...]
"""
import io
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parent.parent / "public" / "projects"
SITES = {
    "coding-survival-roadmap": "https://coding-survival-roadmap.vercel.app",
    "zeen-crochet": "https://zeen-crochet.vercel.app",
    "this-site": "https://aaliyan-portfolio-2.vercel.app/",
    "ruggedyann": "https://ruggedyann.com/",
    "alluring-rugs": "https://alluringrugs.com/",
    "world-life-education-centre": "https://www.worldlifeedu.ca/",
}
CONSENT = r"^\s*(accept( all)?( cookies)?|allow( all)?|i agree|agree|got it|ok|okay|no thanks|close|dismiss|×|✕)\s*$"

# resolves once fonts are ready and in-viewport images have settled
SETTLE = """async () => {
  await document.fonts.ready
  const visible = [...document.images].filter((i) => i.getBoundingClientRect().top < innerHeight)
  await Promise.race([
    Promise.all(visible.map((i) => i.decode().catch(() => {}))),
    new Promise((r) => setTimeout(r, 8000)),
  ])
}"""


def dismiss(page):
    import re

    pattern = re.compile(CONSENT, re.I)
    for role in ("button", "link"):
        for el in page.get_by_role(role, name=pattern).all()[:4]:
            try:
                if el.is_visible():
                    el.click(timeout=1500)
                    page.wait_for_timeout(600)
                    return
            except Exception:
                pass
    page.keyboard.press("Escape")


def capture(browser, slug, url):
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    try:
        response = page.goto(url, wait_until="load", timeout=60000)
        if response and response.status >= 400:
            raise RuntimeError(f"HTTP {response.status}")
        try:
            page.wait_for_load_state("networkidle", timeout=10000)
        except Exception:
            pass
        page.wait_for_timeout(2500)
        dismiss(page)
        page.evaluate(SETTLE)
        page.wait_for_timeout(2000)
        shot = page.screenshot()
    finally:
        page.close()
    path = OUT / f"{slug}.webp"
    Image.open(io.BytesIO(shot)).convert("RGB").resize((960, 600), Image.LANCZOS).save(path, "WEBP", quality=88, method=6)
    print(f"{slug}.webp {path.stat().st_size} B")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    slugs = sys.argv[1:] or list(SITES)
    failed = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for slug in slugs:
            try:
                capture(browser, slug, SITES[slug])
            except Exception as error:
                failed.append(slug)
                print(f"FAIL {slug}: {error}")
        browser.close()
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
