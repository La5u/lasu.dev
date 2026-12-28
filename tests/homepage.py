"""Run with python3 tests/homepage.py after installing Playwright and Chromium."""

import json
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
    expect(host).to_have_css("background-image", 'url("https://portfolio.test/assets/starfield.svg")')
    expect(host).to_have_css("background-size", "100% 100%")
    page.evaluate("""async () => {
        const image = new Image();
        image.src = '/assets/starfield.svg';
        await image.decode();
    }""")


def check_not_found(browser):
    # Cloudflare Pages serves the root 404 document at the missing URL.
    page = browser.new_page(viewport={"width": 320, "height": 640}, java_script_enabled=False)
    page.route("**/*", serve)
    missing = "https://portfolio.test/posts/word-lookup/uncensored/"
    page.route(missing, lambda route: route.fulfill(status=404, path=ROOT / "404.html"))
    assert page.goto(missing).status == 404
    expect(page.locator("h1")).to_have_text("Page not found")
    assert hrefs(page.locator("nav a")) == [
        "https://portfolio.test" + path for path in ("/", "/projects/", "/extensions/", "/blog/")
    ]
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.get_by_role("link", name="Home").click()
    page.wait_for_url("https://portfolio.test/")
    page.close()


def check_scene_loading(browser, roll, script, canvas):
    page = browser.new_page(reduced_motion="no-preference")
    page.route("**/*", serve)
    # Force just the scene choice, leaving randomness inside the animation alone.
    page.add_init_script(f"""
        const random = Math.random;
        Math.random = () => {{ Math.random = random; return {roll}; }};
    """)
    requests = []
    page.on("request", lambda request: requests.append(urlsplit(request.url).path))
    # Keep the container empty long enough to inspect the loading state.
    pending = []
    page.route(script, lambda route: pending.append(route))
    with page.expect_request(script):
        page.goto("https://portfolio.test/", wait_until="commit")
    host = page.locator("#particles-js")
    expect(host).to_be_visible()
    expect(host.locator("canvas")).to_have_count(0)
    background = host.evaluate("el => getComputedStyle(el).backgroundImage")
    serve(pending.pop())
    assert background == "none", background
    expect(host.locator(canvas)).to_be_visible()
    assert "/assets/starfield.svg" not in requests, requests
    page.close()


def check_sky_canvas(browser, scene):
    # Start each scene directly without the homepage's random selection.
    page = browser.new_page(
        viewport={"width": 901, "height": 513}, device_scale_factor=1.5, reduced_motion="reduce"
    )
    page.route("**/*", serve)
    page.goto("https://portfolio.test/")
    page.evaluate("scene => startSky(document.querySelector('#particles-js'), scene)", scene)
    canvas = page.locator(f"#particles-js canvas.{scene}")
    expect(canvas).to_have_attribute("width", "1352")
    expect(canvas).to_have_attribute("height", "770")
    if scene == "starfield":
        expect(canvas).to_have_css("background-image", 'url("https://portfolio.test/assets/starfield.svg")')
    else:
        assert "radial-gradient" in canvas.evaluate("el => getComputedStyle(el).backgroundImage")
    page.close()


def check_images(page):
    page.evaluate("""() => Promise.all(Array.from(document.images, img => {
        img.loading = 'eager';
        return img.decode();
    }))""")


def hrefs(links):
    return links.evaluate_all("els => els.map(el => el.href)")


def check_contacts(page):
    assert hrefs(page.locator(".social-links a")) == [
        "mailto:lasushin@proton.me", "https://github.com/La5u"
    ]
    expect(page.locator('footer a[href="/legal/"]')).to_be_visible()


