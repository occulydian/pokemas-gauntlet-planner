"""Exercise generated Pages routes without a live feed or personal data."""
from pathlib import Path
from shutil import which
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def exercise(browser, route, width, directory):
    context = browser.new_context(
        viewport={"width": width, "height": 790}, has_touch=width < 600,
        service_workers="block",
    )
    page = context.new_page()
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    url = "http://localhost:8989/" + route
    page.route("**/*", lambda r: r.fulfill(
        path=ROOT / (route or "index.html"), content_type="text/html"
    ) if r.request.url == url else r.abort())
    page.goto(url)
    page.evaluate("""() => {
      state.rotation = ['Tornadus','Cresselia','Entei']
      state.showRunDetails = true
      state.defaultTargets = [2,1,3]
      state.teams = state.rotation.map((boss,i) => {
        const t = newTeam(boss)
        t.status = i ? 2 : 1
        t.keys[t.targets.indexOf(1)] = catalog.pairs[i].key
        t.note = 'Round trip & <notes> ' + i
        t.members = {}
        return t
      })
      setup()
      save()
    }""")
    page.reload()
    assert page.evaluate("state.teams.length") == 3
    for tab in [0, 1, 2, 4, 5, 8, 3]:
        page.evaluate("id => switchTab(id)", tab)
        assert page.evaluate("tab") == tab
    page.click("#mainMenu summary")
    page.click("#openFiles")
    assert page.evaluate("filesDialog.scrollWidth <= filesDialog.clientWidth")
    with page.expect_download() as backup:
        page.click("#backup")
    csv = Path(directory) / "backup.csv"
    backup.value.save_as(csv)
    assert page.evaluate("""text => readBackupCSV(text.trim(), ok => {
      if (!ok) throw Error('Invalid backup')
    }).teams.length""", csv.read_text(encoding="utf8")) == 3
    page.click("#closeFiles")
    menus = page.locator(".teamActions summary")
    menus.first.click()
    with page.expect_download() as workbook:
        page.click("#shareStreak")
    xlsx = Path(directory) / "streak.xlsx"
    workbook.value.save_as(xlsx)
    menus.last.click()
    with page.expect_file_chooser() as chooser:
        page.click("#importStreak")
    chooser.value.set_files(xlsx)
    page.click("#acceptAction")
    page.wait_for_function("state.teamSort === 'added' && !document.querySelector('#confirmation').open")
    page.reload()
    assert page.evaluate("state.teams.map(t => [t.status,t.note])") == [
        [1 if i == 0 else 2, f"Round trip & <notes> {i}"] for i in range(3)
    ]
    assert not errors, errors
    context.close()
    print(f"Passed {url} at {width}px")


with sync_playwright() as playwright, TemporaryDirectory() as directory:
    browser = playwright.chromium.launch(executable_path=which("chromium"))
    try:
        exercise(browser, "", 375, directory)
        exercise(browser, "planner.html", 1280, directory)
    finally:
        browser.close()
