import re

from playwright.async_api import async_playwright

from .base import Parser

CARD_SELECTOR = '[data-cy="l-card"]'
CARD_SCRIPT = """
element => {
  const link = element.querySelector('a[href]');
  const title = element.querySelector('h4, h6, [data-cy="ad-card-title"]');
  const price = element.querySelector('[data-testid="ad-price"]');
  const location = element.querySelector('[data-testid="location-date"]');
  const image = element.querySelector('img');
  return {
    url: link ? link.href : null,
    title: title ? title.innerText : null,
    price: price ? price.innerText : null,
    location: location ? location.innerText : null,
    image: image ? (image.src || image.dataset.src || null) : null,
  };
}
"""


def parse_price(raw):
    if not raw:
        return None
    digits = re.sub(r"[^\d]", "", raw.split("до")[0])
    return int(digits) if digits else None


def parse_id(url):
    match = re.search(r"-([A-Za-z0-9]+)\.html", url or "")
    return match.group(1) if match else None


def page_url(url, page):
    if page == 1:
        return url
    separator = "&" if "?" in url else "?"
    return f"{url}{separator}page={page}"


class OlxParser(Parser):
    name = "olx"

    def __init__(self):
        self.user_agent = (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        )

    async def search(self, url, max_pages=2):
        listings = []
        async with async_playwright() as playwright:
            browser = await playwright.chromium.launch(headless=True)
            page = await browser.new_page(user_agent=self.user_agent, locale="ru-RU")
            try:
                for number in range(1, max_pages + 1):
                    await page.goto(page_url(url, number), wait_until="domcontentloaded", timeout=45000)
                    await page.wait_for_selector(CARD_SELECTOR, timeout=20000)
                    cards = await page.eval_on_selector_all(CARD_SELECTOR, CARD_SCRIPT)
                    if not cards:
                        break
                    for card in cards:
                        listing_id = parse_id(card.get("url"))
                        price = parse_price(card.get("price"))
                        if not listing_id or not price:
                            continue
                        listings.append(
                            {
                                "source": "olx",
                                "olxId": listing_id,
                                "title": (card.get("title") or "").strip(),
                                "price": price,
                                "url": card.get("url"),
                                "location": (card.get("location") or "").strip(),
                                "image": card.get("image"),
                            }
                        )
            finally:
                await browser.close()
        return listings
