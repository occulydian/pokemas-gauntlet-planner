"""Offline manual sync checks. Never contact Google or community sheets."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright, expect


def exercise(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 790}, service_workers="block")
    page.set_default_timeout(3500)
    url = "http://localhost:8989/"
    html = (Path(__file__).resolve().parents[1] / "index.html").read_text()
    html = html.replace("const driveClientId=''", "const driveClientId='test'")
    calls = []
    cloud = {}
    def handle(route):
        request = route.request
        if request.url == url:
            return route.fulfill(body=html, content_type="text/html")
        if request.url == "https://accounts.google.com/gsi/client":
            return route.fulfill(content_type="application/javascript", body="""
              window.google={accounts:{oauth2:{
                initTokenClient(opts){
                  if(!opts.client_id.endsWith('.apps.googleusercontent.com')&&opts.client_id!=='test')throw Error()
                  if(opts.scope!=='https://www.googleapis.com/auth/drive.appdata')throw Error()
                  return {requestAccessToken:()=>opts.callback({access_token:'mock',expires_in:3600})}
                },hasGrantedAllScopes:()=>true,revoke:(token,cb)=>cb({success:true})
              }}}
            """)
        if not request.url.startswith("https://www.googleapis.com/"):
            return route.abort()
        assert request.headers['authorization'] == 'Bearer mock'
        calls.append(request.method)
        if request.method == "POST":
            cloud.update(data=request.post_data.split("\r\n")[7], version=1)
        elif request.method == "PATCH":
            cloud.update(data=request.post_data, version=cloud["version"]+1)
        elif "alt=media" in request.url:
            return route.fulfill(body=cloud["data"])
        else:
            return route.fulfill(json={"files": [{"id":"file", "version":str(cloud["version"]),
                "modifiedTime":"2026-01-01T00:00:00Z"}] if cloud else []})
        return route.fulfill(json={})

    page.route("**/*", handle)
    page.goto(url)
    page.evaluate("settings()")
    status = page.locator("#driveStatus")
    assert page.locator('#driveSync p:has(a[href="privacy.html"]) + #driveActions button').inner_text() == "Connect Google Drive"
    assert page.locator("article > p:last-child #forget").count() == 1
    def click(label):
        page.get_by_role("button", name=label, exact=True).click()
    page.evaluate("state.commanderKey=catalog.pairs[0].key")
    page.check("#darkMode")
    page.fill("#playerName", "First")
    click("Connect Google Drive")
    assert not calls
    click("Sync now")
    click("Save to Drive")
    expect(status).to_contain_text("Saved to Drive")
    assert 'First' in cloud["data"]
    page.fill("#playerName", "Second")
    click("Sync now")
    click("Keep this device")
    cloud["version"] += 1
    click("Replace Drive copy")
    expect(status).to_contain_text("Data changed")
    assert "PATCH" not in calls
    click("Sync now")
    click("Keep this device")
    click("Replace Drive copy")
    expect(status).to_contain_text("Saved to Drive")
    page.evaluate("state.commanderKey=null")
    page.uncheck("#darkMode")
    page.fill("#playerName", "Third")
    click("Sync now")
    click("Use Drive copy")
    click("Cancel")
    expect(status).to_contain_text("Cancelled")
    click("Sync now")
    click("Use Drive copy")
    with page.expect_navigation():
        click("Replace local copy")
    assert page.evaluate("state.playerName") == "Second"
    assert page.evaluate("JSON.parse(localStorage.getItem(recoveryKey('backup'))).data.playerName") == "Third"
    assert page.evaluate("state.commanderKey===catalog.pairs[0].key && document.documentElement.dataset.theme==='dark'")
    page.evaluate("settings()")
    cloud["data"] = "invalid"
    click("Connect Google Drive")
    click("Sync now")
    expect(status).to_contain_text("Sync stopped")
    assert page.evaluate("state.playerName") == "Second"
    click("Disconnect")
    expect(status).to_contain_text("Disconnected")
    page.close()
    print("Drive sync passed", width)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=which("chromium"))
    for width in (375, 1280):
        exercise(browser, width)
    browser.close()
