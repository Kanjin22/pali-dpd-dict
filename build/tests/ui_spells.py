"""UI test for corrections of printed typos (v1.6.0). Needs the app served over http, e.g.
     python3 -m http.server 8765 --directory <worktree> &
     python3 build/tests/ui_spells.py           (BASE=http://localhost:8765/ by default)"""
import asyncio, json, os, re, sys
from playwright.async_api import async_playwright

BASE = os.environ.get('BASE', 'http://localhost:8765/')
READY = "window.paliDebug && window.paliDebug.dpd() && window.paliDebug.decon()"
TYPO, RIGHT = 'mahākaruṇikassa', 'mahākāruṇikassa'
PAIR = json.dumps({TYPO: RIGHT}, ensure_ascii=False)
CLIP = "window.__clip = ''; Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__clip = t; return Promise.resolve(); } }, configurable: true });"
ok = True


def check(name, cond, extra=''):
    global ok
    print(('PASS ' if cond else 'FAIL ') + name, extra if not cond else '')
    ok = ok and bool(cond)


def serve(body):
    return lambda route, request: route.fulfill(status=200, content_type='application/json', body=body)


async def new_page(browser, w=420, h=900, init=None, spells=PAIR):
    ctx = await browser.new_context(viewport={'width': w, 'height': h}, service_workers='block')
    await ctx.route('**/data/splits-extra.json', serve('{}'))                       # the tests do not depend on what is checked in
    if spells is not None: await ctx.route('**/data/spells-extra.json', serve(spells))
    await ctx.add_init_script("try { localStorage.setItem('pali-book-wide', 'true') } catch (e) {}")   # the word list unfolded
    await ctx.add_init_script("try { if (localStorage.getItem('pali-book-faith') === null) localStorage.setItem('pali-book-faith', 'false') } catch (e) {}")   # start in the paragraph view
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and pg.errs.append('console: ' + m.text))
    if init: await ctx.add_init_script(init)
    await pg.goto(BASE + 'index.html')
    await pg.wait_for_function(READY, timeout=120000); await pg.wait_for_timeout(400)
    return ctx, pg


async def open_book(pg, n, faithful=None):
    await pg.click('#openBook'); await pg.wait_for_selector('button[data-book]', timeout=20000)
    await pg.click('button[data-book="sp1"]'); await pg.wait_for_selector('#bkTitle', timeout=30000)
    await pg.fill('#bkPage', str(n)); await pg.press('#bkPage', 'Enter'); await pg.wait_for_timeout(350)
    if faithful is not None and (await pg.is_checked('#bkFaith')) != faithful: await pg.click('#bkFaith'); await pg.wait_for_timeout(350)


def tok(pg, thai, exact=False):
    return pg.locator('#bkText .tk').filter(has_text=re.compile('^' + thai + '$') if exact else thai).first


async def open_sheet(pg, loc):
    await loc.click(); await pg.wait_for_selector('#wsheet:not([hidden]) #scBox', timeout=5000)


async def type_fix(pg, text, save=True):
    if await pg.get_attribute('#scBox', 'open') is None: await pg.click('#scBox > summary')
    await pg.fill('#scIn', text); await pg.wait_for_timeout(150)
    if save: await pg.click('#scSave'); await pg.wait_for_timeout(450)


