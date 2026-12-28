"""Run python3 tests/blog.py with Hugo, Playwright and its Chromium installed."""

import json
import os
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from datetime import datetime
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

BLOG = Path(__file__).resolve().parents[1]
ORIGIN = "https://lasu.dev"
HOME = ORIGIN + "/blog/"
SITEMAP = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
XHTML = "{http://www.w3.org/1999/xhtml}"


def build(root):
    subprocess.run(
        [
            "hugo", "--destination", root / "blog", "--cacheDir", root / "cache",
            "--noBuildLock", "--printPathWarnings", "--printI18nWarnings", "--panicOnWarning",
        ],
        env={**os.environ, "HUGO_RESOURCEDIR": str(root / "resources")},
        cwd=BLOG, check=True,
    )


def local_file(root, address):
    url = urlsplit(address)
    base = root if url.path.startswith("/blog/") else BLOG.parent
    path = (base / url.path.lstrip("/")).resolve()
    assert url.hostname == "lasu.dev" and path.is_relative_to(base), address
    if path.is_dir():
        path /= "index.html"
    assert path.is_file(), address
    return path


def check_layout(page):
    for width in (320, 390, 701, 740, 1440):
        page.set_viewport_size({"width": width, "height": 640})
        assert page.evaluate("""() => {
            const links = document.querySelector('.site-nav__links').getBoundingClientRect();
            const langs = document.querySelector('.site-nav__languages').getBoundingClientRect();
            return document.documentElement.scrollWidth <= innerWidth &&
                (links.right <= langs.left || links.bottom <= langs.top);
        }"""), (page.url, width)


def check_filters(page):
    page.set_viewport_size({"width": 320, "height": 568})
    links = page.locator(".postlink")
    assert links.first.bounding_box()["y"] < 400
    for button in page.locator(".cat-btn").all()[1:]:
        key = button.get_attribute("data-filter")
        button.press("Enter")
        expected = page.locator("#posts-list > li").evaluate_all(
            "(items, key) => items.filter(li => li.dataset.filters.split('|').includes(key)).length", key
        )
        assert expected and page.locator(".postlink:visible").count() == expected, key
        button.press("Enter")
        page.go_back()
        assert page.locator('[data-filter="all"]').get_attribute("aria-pressed") == "true"
        assert page.locator(".postlink:visible").count() == links.count()


def check_metadata(page, root, entries, url, lang, home):
    assert page.locator("html").get_attribute("lang") == lang
    assert page.locator("h1").count() == 1
    assert page.locator('link[rel="canonical"]').get_attribute("href") == url
    rss = page.locator('link[type="application/rss+xml"]')
    assert rss.get_attribute("href") == home + "index.xml"
    data = json.loads(page.locator('script[type="application/ld+json"]').text_content())
    assert data["url"] == url and data["inLanguage"] == lang
    assert data["image"] == page.locator('[property="og:image"]').get_attribute("content")
    local_file(root, data["image"])
    alternates = {a.get("hreflang"): a.get("href") for a in entries[url].findall(XHTML + "link")}
    links = page.locator('link[hreflang]:not([hreflang="x-default"])')
    assert links.count() == len(alternates)
    for code, target in alternates.items():
        assert page.locator(f'link[hreflang="{code}"]').get_attribute("href") == target
        assert url in [a.get("href") for a in entries[target].findall(XHTML + "link")]
    if url != home:
        assert data["dateModified"] == entries[url].findtext(SITEMAP + "lastmod")
        assert datetime.fromisoformat(data["dateModified"]) >= datetime.fromisoformat(data["datePublished"])
        assert not page.locator(".prose img:not([width][height][alt])").count()
        headings = page.locator("article :is(h1,h2,h3,h4,h5,h6)")
        levels = headings.evaluate_all("hs => hs.map(h => Number(h.tagName[1]))")
        assert all(b <= a + 1 for a, b in zip(levels, levels[1:])), url


def check_site(browser, root):
    sitemap = ET.parse(root / "blog/sitemap.xml").getroot()
    assert sitemap.tag == SITEMAP + "urlset"
    entries = {item.findtext(SITEMAP + "loc"): item for item in sitemap}
    assert len(entries) == len(sitemap)
    errors = []
    page = browser.new_page(viewport={"width": 320, "height": 640})
    page.route("**/*", lambda route: route.fulfill(path=local_file(root, route.request.url)))
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("requestfailed", lambda request: errors.append(request.url))
    expected = set()
    for lang, home in (("en", HOME), ("ru", HOME + "ru/")):
        feed = ET.parse(local_file(root, home + "index.xml"))
        assert feed.findtext("channel/language") == lang
        items = [item.findtext("link") for item in feed.findall("channel/item")]
        assert items and len(items) == len(set(items))
        latest = max(datetime.fromisoformat(entries[u].findtext(SITEMAP + "lastmod")) for u in items)
        assert parsedate_to_datetime(feed.findtext("channel/lastBuildDate")) == latest
        assert datetime.fromisoformat(entries[home].findtext(SITEMAP + "lastmod")) == latest
        expected.update([home, *items])
        for url in [home, *items]:
            assert page.goto(url).ok
            check_metadata(page, root, entries, url, lang, home)
            if url == home:
                assert page.locator(".postlink").evaluate_all("links => links.map(a => a.href)") == items
                check_filters(page)
            check_layout(page)
        print(f"{lang} — {len(items)} posts and archive passed at five widths")
    assert set(entries) == expected
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        output = Path(tmp)
        build(output)
        with sync_playwright() as pw:
            chromium = pw.chromium.launch()
            check_site(chromium, output)
            chromium.close()
