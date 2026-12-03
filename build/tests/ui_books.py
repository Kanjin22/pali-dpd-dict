"""UI test for the set-books screen (v1.4.0, label checked against the current version).  Needs the app served over http, e.g.
     python3 -m http.server 8765 --directory <worktree> &
     python3 build/tests/ui_books.py            (BASE=http://localhost:8765/ by default)
Service workers are blocked so the test always sees the files on disk."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

BASE = os.environ.get('BASE', 'http://localhost:8765/')
READY = "window.paliDebug && window.paliDebug.dpd() && window.paliDebug.decon()"
ok = True


def check(name, cond, extra=''):
    global ok
    print(('PASS ' if cond else 'FAIL ') + name, extra if not cond else '')
    ok = ok and bool(cond)


async def new_page(browser, w=420, h=900, init=None, ctx=None):
    ctx = ctx or await browser.new_context(viewport={'width': w, 'height': h}, service_workers='block')
    await ctx.add_init_script("try { localStorage.setItem('pali-book-wide', 'true') } catch (e) {}")   # the word list unfolded
    await ctx.add_init_script("try { if (localStorage.getItem('pali-book-faith') === null) localStorage.setItem('pali-book-faith', 'false') } catch (e) {}")   # start in the paragraph view
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and pg.errs.append('console: ' + m.text))
    if init: await ctx.add_init_script(init)
    await pg.goto(BASE + 'index.html')
    await pg.wait_for_function(READY, timeout=120000); await pg.wait_for_timeout(400)
    return ctx, pg


async def open_book(pg, book_id, n=None):
    await pg.click('#openBook'); await pg.wait_for_selector('button[data-book]', timeout=20000)
    await pg.click(f'button[data-book="{book_id}"]'); await pg.wait_for_selector('#bkTitle', timeout=30000)
    if n is not None: await goto_page(pg, n)


async def goto_page(pg, n):
    await pg.fill('#bkPage', str(n)); await pg.press('#bkPage', 'Enter'); await pg.wait_for_timeout(350)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()

        # ---- chooser, page 5 of Samantapasadika 1 ----
        ctx, pg = await new_page(b)
        t = lambda sel: pg.inner_text(sel)
        check('header has the book button', await pg.locator('#openBook').count() == 1)
        check('version label says 1.10.0', '1.10.0' in await t('#ver'), await t('#ver'))
        await pg.click('#openBook'); await pg.wait_for_selector('button[data-book]', timeout=20000)
        check('chooser shows the four volumes', await pg.locator('button[data-book]').count() == 4)
        ch = await t('#out')
        check('chooser names and page counts', 'สมนฺตปาสาทิกา ภาค ๑' in ch and 'วิสุทฺธิมคฺค ภาค ๒' in ch and '๖๓๐' in ch, ch[:200])
        check('no resume button the first time', await pg.locator('#bkResume').count() == 0)
        await pg.click('button[data-book="sp1"]'); await pg.wait_for_selector('#bkTitle', timeout=30000)
        await goto_page(pg, 5)
        check('title shows book and page', await t('#bkTitle') == 'สมนฺต. ๑ · หน้า ๕ / ๖๓๐', await t('#bkTitle'))
        book = await pg.evaluate("fetch('data/book-sp1.json').then(r => r.json())")
        want = await pg.evaluate("""b => PaliBook.forms(PaliBook.resolveJoins(b.pages[4].t.split('\\n')).join('\\n')).length""", book)
        check('every word on the page is tappable', await pg.locator('#bkText .tk').count() == want, f"{await pg.locator('#bkText .tk').count()} vs {want}")
        txt = await pg.text_content('#bkText')
        check('page text is the Pali of the book', 'ธมฺมจกฺกปฺปวตฺตนํ' in txt and '€' not in txt and '\u0090' not in txt and '\u0080' not in txt)
        check('heading line is its own block', 'พาหิรนิทานวณฺณนา' in ''.join((await pg.locator('#bkText .bk-v').all_text_contents())).replace(' ', '').replace('\n', ''))
        check('footnote is shown apart from the text', 'วิ. จุลฺ. ๗/๓๗๙' in await t('#bkNotes') and 'วิ. จุลฺ. ๗/๓๗๙' not in txt)
        await pg.locator('#bkText .tk').first.click(); await pg.wait_for_timeout(300)
        check('tapping a word opens the meaning sheet', await pg.locator('#wsheet:not([hidden])').count() == 1)
        # faithful lines
        await pg.click('#bkFaith'); await pg.wait_for_timeout(300)
        check('faithful toggle shows printed lines', await pg.locator('#bkText .bk-l').count() > 5 and await pg.locator('#bkText .bk-p').count() == 0)
        check('faithful view keeps every word', await pg.locator('#bkText .tk').count() == want)
        # navigation and page box
        await pg.click('#bkNext'); await pg.wait_for_timeout(300)
        check('next page', 'หน้า ๖ /' in await t('#bkTitle'), await t('#bkTitle'))
        top = await pg.evaluate("document.querySelector('.bk-nav').getBoundingClientRect().top")
        check('turning the page brings the page controls to the top of the screen', -2 <= top <= 40, str(top))
        await pg.click('#bkPrev'); await pg.wait_for_timeout(300)
        check('previous page', 'หน้า ๕ /' in await t('#bkTitle'))
        await goto_page(pg, 99999); check('page past the end goes to the last page', await t('#bkTitle') == 'สมนฺต. ๑ · หน้า ๖๓๐ / ๖๓๐', await t('#bkTitle'))
        check('next is disabled on the last page', await pg.locator('#bkNext').is_disabled())
        await goto_page(pg, 1); check('prev is disabled on the first page', await pg.locator('#bkPrev').is_disabled() and 'หน้า ๑ /' in await t('#bkTitle'), await t('#bkTitle'))
        await pg.evaluate("document.querySelector('#toast').textContent = ''")
        await goto_page(pg, 'abc'); check('junk page input keeps the page and tells the person', 'หน้า ๑ /' in await t('#bkTitle') and await t('#toast') != '', await t('#bkTitle'))
        await goto_page(pg, '๑๒'); check('Thai digits are accepted', 'หน้า ๑๒ /' in await t('#bkTitle'), await t('#bkTitle'))
        # word list, filters, known marks
        await goto_page(pg, 5)
        rows = pg.locator('#bkWords > li'); n_all = await rows.count()
        check('word list has rows', n_all > 20, str(n_all))
        gaps = await pg.evaluate("[...document.querySelectorAll('#bkWords > li')].slice(0, 12).map((li, i, a) => i ? Math.round(li.getBoundingClientRect().top - a[i - 1].getBoundingClientRect().bottom) : 99).slice(1)")
        check('word list: space between one word and the next', gaps and min(gaps) >= 8, str(gaps))
        cs = await pg.evaluate("(() => { const c = getComputedStyle(document.querySelector('#bkWords > li')); return [parseFloat(c.borderLeftWidth), parseFloat(c.borderTopWidth), parseFloat(c.paddingTop)]; })()")
        check('word list: each word has its own frame (accent bar, border, padding)', cs[0] >= 3 and cs[1] >= 1 and cs[2] >= 8, str(cs))
        check('all-chip carries the count', await pg.get_attribute('[data-bkf="all"]', 'data-count') == str(n_all) or str(n_all) in await t('[data-bkf="all"]'))
        await pg.click('[data-bkf="new"]'); n_new = await pg.locator('#bkWords > li').count()
        check('new-in-book filter narrows the list', 0 < n_new < n_all, f'{n_new}/{n_all}')
        await pg.click('[data-bkf="all"]')
        first = pg.locator('#bkWords .bk-known').first; lem = await first.get_attribute('data-lem')
        check('known button starts unpressed', await first.get_attribute('aria-pressed') == 'false' and bool(lem))
        await pg.click('[data-bkf="unknown"]'); n_unk = await pg.locator('#bkWords > li').count()
        await pg.locator('#bkWords .bk-known').first.click(); await pg.wait_for_timeout(200)
        n_unk2 = await pg.locator('#bkWords > li').count()
        check('marking a word known removes it from "not yet known"', n_unk2 == n_unk - 1, f'{n_unk} -> {n_unk2}')
        await pg.click('[data-bkf="all"]')
        check('the mark shows in the full list', await pg.locator(f'#bkWords .bk-known[aria-pressed="true"]').count() >= 1)
        saved = await pg.evaluate("JSON.parse(localStorage.getItem('pali-book-known'))")
        check('marks are saved as a list', isinstance(saved, list) and lem.split('|')[0] in saved, str(saved)[:80])
        await goto_page(pg, '๑๒')
        await pg.reload(); await pg.wait_for_function(READY, timeout=120000)
        await pg.click('#openBook'); await pg.wait_for_selector('#bkResume', timeout=20000)
        check('resume button names the page', 'ต่อจากหน้า ๑๒' in await t('#bkResume'), await t('#bkResume'))
        await pg.click('#bkResume'); await pg.wait_for_selector('#bkTitle'); await pg.wait_for_timeout(300)
        check('resume opens that page', 'หน้า ๑๒ /' in await t('#bkTitle'), await t('#bkTitle'))
        check('faithful choice is remembered', await pg.is_checked('#bkFaith'))
        await goto_page(pg, 5)
        check('known mark survives a reload', await pg.locator(f'#bkWords .bk-known[data-lem="{lem}"][aria-pressed="true"]').count() == 1)
        check('no page errors in the main flow', not pg.errs, str(pg.errs))
        await ctx.close()

        # ---- words that did not resolve stay visible and labelled (Review Focus 3: page 238 of sp1 has อิโตจีโตจ) ----
        ctx, pg = await new_page(b)
        await open_book(pg, 'sp1', 238)
        check('unresolved word is marked in the text', await pg.locator('#bkText .tk.no').count() >= 1)
        wl = await pg.inner_text('#bkWords')
        check('unresolved word is listed as not found', 'ไม่พบ' in wl)
        check('split words carry the unsure label', await pg.locator('#bkText .tk.cp').count() > 0 and 'ไม่แน่ใจ' in wl)
        check('split words list their parts as buttons', await pg.locator('#bkWords > li .dcp').count() > 0)
        await pg.locator('#bkText .tk.no').first.click(); await pg.wait_for_timeout(300)
        check('unresolved word still opens the sheet', await pg.locator('#wsheet:not([hidden])').count() == 1)
        await pg.click('[data-bkf="unknown"]')
        check('unresolved word stays in "not yet known"', 'ไม่พบ' in await pg.inner_text('#bkWords'))
        check('no page errors with unresolved words', not pg.errs, str(pg.errs))
        await ctx.close()

        # ---- a book file that will not load (Review Focus 4) ----
        ctx, pg = await new_page(b)
        await pg.route('**/data/book-sp2.json', lambda r: r.abort())
        await pg.click('#openBook'); await pg.wait_for_selector('button[data-book]', timeout=20000)
        await pg.click('button[data-book="sp2"]'); await pg.wait_for_selector('#bkRetry', timeout=30000)
        check('failed load says so and offers retry', 'โหลดหนังสือไม่สำเร็จ' in await pg.inner_text('#out'))
        await pg.click('#openRead'); await pg.wait_for_selector('#rdIn')
        await pg.click('#rdSample'); await pg.wait_for_timeout(500)
        check('the reader still works after a failed book', await pg.locator('#rdOut .tk').count() > 5)
        await pg.click('#openBook'); await pg.wait_for_selector('button[data-book]')
        await pg.click('button[data-book="sp2"]'); await pg.wait_for_selector('#bkRetry', timeout=30000)
        await pg.unroute('**/data/book-sp2.json')
        await pg.click('#bkRetry'); await pg.wait_for_selector('#bkTitle', timeout=30000)
        check('retry loads the book once the network is back', 'สมนฺต. ๒' in await pg.inner_text('#bkTitle'), await pg.inner_text('#bkTitle'))
        await ctx.close()

        # the list of books itself fails to load
        ctx = await b.new_context(viewport={'width': 420, 'height': 900}, service_workers='block')
        await ctx.route('**/data/book-index.json', lambda r: r.abort())
        ctx, pg = await new_page(b, ctx=ctx)
        await pg.click('#openBook'); await pg.wait_for_selector('#bkRetry', timeout=30000)
        check('failed book list says so and offers retry', 'โหลดรายชื่อหนังสือไม่สำเร็จ' in await pg.inner_text('#out') and await pg.locator('#bkBack').count() == 0)
        await ctx.unroute('**/data/book-index.json'); await pg.click('#bkRetry'); await pg.wait_for_selector('button[data-book]', timeout=30000)
        check('retry brings the chooser back', await pg.locator('button[data-book]').count() == 4)
        await ctx.close()

        # a word's sheet leads to the dictionary entry, which leads back to the book
        ctx, pg = await new_page(b)
        await open_book(pg, 'sp1', 5)
        await pg.locator('#bkText .tk.ok').first.click(); await pg.wait_for_selector('#wsheet:not([hidden])')
        await pg.locator('#wsBody .wl').first.click(); await pg.wait_for_selector('article.entry', timeout=20000)
        check('sheet link leaves the book for the dictionary entry', await pg.locator('#bkTitle').count() == 0 and await pg.input_value('#q') != '')
        await pg.wait_for_selector('.bklink', timeout=20000); await pg.locator('.bklink button.bkp').first.click(); await pg.wait_for_selector('#bkTitle')
        check('and the back-link returns to a book page', await pg.locator('#bkText .tk').count() > 10)
        await ctx.close()

        # ---- damaged or blocked storage (Review Focus 5) ----
        ctx, pg = await new_page(b, init="try { localStorage.setItem('pali-book-known', '{bad'); localStorage.setItem('pali-book-pos', '[1'); } catch (e) {}")
        await open_book(pg, 'sp1', 5)
        check('corrupt saved marks do not break the book', await pg.locator('#bkWords > li').count() > 20)
        await pg.locator('#bkWords .bk-known').first.click(); await pg.wait_for_timeout(200)
        check('marking still works over corrupt storage', await pg.locator('#bkWords .bk-known[aria-pressed="true"]').count() == 1)
        check('no page errors over corrupt storage', not pg.errs, str(pg.errs))
        await ctx.close()
        ctx, pg = await new_page(b, init="Storage.prototype.setItem = function () { throw new Error('blocked'); };")
        await open_book(pg, 'sp1', 5)
        await pg.locator('#bkWords .bk-known').first.click(); await pg.wait_for_timeout(200)
        await goto_page(pg, 6); await goto_page(pg, 5)
        check('marks last for the visit even when saving is blocked', await pg.locator('#bkWords .bk-known[aria-pressed="true"]').count() == 1)
        check('no page errors when saving is blocked', not pg.errs, str(pg.errs))
        await ctx.close()

        # ---- back-links from dictionary entries ----
        ctx, pg = await new_page(b)
        await pg.fill('#q', 'dhamma'); await pg.wait_for_selector('.bklink', timeout=30000)
        bl = await pg.inner_text('.bklink')
        check('entry says where the word is found', 'พบในหนังสือ' in bl and 'สมนฺต. ๑' in bl and await pg.locator('.bklink button.bkp').count() > 0, bl[:120])
        texts = await pg.locator('.bklink').all_inner_texts()
        check('each word shows its pages once, not on every homonym', len(set(texts)) == len(texts), str(len(texts)))
        first = pg.locator('.bklink button.bkp').first; bid = await first.get_attribute('data-bk'); pn = await first.get_attribute('data-pg')
        await first.click(); await pg.wait_for_selector('#bkTitle', timeout=30000)
        want = {'sp1': 'สมนฺต. ๑', 'sp2': 'สมนฺต. ๒', 'vism1': 'วิสุทฺธิ. ๑', 'vism2': 'วิสุทฺธิ. ๒'}[bid]
        title = await pg.inner_text('#bkTitle')
        check('page link opens that page of that book', title.startswith(want + ' · หน้า ' + ''.join('๐๑๒๓๔๕๖๗๘๙'[int(c)] for c in pn) + ' /'), title)
        check('that page has a form of the word', 'ธมฺม' in await pg.text_content('#bkText'))
        check('search box is cleared on the book screen', await pg.input_value('#q') == '')
        await pg.fill('#q', 'manopadosika'); await pg.wait_for_timeout(900)
        idx = await pg.evaluate("fetch('data/book-index.json').then(r => r.json()).then(x => Object.prototype.hasOwnProperty.call(x.lem, 'manopadosika'))")
        check('(test word is really absent from the index)', idx is False)
        check('a word not in any book has an entry but no link', await pg.locator('article.entry').count() > 0 and await pg.locator('.bklink').count() == 0)
        check('no page errors with back-links', not pg.errs, str(pg.errs))
        await ctx.close()
        ctx = await b.new_context(viewport={'width': 420, 'height': 900}, service_workers='block')
        await ctx.route('**/data/book-index.json', lambda r: r.abort())
        ctx, pg = await new_page(b, ctx=ctx)
        await pg.fill('#q', 'dhamma'); await pg.wait_for_timeout(1500)
        check('without the index the entry still shows, silently', await pg.locator('article.entry').count() > 0 and await pg.locator('.bklink').count() == 0 and not pg.errs, str(pg.errs))
        await ctx.close()

        # ---- small phone, and the older screens ----
        ctx, pg = await new_page(b, 360, 740)
        over = "document.documentElement.scrollWidth <= window.innerWidth + 1"
        check('header fits 360px', await pg.evaluate(over))
        await open_book(pg, 'vism1', 5)
        check('book page fits 360px', await pg.evaluate(over), str(await pg.evaluate('document.documentElement.scrollWidth')))
        await pg.click('#bkFaith'); await pg.wait_for_timeout(300)
        check('printed-lines view fits 360px', await pg.evaluate(over), str(await pg.evaluate('document.documentElement.scrollWidth')))
        await pg.click('#openRead'); await pg.wait_for_selector('#rdIn'); await pg.click('#rdSample'); await pg.wait_for_timeout(400)
        await pg.locator('#rdOut .tk').first.click(); await pg.wait_for_timeout(300)
        check('reader still opens the sheet', await pg.locator('#wsheet:not([hidden])').count() == 1)
        await pg.fill('#q', 'dhamma'); await pg.wait_for_timeout(900)
        check('search still works after the book screen', 'รายการ' in await pg.inner_text('#out') and await pg.locator('#bkTitle').count() == 0)
        check('no page errors on the small phone', not pg.errs, str(pg.errs))
        await ctx.close()
        await b.close()
    print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)

asyncio.run(main())