def row(pg, lem): return pg.locator('#bkWords > li').filter(has=pg.locator(f'.wl[data-s="{lem}"]')).first


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()

        # ---- the teacher's file, sp1 page 1: นโม มหากรุณิกสฺส ตสฺส ฯ ----
        ctx, pg = await new_page(b)
        await open_book(pg, 1)
        text = await pg.inner_text('#bkText')
        check('book p1: the printed word is unchanged', 'มหากรุณิกสฺส' in text and 'มหาการุณิกสฺส' not in text)
        check('teacher correction: the word is found', 'ok' in (await tok(pg, 'มหากรุณิกสฺส').get_attribute('class')).split())
        check('page word list: the row carries the teacher badge', 'ครูแก้แล้ว' in await row(pg, 'mahākāruṇika').inner_text())
        await open_sheet(pg, tok(pg, 'มหากรุณิกสฺส'))
        sheet = await pg.inner_text('#wsBody')
        check('sheet: says what was printed, who corrected it and to what', 'เล่มพิมพ์' in sheet and 'ครูแก้แล้ว' in sheet and 'มหาการุณิกสฺส' in sheet, sheet[:200])
        check('sheet: the meaning is of mahākāruṇika', 'mahākāruṇika' in await pg.inner_text('#wsBody .hw') and len((await pg.inner_text('#wsBody .mean')).strip()) > 5)
        check('sheet: no "not found"', 'ไม่พบ' not in sheet)
        check('sheet: the correction box is open', await pg.get_attribute('#scBox', 'open') is not None)
        check('sheet: the split editor works on the intended word', await pg.input_value('#spIn') == 'มหาการุณิกสฺส', await pg.input_value('#spIn'))
        check('sheet: a teacher correction cannot be cleared', await pg.locator('#scReset').count() == 0)
        check('no page errors in the book flow', not pg.errs, str(pg.errs))
        await ctx.close()

        # ---- the reader screen, and its copy of the word summary ----
        ctx, pg = await new_page(b, init=CLIP)
        await pg.click('#openRead'); await pg.wait_for_selector('#rdIn'); await pg.fill('#rdIn', 'นโม มหากรุณิกสฺส ตสฺส'); await pg.click('#rdGo'); await pg.wait_for_timeout(800)
        await pg.locator('#rdOut .tk').filter(has_text='มหากรุณิกสฺส').first.click(); await pg.wait_for_selector('#wsheet:not([hidden])')
        check('reader: the same correction', 'ครูแก้แล้ว' in await pg.inner_text('#wsBody') and 'mahākāruṇika' in await pg.inner_text('#wsBody .hw'))
        await pg.click('#wsClose'); await pg.click('details.part > summary'); await pg.click('#rdCopy'); await pg.wait_for_timeout(200)
        clip = await pg.evaluate('window.__clip')
        check('reader: the copied summary explains the intended word', 'mahākāruṇika' in clip and 'ไม่พบ' not in clip, clip)
        await ctx.close()

        # ---- the reader's own correction ----
        ctx, pg = await new_page(b, spells='{}')
        await open_book(pg, 1)
        check('before: the typo is not found', 'ok' not in (await tok(pg, 'มหากรุณิกสฺส').get_attribute('class')).split())
        await open_sheet(pg, tok(pg, 'มหากรุณิกสฺส'))
        check('no label and a closed box before any correction', 'เล่มพิมพ์' not in await pg.inner_text('#wsBody') and await pg.get_attribute('#scBox', 'open') is None)
        await type_fix(pg, 'มหาการุณิกสฺส', save=False)
        check('preview shows the meaning of the typed word', await pg.locator('#scPrev li').count() == 1 and 'mahākāruṇika' in await pg.inner_text('#scPrev'))
        await pg.click('#scSave'); await pg.wait_for_timeout(450)
        check('own correction: the sheet says so', 'แก้เอง' in await pg.inner_text('#wsBody') and 'เล่มพิมพ์' in await pg.inner_text('#wsBody'))
        check('own correction: the word is found and the page text is unchanged', 'ok' in (await tok(pg, 'มหากรุณิกสฺส').get_attribute('class')).split() and 'มหาการุณิกสฺส' not in await pg.inner_text('#bkText'))
        check('own correction: the word list says so', 'แก้เอง' in await row(pg, 'mahākāruṇika').inner_text())
        check('own correction: saved as JSON on the device', json.loads(await pg.evaluate("localStorage.getItem('pali-spells')")) == {TYPO: RIGHT})
        check('book page is kept', 'หน้า ๑ /' in await pg.inner_text('#bkTitle'))
        await pg.reload(); await pg.wait_for_function(READY, timeout=120000); await open_book(pg, 1)
        check('own correction survives a reload', 'ok' in (await tok(pg, 'มหากรุณิกสฺส').get_attribute('class')).split())
        await open_sheet(pg, tok(pg, 'มหากรุณิกสฺส')); await pg.click('#scReset'); await pg.wait_for_timeout(450)
        check('reset: back to the old result', 'ok' not in (await tok(pg, 'มหากรุณิกสฺส').get_attribute('class')).split() and json.loads(await pg.evaluate("localStorage.getItem('pali-spells')")) == {})
        check('no page errors with own corrections', not pg.errs, str(pg.errs))
        await ctx.close()

        # ---- mine wins over the teacher's; clearing mine shows the teacher's again ----
        ctx, pg = await new_page(b)
        await open_book(pg, 1); await open_sheet(pg, tok(pg, 'มหากรุณิกสฺส'))
        await type_fix(pg, 'มหาการุณิก')
        s = await pg.inner_text('#wsBody')
        check('mine wins over the teacher', 'แก้เอง' in s and 'ครูแก้แล้ว' not in s, s[:160])
        await pg.click('#scReset'); await pg.wait_for_timeout(450)
        check('after reset the teacher correction shows again', 'ครูแก้แล้ว' in await pg.inner_text('#wsBody'))
        await ctx.close()

        # ---- what is refused ----
        ctx, pg = await new_page(b, spells='{}', init=CLIP)
        await open_book(pg, 1); await open_sheet(pg, tok(pg, 'มหากรุณิกสฺส'))
        for bad, msg, label in [('xyzq', 'พิมพ์คำบาลี', 'letters Pali does not have'), ('a b', 'พิมพ์คำบาลี', 'two words'), ('', 'พิมพ์คำบาลี', 'nothing'),
                                (TYPO, 'เหมือนคำที่พิมพ์', 'the printed word itself'), ('ghghgh', 'ไม่พบ', 'a word DPD cannot explain')]:
            await pg.evaluate("document.querySelector('#toast').textContent = ''")
            await type_fix(pg, bad)
            check(f'refused: {label}', msg in await pg.inner_text('#toast') and await pg.evaluate("localStorage.getItem('pali-spells')") in (None, '{}'), await pg.inner_text('#toast'))
        check('nothing stored and the word is still not found', 'ok' not in (await tok(pg, 'มหากรุณิกสฺส').get_attribute('class')).split())
        check('copy button only appears with own corrections', await pg.locator('#scCopy').count() == 0)
        await type_fix(pg, 'มหาการุณิกสฺส')
        check('copy button appears after a correction', await pg.locator('#scCopy').count() == 1)
        await pg.click('#scCopy'); await pg.wait_for_timeout(200)
        check('copy puts JSON for the teacher file on the clipboard', json.loads(await pg.evaluate('window.__clip')) == {TYPO: RIGHT}, await pg.evaluate('window.__clip'))
        await ctx.close()

        # ---- a hyphen-split word in the line view: any piece corrects the whole word ----
        ctx, pg = await new_page(b, spells='{}')
        await open_book(pg, 21, faithful=True)
        await open_sheet(pg, tok(pg, 'เภทนฺเตสุ'))
        await type_fix(pg, 'dhammo')
        check('hyphen word: corrected from one piece', 'แก้เอง' in await pg.inner_text('#wsBody') and 'dhamma' in await pg.inner_text('#wsBody .hw'))
        await tok(pg, 'เทสนาสาสนกถา').click(); await pg.wait_for_selector('#wsheet:not([hidden]) #scBox')
        check('hyphen word: the other piece shows the same correction', 'แก้เอง' in await pg.inner_text('#wsBody') and 'dhamma' in await pg.inner_text('#wsBody .hw'))
        await ctx.close()

        # ---- a printed word that is itself a dictionary word ----
        ctx, pg = await new_page(b, spells=json.dumps({'dhammo': 'kamma'}))
        await open_book(pg, 3)
        await open_sheet(pg, tok(pg, 'ธมฺโม', exact=True))
        check('book: a real word is corrected too', 'ครูแก้แล้ว' in await pg.inner_text('#wsBody') and 'kamma' in await pg.inner_text('#wsBody .hw'), (await pg.inner_text('#wsBody'))[:160])
        await pg.click('#wsClose'); await pg.fill('#q', 'dhammo'); await pg.wait_for_timeout(700)
        out = await pg.inner_text('#out')
        check('search box: a word that has a hit is not redirected', 'dhamma' in out and 'เป็นคำพิมพ์ผิด' not in out, out[:200])
        await ctx.close()

        # ---- the search box with a typo that has no hit ----
        ctx, pg = await new_page(b)
        await pg.fill('#q', TYPO); await pg.wait_for_timeout(900)
        out = await pg.inner_text('#out')
        check('search box: a typo without a hit is corrected with a note', 'เป็นคำพิมพ์ผิดในหนังสือ' in out and 'ครูแก้แล้ว' in out and 'mahākāruṇika' in out, out[:240])
        await ctx.close()
        ctx, pg = await new_page(b, spells='{}')
        await pg.fill('#q', TYPO); await pg.wait_for_timeout(900)
        check('search box: no correction note without a correction', 'เป็นคำพิมพ์ผิด' not in await pg.inner_text('#out'))
        await ctx.close()

        # ---- the pieces of a compound (sp1 p5: ปญฺจสติกสงฺคีติกฺขนฺธเก = pañcasatika + saṅgīti + khandhake) ----
        ctx, pg = await new_page(b, spells='{}')
        await open_book(pg, 5)
        piece = lambda page, scope, form: page.locator(scope + ' ul.gl > li').filter(has_text=form + ' ←').first   # the line of one piece, not the card around it
        how = await piece(pg, '#bkWords > li', 'pañcasatika').locator('.how').inner_text()
        c, v = how.find('รูปในสมาส'), how.find('อาลปนะ')
        check('compound member: รูปในสมาส comes before อาลปนะ, both are listed', 0 <= c < v, how)
        last = piece(pg, '#bkWords > li', 'khandhake'); lhow = await last.locator('.how').inner_text() if await last.locator('.how').count() else ''
        check('the last piece does not lead with รูปในสมาส', not lhow.lstrip('· ').startswith('รูปในสมาส'), lhow)
        await tok(pg, 'ปญฺจสติกสงฺคีติกฺขนฺธเก').click(); await pg.wait_for_selector('#wsheet:not([hidden])')
        check('the sheet lists the same cells in the same order', await piece(pg, '#wsBody', 'pañcasatika').locator('.how').inner_text() == how)
        check('no page errors in the compound flow', not pg.errs, str(pg.errs))
        await ctx.close()

        # ---- odd teacher files and damaged storage never get in the way ----
        for body, label in [(None, 'aborted'), ('[]', 'a list'), ('null', 'null'), ('{"x":5,"mahākaruṇikassa":7,"__proto__":"a"}', 'odd values'), ('not json', 'not json'), ('', 'empty')]:
            ctx, pg = await new_page(b, spells=None)
            if body is None: await ctx.route('**/data/spells-extra.json', lambda route, request: route.abort())
            else: await ctx.route('**/data/spells-extra.json', serve(body))
            await pg.reload(); await pg.wait_for_function(READY, timeout=120000); await pg.wait_for_timeout(400)
            await open_book(pg, 1)
            check(f'teacher file {label}: the word is simply not found', 'ok' not in (await tok(pg, 'มหากรุณิกสฺส').get_attribute('class')).split())
            check(f'teacher file {label}: no page errors', not pg.errs, str(pg.errs))
            await ctx.close()
        for init, label in [("try { localStorage.setItem('pali-spells', '{bad'); } catch (e) {}", 'corrupt text'),
                            ("try { localStorage.setItem('pali-spells', '[1]'); } catch (e) {}", 'a list'),
                            ("try { localStorage.setItem('pali-spells', '{\"__proto__\":\"a\",\"x\":5}'); } catch (e) {}", 'odd keys'),
                            ("Storage.prototype.setItem = function () { throw new Error('blocked'); };", 'blocked saving')]:
            ctx, pg = await new_page(b, init=init, spells='{}')
            await open_book(pg, 1); await open_sheet(pg, tok(pg, 'มหากรุณิกสฺส'))
            await type_fix(pg, 'มหาการุณิกสฺส')
            check(f'{label}: correcting still works', 'แก้เอง' in await pg.inner_text('#wsBody'))
            check(f'{label}: no page errors', not pg.errs, str(pg.errs))
            await ctx.close()

        # ---- small phone ----
        ctx, pg = await new_page(b, 360, 740)
        await open_book(pg, 1); await open_sheet(pg, tok(pg, 'มหากรุณิกสฺส')); await type_fix(pg, 'ก' * 60, save=False)
        check('sheet and correction box fit 360px', await pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1 && document.querySelector('#wsheet').scrollWidth <= document.querySelector('#wsheet').clientWidth + 1"))
        await ctx.close()
        await b.close()
    print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)

asyncio.run(main())