def check_legal(browser):
    page = browser.new_page(viewport={"width": 320, "height": 700}, java_script_enabled=False)
    page.route("**/*", serve)
    page.goto("https://portfolio.test/legal/")
    for language, target in [("en", "epstein"), ("fr", "epstein-fr")]:
        notice = page.locator(f"#{language}")
        expect(notice).to_be_visible()
        expect(page.locator("article:visible")).to_have_count(1)
        expect(notice.locator('a[href^="mailto:"]').first).to_be_visible()
        expect(notice.locator("details[open]")).to_have_count(0)
        notice.locator("summary").first.press("Space")
        notice.locator(f'a[href="#{target}"]').click()
        expect(page.locator(f"#{target}")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        notice.locator("nav a[hreflang]").click()
    expect(page.locator("#en")).to_be_visible()
    page.close()


def check_guides(page, guides, width):
    for name, (url, *actions) in guides.items():
        page.goto(url)
        check_images(page)
        expect(page.locator("h1")).to_have_text(name)
        expect(page.locator('.page-nav a[href="/extensions/"]')).to_be_visible()
        expect(page.locator('footer a[href="/legal/"]')).to_be_visible()
        assert hrefs(page.locator(".actions a")) == actions, name
        data = json.loads(page.locator('script[type="application/ld+json"]').text_content())
        assert data["name"] == name
        expect(page.locator(".version")).to_contain_text("v" + data["softwareVersion"])
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (name, width)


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
    check_contacts(page)
    profile_links = json.loads(page.locator('script[type="application/ld+json"]').text_content())["sameAs"]
    assert profile_links == ["https://github.com/La5u", "https://www.curseforge.com/members/la5u/projects"]
    for repo in ("caregraph", "grief"):
        assert page.locator(f'a.github-link[href="https://github.com/La5u/{repo}"]').count() == 1
    mosaic = 'a.project-target[href="https://github.com/La5u/hyprmosaic"]'
    ai = 'a.project-target[href="https://isitai.lasu.dev"]'
    expect(page.locator(mosaic)).to_have_text("hyprmosaic")
    expect(page.locator(ai)).to_have_count(0)
    extensions = page.locator('section[aria-labelledby="extensions"] .icon-list a')
    mods = page.locator('section[aria-labelledby="mods"] .icon-list a')
    assert extensions.count() == 3
    expect(mods).to_have_text(["Match & Patch", "ZeroTelemetry"])
    mod_urls = hrefs(mods)
    assert mod_urls[0] == "https://www.curseforge.com/minecraft/mc-mods/match-patch"
    assert mod_urls[1] == "https://github.com/La5u/ZeroTelemetry/releases/latest"
    check_images(page)
    for row in (extensions, mods):
        positions = row.evaluate_all("els => els.map(e => [e.offsetLeft, e.offsetTop])")
        columns, rows = (len(set(axis)) for axis in zip(*positions))
        assert (columns, rows) == ((len(positions), 1) if width > 768 else (1, len(positions)))
    cards = page.locator(".tiles article")
    assert cards.count() == 8
    columns = cards.evaluate_all("els => new Set(els.map(e => e.offsetLeft)).size")
    assert columns == (4 if width > 1088 else 2 if width > 608 else 1)
    assert page.locator(".tiles .project-target").count() == 8
    assert not page.locator(".tiles .project-links").count()
    source = page.locator(".hidden-source-link")
    assert source.evaluate("el => getComputedStyle(el).color") == "rgb(0, 0, 0)"
    extensions.last.focus()
    profile = page.locator('section[aria-labelledby="mods"] .section-title a')
    expect(profile).to_have_attribute("href", "https://www.curseforge.com/members/la5u/projects")
    for link in (profile, *mods.all(), source):
        page.keyboard.press("Tab")
        expect(link).to_be_focused()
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

    for link in page.locator(".tiles a, .icon-list a").all():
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

    guides = {}
    for route, count in [("projects", 22), ("extensions", 5), ("math", 3)]:
        page.locator(f'.portfolio-nav a[href="/{route}/"]').click()
        page.wait_for_url(f"https://portfolio.test/{route}/")
        assert page.locator("article").count() == count
        check_contacts(page)
        if route == "projects":
            assert page.locator(".tiles").count() == 1
            assert page.locator(".tiles article").count() == 10
            expect(page.locator(mosaic)).to_have_count(1)
            expect(page.locator(ai)).to_have_count(1)
            assert page.locator("#experiments").count() == 1
            assert hrefs(page.locator('[aria-labelledby="mods"] .project-links a:first-child')) == mod_urls
        elif route == "extensions":
            for card in page.locator("article").all():
                links = card.locator(".project-links a")
                guides[card.locator("h2").inner_text()] = hrefs(links)
                for link in links.all():
                    link.click(trial=True)
            assert len(guides) == count
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (route, width)
        check_images(page)
        assert page.locator(".portfolio-nav").is_visible()
    check_guides(page, guides, width)
    assert not errors, (width, errors)
    page.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        check_not_found(browser)
        check_legal(browser)
        check_scene_loading(browser, 0.05, "**/app.js*", "canvas.snow")
        check_scene_loading(browser, 0.4, "**/app.js*", 'canvas[class="bounce-canvas"]')
        check_scene_loading(browser, 0.8, "**/particles.min.js", "canvas.particles-js-canvas-el")
        for width in (320, 375, 390, 768, 901, 1280, 1440):
            check(browser, width)
            print(f"{width}px passed")
        for scene in ("starfield", "snow"):
            check_sky_canvas(browser, scene)
        for scripts in (False, True):
            page = browser.new_page(java_script_enabled=scripts)
            page.route("**/*", serve)
            if scripts:
                page.add_init_script("Object.defineProperty(navigator.connection, 'saveData', {value: true})")
            page.goto("https://portfolio.test/")
            check_static_sky(page)
            page.close()
        browser.close()
