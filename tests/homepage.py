"""Run with python3 tests/homepage.py after installing Playwright and Chromium."""

from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def serve(route):
    url = urlsplit(route.request.url)
    path = (ROOT / (url.path.lstrip("/") or "index.html")).resolve()
    if url.hostname == "portfolio.test" and path.is_relative_to(ROOT) and path.is_file():
        route.fulfill(path=path)
    else:
        route.abort()


def check(browser, width):
    reduced = width == 375
    page = browser.new_page(
        viewport={"width": width, "height": 844},
        reduced_motion="reduce" if reduced else "no-preference",
    )
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("requestfailed", lambda request: errors.append(request.url))
    page.route("**/*", serve)
    page.set_default_timeout(4000)
    page.goto("https://portfolio.test/")
    if reduced:
        assert page.locator("#motion").is_hidden()
        assert not page.locator("canvas").count()
    else:
        page.locator("#motion").click()
        assert page.locator("#name").inner_text() == "Lasu Shin"
        page.locator("#motion").click()

    page.locator(".explore").click()
    assert page.url.endswith("#data-science")
    for card in page.locator(".featured article").all():
        card.scroll_into_view_if_needed()
        assert card.evaluate("""card => {
            const rect = card.getBoundingClientRect();
            const link = document.elementFromPoint(rect.x + 30, rect.y + 30).closest("a");
            return link === card.querySelector("a");
        }"""), width

    for link in page.locator(".project-links a").all():
        link.scroll_into_view_if_needed()
        assert link.evaluate("""link => {
            const r = link.getBoundingClientRect();
            return document.elementFromPoint(r.x + r.width/2, r.y + r.height/2)
                ?.closest("a") === link;
        }"""), (width, link.get_attribute("href"))

    assert page.evaluate("""() => [document.documentElement, ...document.querySelectorAll(
        ".intro, article, .project-grid"
    )].every(e => e.scrollWidth <= e.clientWidth + 1)"""), width
    assert not errors, (width, errors)
    page.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for width in (320, 375, 390, 768, 901, 1280, 1440):
            check(browser, width)
            print(f"{width}px passed")
        browser.close()
