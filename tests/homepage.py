"""Run with python3 tests/homepage.py after installing Playwright and Chromium."""

from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def serve(route):
    url = urlsplit(route.request.url)
    path = (ROOT / (url.path.lstrip("/") or "index.html")).resolve()
    if path.is_dir():
        path = path / "index.html"
    if url.hostname == "portfolio.test" and path.is_relative_to(ROOT) and path.is_file():
        route.fulfill(path=path)
    else:
        route.abort()


def check_static_sky(page):
    host = page.locator("#particles-js")
    expect(host.locator("canvas")).to_have_count(0)
    expect(host).to_have_css("background-image", 'url("https://portfolio.test/assets/starfield.webp")')
    page.evaluate("""async () => {
        const image = new Image();
        image.src = '/assets/starfield.webp';
        await image.decode();
    }""")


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
    # A returning visitor may have cached the previous layout for four hours.
    page.route("https://portfolio.test/styles.css", lambda route: route.abort())
    page.route("https://portfolio.test/app.js", lambda route: route.abort())
    page.add_init_script("""
        window.reveals = [];
        document.addEventListener('animationstart', event => {
            if (event.animationName === 'reveal-card') window.reveals.push(event.target);
        });
    """)
    page.goto("https://portfolio.test/")
    expect(page.locator("html")).to_have_css("scrollbar-width", "none")
    assert not page.locator(".hero button, a[href='/dataviz/']").count()
    assert page.locator("#particles-js").bounding_box()["height"] == 844
    if reduced:
        expect(page).to_have_title("Lasu Shin | Data Scientist")
        check_static_sky(page)
    else:
        page.locator("#particles-js canvas").wait_for(state="visible")
        expect(page.locator("#particles-js")).to_have_css("background-image", "none")
        expect(page).to_have_title("lasu")
    assert page.evaluate("""() => [...document.querySelectorAll('.project-card')]
        .every(card => card.offsetWidth <= 300)""")

    # Cards must start hidden before the observer triggers their first fade.
    expect(page.locator(".project-card").first).to_have_css("opacity", "1" if reduced else "0")
    nav = page.locator(".portfolio-nav")
    expect(nav).to_have_css("opacity", "0")
    expect(nav).to_have_css("pointer-events", "none")
    page.keyboard.press("Tab")
    expect(nav.locator("a").first).to_be_focused()
    expect(nav).to_have_css("opacity", "1")
    assert page.locator("#particles-js").evaluate("el => el.getBoundingClientRect().bottom <= 0")
    assert nav.bounding_box()["y"] == 0
    page.evaluate("window.scrollBy(0, -1)")
    expect(nav).to_have_css("opacity", "0")
    page.keyboard.press("Tab")
    expect(nav.locator("a").nth(1)).to_be_focused()
    expect(nav).to_have_css("opacity", "1")
    for repo in ("caregraph", "IsItAI"):
        assert page.locator(f'a.github-link[href="https://github.com/La5u/{repo}"]').count() == 1
    assert page.locator(".extension-list a").count() == 3
    cards = page.locator(".tiles article")
    assert cards.count() == 8
    columns = cards.evaluate_all("els => new Set(els.map(e => e.offsetLeft)).size")
    assert columns == (4 if width > 1088 else 2 if width > 608 else 1)
    assert page.locator(".tiles .project-target").count() == 8
    assert not page.locator(".tiles .project-links").count()
    source = page.locator(".hidden-source-link")
    assert source.evaluate("el => getComputedStyle(el).color") == "rgb(0, 0, 0)"
    page.locator(".extension-list a").last.focus()
    page.keyboard.press("Tab")
    assert source.evaluate("el => el === document.activeElement")
    expect(source).to_have_css("color", "rgb(255, 255, 255)")
    source.blur()
    page.evaluate("window.scrollTo(0, 0)")
    assert page.locator(".small-item").count() == 0
    boundary = page.locator("#particles-js").evaluate("el => Math.ceil(el.offsetHeight)")
    for delta, state in [(-1, "hidden"), (0, "visible"), (50, "visible"), (-1, "hidden"), (0, "visible")]:
        page.evaluate("y => window.scrollTo(0, y)", boundary + delta)
        page.evaluate("() => new Promise(resolve => requestAnimationFrame(resolve))")
        expect(nav).to_have_css("opacity", "1" if state == "visible" else "0")
        if state == "visible":
            assert nav.bounding_box()["y"] == 0

    for card in page.locator(".tiles article").all():
        card.evaluate("el => el.scrollIntoView({block: 'center'})")
        assert card.evaluate("""card => {
            const rect = card.getBoundingClientRect();
            const link = document.elementFromPoint(rect.x + 30, rect.y + 30).closest("a");
            return link === card.querySelector("a");
        }"""), width

    if reduced:
        assert page.evaluate("window.reveals.length") == 0
    elif width == 1280:
        page.wait_for_function("new Set(window.reveals).size === 8")
        card = cards.first
        banner = card.locator(".project-banner")
        expect(card).to_have_css("opacity", "1")
        expect(banner).to_have_css("filter", "brightness(0.85)")
        card.hover()
        expect(card).to_have_css("translate", "0px -5px")
        expect(banner).to_have_css("filter", "none")
        page.mouse.move(0, 0)
        expect(banner).to_have_css("filter", "brightness(0.85)")
        assert page.evaluate("window.reveals.length") == 8

    for link in page.locator(".tiles a").all():
        link.evaluate("el => el.scrollIntoView({block: 'center'})")
        assert link.evaluate("""link => {
            const r = link.getBoundingClientRect();
            return document.elementFromPoint(r.x + r.width/2, r.y + r.height/2)
                ?.closest("a") === link;
        }"""), (width, link.get_attribute("href"))

    assert page.evaluate("""() => [document.documentElement, ...document.querySelectorAll(
        ".intro, article, .project-grid"
    )].every(e => e.scrollWidth <= e.clientWidth + 1)"""), width
    if width == 1280:
        page.evaluate("window.scrollTo(0, 0)")
        first_letter = page.locator("#name span").first
        # The old animation discarded all the letter spans after two passes.
        for _ in range(3):
            previous = first_letter.get_attribute("data-font")
            page.wait_for_function(
                """previous => {
                    const font = document.querySelector('#name span')?.dataset.font;
                    return font && font !== previous;
                }""", arg=previous
            )

    for route, count in [("projects", 19), ("extensions", 5), ("math", 3)]:
        page.locator(f'.portfolio-nav a[href="/{route}/"]').click()
        page.wait_for_url(f"https://portfolio.test/{route}/")
        assert page.locator("article").count() == count
        if route == "projects":
            assert page.locator(".tiles").count() == 1
            assert page.locator(".tiles article").count() == 10
            assert page.locator("#experiments").count() == 1
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (route, width)
        page.evaluate("""() => Promise.all(Array.from(document.images, img => {
            img.loading = 'eager';
            return img.decode();
        }))""")
        assert page.locator(".portfolio-nav").is_visible()
    assert not errors, (width, errors)
    page.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for width in (320, 375, 390, 768, 901, 1280, 1440):
            check(browser, width)
            print(f"{width}px passed")
        for scripts in (False, True):
            page = browser.new_page(java_script_enabled=scripts)
            page.route("**/*", serve)
            if scripts:
                page.add_init_script("Object.defineProperty(navigator.connection, 'saveData', {value: true})")
            page.goto("https://portfolio.test/")
            check_static_sky(page)
            page.close()
        browser.close()
