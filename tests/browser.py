"""Exercise generated Pages routes without a live feed or personal data."""
from pathlib import Path
from zipfile import ZipFile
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
        t.members = {[catalog.pairs[i].key]: {level:String(i+1), ex:true, exr:false}}
        t.Grids = 'https://example.org/#grid-' + i
        t.Reference = 'https://example.org/video-' + i
        return t
      })
      setup()
      save()
    }""")
    page.reload()
    assert page.evaluate("state.teams.length") == 3
    assert page.evaluate("""() => {
      const t=newTeam(state.rotation[0]), taken=assignments()
      t.members={}
      t.keys=catalog.pairs.slice(0,2).map(x=>x.key).concat(null)
      const clear={units:t.keys.filter(Boolean).map(key=>({key}))}
      const box=document.createElement('div')
      box.innerHTML='<div class="savedCard">'+savedCard(t,null,taken)+'</div>'+communityPortraits(clear,taken)
      document.body.append(box)
      const slots=[...box.querySelectorAll('[data-usage]')]
      const colors=slots.map(el=>getComputedStyle(el,'::after').backgroundColor)
      const ok=slots.map(el=>el.dataset.usage).join()=='Planned,Used,Planned,Used' &&
        colors.every((color,i)=>color===(i%2?'rgb(237, 52, 52)':'rgb(255, 208, 0)')) &&
        slots.every(el=>{
          const tint=getComputedStyle(el,'::after')
          return getComputedStyle(el).overflow==='hidden' && tint.borderRadius==='0px' &&
            parseFloat(tint.width)>=el.clientWidth && parseFloat(tint.height)>=el.clientHeight
        }) &&
        box.querySelector('.applySaved').disabled && !box.textContent.includes('Already')
      const root=document.documentElement, previous=root.dataset.theme
      root.dataset.theme='dark'
      const dark=slots.every((el,i)=>{
        const tint=getComputedStyle(el,'::after')
        return tint.backgroundColor===(i%2?'rgb(255, 65, 99)':'rgb(255, 223, 56)') &&
          tint.backgroundColor===getComputedStyle(el).borderTopColor && parseFloat(tint.opacity)>.28
      })
      if(previous===undefined)delete root.dataset.theme
      else root.dataset.theme=previous
      box.remove()
      return ok && dark
    }""")
    page.evaluate("switchTab(0)")
    assert page.locator("#usage option").all_text_contents() == ["All pairs", "Available", "Planned", "Used"]
    for usage, count in [("planned", 1), ("used", 2), ("available", 48)]:
        page.select_option("#usage", usage)
        assert page.locator("#list .card").count() == count
        if usage == "available":
            assert not page.locator("#list .usedPair, #list .plannedPair").count()
    page.select_option("#usage", "")
    page.fill('#search','"N"')
    page.wait_for_function("""()=>document.querySelector('#list .card b') &&
      [...document.querySelectorAll('#list .card b')].every(el=>el.textContent.startsWith('N '))""")
    page.fill('#search','“n” zek')
    page.wait_for_function("""()=>document.querySelectorAll('#list .card').length===1 &&
      document.querySelector('#list .card b').textContent==='N & Zekrom'""")
    assert page.evaluate("""()=>{
      const matches=(query,text)=>searchTerms(query).every(match=>match(text))
      const team=name=>({keys:[catalog.pairs.find(x=>x.name===name).key]})
      return matches('n','nessa') && !matches('"n"','nessa') &&
        matches('"Mr. Mime"','trainer & mr. mime') && !matches('"Mr. Mime"','mrx mime') &&
        matches('"N"','trainer (n)') && !matches('"N"','néon') &&
        teamMatcher('"N"')(team('N & Zekrom')) && !teamMatcher('"N"')(team('Barry & Empoleon'))
    }""")
    page.fill('#search','')
    page.evaluate("switchTab(2)")
    assert page.locator('.legendaryArena').evaluate_all("""cards=>cards.length>0 && cards.every(card=>{
      const center=box=>box.left+box.width/2
      const box=selector=>card.querySelector(selector).getBoundingClientRect()
      const name=box('b'), sprite=box('img'), label=box('small'), types=box('.barTypes')
      return [name,label,types].every(rect=>Math.abs(center(rect)-center(card.getBoundingClientRect()))<1) &&
        sprite.right<name.left && name.bottom<=label.top && label.bottom<=types.top &&
        card.querySelectorAll('.barTypes .tag').length===3 && card.scrollWidth<=card.clientWidth+1
    })""")
    for tab in [0, 1, 2, 4, 5, 8, 3]:
        page.evaluate("id => switchTab(id)", tab)
        assert page.evaluate("tab") == tab
    assert page.locator(".markUsed:has(input)").filter(has_text="Completed").count()
    assert page.locator('.metrics').evaluate("""el=>
        getComputedStyle(el,'::before').content!=='none' && getComputedStyle(el,'::after').content==='none'""")
    page.click('.metrics')
    assert not page.is_visible('#runDetails')
    page.click('.metrics')
    assert page.is_visible('#runDetails')
    assert page.inner_text('#heading h2')=='Streak'
    assert page.locator('.streakSummary').evaluate("""el=>{
      const summary=el.getBoundingClientRect(), counts=el.firstElementChild.getBoundingClientRect()
      const assignments=el.querySelector('table').getBoundingClientRect()
      if(innerWidth<=900)return assignments.top>=counts.bottom
      return counts.right<assignments.left && Math.abs(counts.width-assignments.width)<1 &&
        Math.abs(counts.top+counts.height/2-assignments.top-assignments.height/2)<1 &&
        Math.abs(summary.left-counts.left)<1 && Math.abs(summary.right-assignments.right)<1
    }""")
    def check_arena_names(selector):
        if width<=900: return
        assert page.locator(selector).evaluate_all("""els=>els.length===3&&els.every(el=>{
          const box=el.getBoundingClientRect(), icon=el.querySelector('img').getBoundingClientRect()
          const name=el.querySelector('b,span').getBoundingClientRect()
          return Math.abs(name.left+name.width/2-box.left-box.width/2)<1 &&
            icon.right<name.left && Math.abs(icon.top+icon.height/2-name.top-name.height/2)<1
        })""")
    check_arena_names(".boss .selectSprite")
    def check_filter_spacing(selector,count):
        boxes=[label.bounding_box() for label in page.locator(selector+' .markUsed:visible').all()]
        assert len(boxes)==count
        boxes.sort(key=lambda b:(b['y'],b['x']))
        for a,b in zip(boxes,boxes[1:]):
            assert a['height']==b['height']==34
            if width<=700:
                assert a['x']==b['x'] and b['y']-a['y']-a['height']==2
            else:
                assert a['y']==b['y'] and b['x']-a['x']-a['width']==14
    check_filter_spacing('.streakChecks',3)
    def check_filter_row(selector):
        assert page.locator(selector).evaluate_all('''els=>{
          const centers=els.filter(e=>e.offsetWidth).map(e=>{
            const b=e.getBoundingClientRect()
            return b.top+b.height/2
          })
          return centers.length>=4 && Math.max(...centers)-Math.min(...centers)<2 &&
            document.documentElement.scrollWidth<=innerWidth
        }''')
    if width>900:
        check_filter_row('.streakFilters :is(input,select,button)')
        page.set_viewport_size({"width":901,"height":790})
        check_filter_row('.streakFilters :is(input[type=search],select,button)')
        assert page.evaluate('''()=>{
            const box=id=>document.querySelector(id).getBoundingClientRect()
            return box('#completedLast').top>=box('#search').bottom &&
                box('#completedLast').top===box('#expandTeams').top
        }''')
        page.set_viewport_size({"width":width,"height":790})
    assert page.is_visible("#streakArena") == (width>900)
    if width>900:
        assert page.input_value("#streakArena")==""
        assert page.locator("#streakArena option").all_text_contents()==["Current rotation","Tornadus","Cresselia","Entei"]
        page.evaluate("""()=>{
          for(const pair of catalog.pairs.slice(5,9)){
            const t=newTeam('Cresselia')
            t.keys[0]=pair.key
            t.status=1
            state.teams.push(t)
          }
          teams()
        }""")
        page.select_option("#streakArena","Cresselia")
        assert page.locator(".draftLane .newTeam:visible").count()==3
        assert page.locator(".laneTabs .boss:visible").count()==3
        assert page.locator(".battle").evaluate_all("""cards=>cards.length===5 &&
            cards.every(c=>state.teams[c.dataset.row].boss==='Cresselia')""")
        assert page.evaluate("""()=>{
          const columns=[...document.querySelectorAll('.teamRows')]
          const top=i=>columns[i].children[1].getBoundingClientRect().top-columns[i].getBoundingClientRect().top
          const toggle=()=>columns[0].querySelector('.teamToggle').click()
          const before=top(0), adjacent=top(1)
          toggle()
          const independent=top(0)!==before && top(1)===adjacent
          toggle()
          return independent && columns.map(c=>c.children.length).join()==='2,2,1'
        }""")
        page.select_option("#streakArena","Entei")
        assert page.locator(".battle").count()==1
        page.select_option("#streakArena","")
        assert page.locator(".lane:visible").count()==3
        assert page.evaluate("state.rotation.join(',')==='Tornadus,Cresselia,Entei'")
        page.evaluate("state.teams.length=3;active=0;teams()")
    toggle = page.locator(".battle .teamToggle").first
    if toggle.get_attribute("aria-expanded") == "true":
        toggle.click()
    def completed_layout():
        return toggle.evaluate("""button=>{
          const card=button.closest('.battle')
          const label=card.querySelector('.markUsed'), style=getComputedStyle(label)
          const right=card.getBoundingClientRect().right
          return [style.fontSize,style.fontWeight,style.lineHeight,style.gap,
            Math.round(right-label.getBoundingClientRect().right),
            Math.round(right-label.querySelector('input').getBoundingClientRect().left)]
        }""")
    assert not toggle.locator("svg").count()
    # Solo names occupy the same column as numbered names, including wrapped lines.
    assert toggle.evaluate("""button=>{
      const solo=button.querySelector('.pairLine')
      if(!solo||solo.querySelector('.targetRank'))return false
      const group=solo.parentElement
      group.insertAdjacentHTML('beforeend',compactPairs([{name:'First',rank:1},{name:'Second',rank:2}]))
      const left=solo.lastElementChild.getBoundingClientRect().left
      const ranks=group.querySelectorAll('.targetRank')
      const aligned=ranks.length===2&&[...ranks].every(rank=>
        Math.abs(rank.nextElementSibling.getBoundingClientRect().left-left)<1)
      group.replaceChildren(solo)
      return aligned
    }""")
    assert toggle.evaluate("""el=>Math.abs(el.getBoundingClientRect().left-
        el.closest('.collapsedTeam').getBoundingClientRect().left)<1""")
    def check_streak_padding():
        assert toggle.evaluate("""button=>{
          const card=button.closest('.battle'), style=getComputedStyle(card)
          const grip=card.querySelector('.dragTeam')
          return style.paddingLeft==='24px' && style.paddingLeft===style.paddingRight &&
            (!grip || grip.offsetWidth===parseFloat(style.paddingLeft))
        }""")
    check_streak_padding()
    collapsed = completed_layout()
    assert collapsed[0] == "12px"
    toggle.click()
    assert toggle.locator("svg").is_visible()
    assert completed_layout() == collapsed, (collapsed, completed_layout())
    assert toggle.evaluate("""button=>{
      const card=button.closest('.battle')
      const slots=card.querySelectorAll('.slots > *')
      const face=card.querySelector('.slots .face')
      if(!face||face.offsetHeight!==face.offsetWidth)return false
      if(innerWidth>=1200&&face.offsetWidth<94)return false
      if(innerWidth<=900&&face.offsetWidth>78)return false
      const controls=[...card.querySelectorAll('.links .quickLink, .links .markUsed')]
      function center(el){
        const rect=el.getBoundingClientRect()
        return rect.left+rect.width/2
      }
      return slots.length===3 && controls.length===3 && controls.every((el,i)=>Math.abs(center(el)-center(slots[i]))<1)
    }""")
    save_link = page.locator(".battle .run .saveTeam").first
    assert save_link.inner_text() == "Save team"
    assert save_link.evaluate("""el=>{
      const style=getComputedStyle(el)
      return style.backgroundColor==='rgba(0, 0, 0, 0)' && style.borderTopWidth==='0px'
    }""")
    page.select_option("#teamSort","custom")
    def check_grip():
        check_streak_padding()
        assert toggle.evaluate("""button=>{
          const card=button.closest('.battle'), handle=card.querySelector('.dragTeam')
          const box=card.getBoundingClientRect(), dots=handle.querySelector('svg').getBoundingClientRect()
          return getComputedStyle(handle).borderLeftWidth==='0px' && dots.left-box.left<10 &&
            Math.abs(dots.top+dots.height/2-box.top-box.height/2)<1
        }""")
    check_grip()
    expanded_custom=completed_layout()
    assert expanded_custom==collapsed
    toggle.click()
    check_grip()
    assert completed_layout()==expanded_custom
    toggle.click()
    page.select_option("#teamSort","added")
    assert page.is_visible(".streakHelp summary")
    assert not page.is_visible(".streakHelp p:first-of-type")
    assert page.evaluate("""() => [...document.querySelectorAll('.metrics span,.battle .markUsed')]
        .every(el=>el.scrollWidth<=el.clientWidth+1)""")
    page.click("#mainMenu summary")
    page.click("#openFiles")
    assert page.evaluate("filesDialog.scrollWidth <= filesDialog.clientWidth")
    for roster in ["eggRoster", "roster"]:
        page.select_option("#importKind", roster)
        dropdown = page.locator("#importKind").bounding_box()
        button = page.locator("#importBtn").bounding_box()
        for dimension in ("width", "height"):
            assert abs(dropdown[dimension] - button[dimension]) < 1
    with page.expect_download() as backup:
        page.click("#backup")
    csv = Path(directory) / "backup.csv"
    backup.value.save_as(csv)
    assert page.evaluate("""text => readBackupCSV(text.trim(), ok => {
      if (!ok) throw Error('Invalid backup')
    }).teams.length""", csv.read_text(encoding="utf8")) == 3
    if width < 600:
        for w, h in [(320, 568), (375, 520), (390, 664), (393, 852)]:
            page.set_viewport_size({"width": w, "height": h})
            assert page.evaluate("""() => {
                const d = document.querySelector('#filesDialog')
                d.scrollTop = 100
                return d.scrollTop === 0 && d.scrollWidth <= d.clientWidth &&
                    getComputedStyle(d).overscrollBehaviorY === 'none'
            }""")
        page.set_viewport_size({"width": 844, "height": 390})
        assert page.evaluate("""() => {
            const d = document.querySelector('#filesDialog')
            d.scrollTop = d.scrollHeight
            return d.scrollWidth <= d.clientWidth && document.querySelector('#importBtn')
                .getBoundingClientRect().bottom <= d.getBoundingClientRect().bottom
        }""")
        page.set_viewport_size({"width": width, "height": 790})
        page.evaluate("syncImportControls()")
    page.click("#closeFiles")
    menus = page.locator(".teamActions summary")
    menus.first.click()
    with page.expect_download() as workbook:
        page.click("#shareStreak")
    xlsx = Path(directory) / "streak.xlsx"
    workbook.value.save_as(xlsx)
    legacy = Path(directory) / "previous-streak.xlsx"
    with ZipFile(xlsx) as source, ZipFile(legacy, "w") as previous:
        for item in source.infolist():
            data = source.read(item)
            if item.filename.endswith(".xml"):
                data = data.replace(b" completed at export", b" cleared at export")
            previous.writestr(item, data)
    active_plan = page.evaluate("JSON.stringify(state.teams)")
    page.evaluate("switchTab(4)")
    page.click("#viewShared")
    assert page.eval_on_selector("#sharedImport", "el=>getComputedStyle(el).backgroundColor") == "rgb(23, 98, 73)"
    assert page.inner_text("#sharedImport") == "Open shared streak (.xlsx)"
    page.set_input_files("#sharedFile", legacy)
    page.wait_for_function("sharedRows.length===3")
    assert page.evaluate("JSON.stringify(state.teams)") == active_plan
    page.click("#myTeams")
    page.evaluate("switchTab(8)")
    assert page.inner_text("#historyImport") == "Import to history (.xlsx)"
    page.set_input_files("#historyFile", xlsx)
    page.wait_for_selector("#historyExport")
    assert page.evaluate("JSON.stringify(state.teams)") == active_plan
    # History uses independent, editable snapshots even when its teams are also in the plan.
    arena_tabs=page.locator(".historyTabs button")
    assert arena_tabs.count()==3
    check_arena_names(".historyTabs button")
    def history_arena(index):
        if width<1100:
            arena_tabs.nth(index).click()
            return page.locator("#historyTeams .savedCard")
        lanes=page.locator("#historyTeams .archiveLane")
        lanes.first.wait_for()
        assert lanes.count()==3
        assert lanes.nth(index).bounding_box()["x"]==arena_tabs.nth(index).bounding_box()["x"]
        return lanes.nth(index).locator(".savedCard")
    if width>=1100:
        assert page.locator(".archiveLane .savedCard").count()==3
        page.set_viewport_size({"width":850,"height":790})
        page.wait_for_selector(".archiveLane",state="detached")
        assert page.locator("#historyTeams .savedCard").count()==1
        page.set_viewport_size({"width":width,"height":790})
        page.wait_for_selector(".archiveLane")
    def check_history_status(status, color):
        assert history_card.count()==1 and status not in history_card.inner_text()
        assert status in history_card.locator(".teamToggle").get_attribute("aria-label")
        assert history_card.evaluate("""(card,color)=>{
          const probe=document.createElement('span')
          probe.style.backgroundColor='var('+color+')'
          card.append(probe)
          const matches=getComputedStyle(card).backgroundColor===getComputedStyle(probe).backgroundColor
          probe.remove()
          return matches
        }""",color)
    history_card=history_arena(0)
    check_history_status("Planned","--warning")
    history_card=history_arena(1)
    check_history_status("Completed","--used")
    history_card.locator(".teamToggle").click()
    check_history_status("Completed","--used")
    assert history_card.locator(".applySaved").is_disabled()
    history_card.locator(".teamNotes").click()
    assert "Round trip" in page.inner_text("article .note")
    page.click("#close")
    history_card.locator(".editSaved").click()
    page.fill("#savedNote","History edit")
    page.click("article form .primary")
    page.wait_for_selector("dialog[open]",state="hidden")
    history_card.locator("[data-saved-slot]").first.click()
    assert page.is_visible("#level") and not page.locator("#updateRoster").count()
    page.click("#level")
    page.click('#levelOptions button[value="4"]')
    page.click("article .primary")
    page.wait_for_selector("dialog[open]",state="hidden")
    assert page.evaluate("JSON.stringify(state.teams)") == active_plan
    page.reload()
    page.wait_for_selector(".historyTabs")
    if width<1100: assert arena_tabs.nth(1).get_attribute("aria-pressed")=="true"
    if not history_card.locator(".slots").count():
        history_card.locator(".teamToggle").click()
    history_card.locator(".teamNotes").click()
    assert page.inner_text("article .note")=="History edit"
    page.click("#close")
    page.evaluate("""()=>{
      window.beforeHistoryTest=structuredClone(state)
      state.teams=[]
      state.rotation[2]='Azelf'
      switchTab(8)
    }""")
    history_card=history_arena(2)
    history_card.locator(".teamToggle").click()
    assert not history_card.locator(".applySaved").count()
    page.fill("#archiveSearch","no-such-sync-pair")
    page.wait_for_selector("#historyTeams p")
    page.fill("#archiveSearch","")
    page.wait_for_selector("#historyTeams .savedCard")
    history_card=history_arena(1)
    history_card.locator(".applySaved").click()
    assert page.evaluate("tab===3 && active===1 && state.teams.length===1 && state.teams[0].status===1 && state.teams[0].note==='History edit'")
    assert page.evaluate("Object.values(state.teams[0].members)[0].level==='4'")
    assert page.evaluate("async()=> (await archiveStore('getAll'))[0].teams.some(t=>t.note==='History edit' && t.status===2)")
    page.evaluate("state=window.beforeHistoryTest;delete window.beforeHistoryTest;save()")
    page.evaluate("switchTab(3)")
    assert page.inner_text('#sections [data-tab="3"]')=="Teams"
    assert page.inner_text('#subtabs [data-tab="3"]')=="Streak"
    # Save a different plan before importing so a no-op cannot pass the round trip.
    snapshot = """state.teams.map(t => ({
        boss:t.boss, keys:t.keys, targets:t.targets, members:t.members,
        status:t.status, note:t.note, grid:t.Grids, video:t.Reference
    }))"""
    expected = page.evaluate(snapshot)
    page.evaluate("""() => {
        state.teams = [state.teams[0]]
        state.teams[0].note = 'Replacement sentinel'
        state.teamSort = 'size'
        save()
    }""")
    page.reload()
    assert page.evaluate("state.teams.length") == 1
    menus.last.click()
    assert page.inner_text("#importStreak") == "Replace active streak (.xlsx)"
    assert page.eval_on_selector("#importStreak", "el=>el.getBoundingClientRect().right<=innerWidth")
    with page.expect_file_chooser() as chooser:
        page.click("#importStreak")
    chooser.value.set_files(xlsx)
    page.wait_for_selector("#confirmation[open]")
    assert page.inner_text("#acceptAction") == "Replace active streak"
    page.click("#acceptAction")
    page.wait_for_function("state.teamSort === 'added' && !document.querySelector('#confirmation').open")
    page.reload()
    assert page.evaluate(snapshot) == expected, "Imported teams did not replace the saved plan"
    # Filtering must reach unmounted teams. Expanding one should replace names with portraits.
    initial = page.evaluate("""() => {
      state.library = catalog.pairs.slice(0, 120).map((pair,i) => {
        const t = newTeam(i === 119 ? 'Azelf' : 'Tornadus')
        t.keys[t.targets.indexOf(1)] = pair.key
        return {...t, members:{}, status:1, title:'Team '+i, note:i === 0 ? 'Example' : ''}
      })
      switchTab(4)
      return document.querySelectorAll('#list .myTeam').length
    }""")
    assert 0 < initial < 120
    assert not page.locator('#chooseBattle').count()
    def saved_at(index):
        columns=page.locator('#list .clearGrid > div').count()
        return page.locator('#list .clearGrid > div').nth(index%columns).locator('.myTeam').nth(index//columns)
    check_filter_spacing('#savedUsage',2)
    page.check("#unplannedOnly")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.evaluate("save()")
    page.reload()
    assert page.is_checked("#unplannedOnly")
    page.select_option("#libraryFilters", "Tornadus")
    assert page.evaluate("""() => {
      const names=document.querySelector('#list').innerText
      return catalog.pairs.slice(0,3).every(x=>!names.includes(x.name)) &&
        names.includes(catalog.pairs[3].name)
    }""")
    page.uncheck("#unplannedOnly")
    assert not page.is_visible("#runStats")
    page.select_option("#libraryFilters", "Azelf")
    cards = page.locator("#list .myTeam")
    assert cards.count() == 1
    page.select_option("#libraryFilters", "")
    first = cards.first
    assert not first.locator(".teamToggle > svg").count()
    first.locator(".clearArena").click()
    assert first.locator(".teamToggle > svg").is_visible()
    assert first.locator(".pairLine").count() == 0
    assert first.locator(".slots .slot").count() == 3
    assert first.locator(".links .applySaved").is_disabled()
    first.locator(".run .teamNotes").click()
    assert page.inner_text("article .note") == "Example"
    page.click("#close")
    page.locator("#list .moreTeams").scroll_into_view_if_needed()
    page.wait_for_function("document.querySelectorAll('#list .myTeam').length > 24")
    # Keep a deep card steady as the expanded hidden panel grows above it.
    page.evaluate("""() => {
      state.hiddenTeams=state.library.slice(-52).map(savedId)
      displaySaved($('#list'),$('#search'))
    }""")
    assert not page.locator(".hiddenPortraits").count()
    page.click("#list .hiddenList summary")
    page.wait_for_selector(".hiddenList .moreHidden")
    assert page.locator(".hiddenRow").count() == 48
    assert page.evaluate("""()=>{
      const x=sel=>document.querySelector(sel).getBoundingClientRect().left
      return Math.abs(x('.hiddenRow .arenaSprite')-x('.myTeam .clearArena .arenaSprite'))<1
    }""")
    assert page.locator(".hiddenPortraits .face").count() == 48
    assert not page.locator(".hiddenPortraits :is(.moveBadge,.exBadge)").count()
    page.click(".hiddenList .moreHidden")
    page.wait_for_selector("[data-unhide='51']")
    saved_at(25).locator(".clearArena").click()
    anchor = saved_at(24)
    anchor.evaluate("el=>el.scrollIntoView({block:'center'})")
    top = anchor.bounding_box()["y"]
    saved_at(25).locator(".hideSaved").click()
    page.wait_for_selector("[data-unhide='52']")
    assert abs(anchor.bounding_box()["y"] - top) < 2
    restore = page.locator("[data-unhide='52']")
    restore.evaluate("el=>el.scrollIntoView({block:'center'})")
    offset = page.evaluate("scrollY")
    restore.click()
    page.wait_for_selector("[data-unhide='51']")
    assert abs(page.evaluate("scrollY") - offset) < 2
    page.fill("#search", "nonmatchingpair")
    page.wait_for_selector(".hiddenList summary:has-text('(0)')")
    assert not page.locator(".unhideAll").count()
    page.fill("#search", "")
    page.wait_for_selector(".hiddenList summary:has-text('(52)')")
    page.select_option("#libraryFilters", "Azelf")
    assert page.locator(".hiddenRow").count() == 1
    page.click(".unhideAll")
    assert page.evaluate("state.hiddenTeams.length") == 51
    page.select_option("#libraryFilters", "")
    page.click(".unhideAll")
    page.click("#list .hiddenList summary")
    if cards.count() <= 25:
        page.locator("#list .moreTeams").scroll_into_view_if_needed()
    saved_at(25).locator(".clearArena").click()
    later = saved_at(25)
    later.locator(".clearArena").click()
    later.evaluate("el=>el.scrollIntoView({block:'center'})")
    saved_y = page.evaluate("scrollY")
    assert saved_y > 500
    for selector in [".editSaved", "[data-saved-slot]", ".editLink", ".run .teamNotes"]:
        later.locator(selector).first.click()
        page.wait_for_selector("dialog[open] article")
        if selector == ".editSaved":
            # Simulate delayed document scrolling from native dialog focus.
            page.evaluate("window.scrollTo(0, 0)")
            page.wait_for_function("y=>Math.abs(scrollY-y)<2", arg=saved_y)
        assert abs(page.evaluate("scrollY") - saved_y) < 2
        page.click("#close")
        page.wait_for_function("!modal.open")
        assert abs(page.evaluate("scrollY") - saved_y) < 2
    later.locator(".run .teamNotes").click()
    page.fill("#savedNote", "Edited later team")
    page.click("article form .primary")
    assert page.evaluate("state.library[25].note") == "Edited later team"
    assert abs(page.evaluate("scrollY") - saved_y) < 2
    # Hiding with a closed panel must also keep the loaded part of the list in place.
    saved_at(26).locator(".clearArena").click()
    saved_at(26).evaluate("el=>el.scrollIntoView({block:'center'})")
    before_hide = page.evaluate("scrollY")
    saved_at(26).locator(".hideSaved").click()
    assert abs(page.evaluate("scrollY") - before_hide) < 2
    assert page.evaluate("state.hiddenTeams.length") == 1
    # The delete confirmation is separate from the editor dialog.
    victim = saved_at(27)
    victim.locator(".clearArena").click()
    victim.evaluate("el=>el.scrollIntoView({block:'center'})")
    delete_y = page.evaluate("scrollY")
    assert delete_y > 500
    for action in ["#cancelAction", "#acceptAction"]:
        victim.locator(".deleteSaved").click()
        page.evaluate("window.scrollTo(0,0)")
        assert page.evaluate("scrollY") == 0
        page.click(action)
        assert abs(page.evaluate("scrollY") - delete_y) < 2
    assert page.evaluate("state.library.length") == 119
    assert page.evaluate("recovery('undo').data.savedDeletion.team.title") == "Team 28"
    def check_plan_action(button):
        assert button.inner_text() == "Add to Streak"
        assert button.evaluate("""el=>{
          const style=getComputedStyle(el)
          return style.backgroundColor==='rgba(0, 0, 0, 0)' && style.borderTopWidth==='0px'
        }""")
    check_plan_action(later.locator(".links .applySaved"))
    later.locator(".links .applySaved").click()
    assert page.evaluate("tab === 3 && state.teams.length === 4")
    page.evaluate("""() => {
      const pairs=catalog.pairs.filter(x=>x.data.syncPairRoleEX && x.data.images.some(p=>p.endsWith('_EX.png'))).slice(0,3)
      const t=newTeam('Tornadus')
      t.targets=[2,1,3]
      t.keys=t.targets.map(rank=>pairs[rank-1].key)
      t.members=Object.fromEntries(t.keys.map(k=>[k,{level:'2',ex:false,exr:false}]))
      t.title='Investment test'
      t.note='Keep me'
      state.roster=Object.fromEntries(pairs.slice(0,2).map((x,i)=>[x.key,{level:4+i,stars:6,role:1,energy:0}]))
      state.library=[t]
      state.teams=[structuredClone(t)]
      save()
      switchTab(4)
    }""")
    page.evaluate("switchTab(0)")
    page.locator("#list .card").first.click()
    info = page.locator("article")
    assert info.locator("h2").inner_text()
    assert info.locator(".face").count() == 1
    face = info.locator(".face").bounding_box()
    assert face["width"] == face["height"] and abs(face["width"] - min(96, max(72, width * 0.22))) < 1
    assert info.evaluate("""article=>{
      const dialog=article.closest('dialog')
      const face=article.querySelector('.face').getBoundingClientRect()
      const title=article.querySelector('h2').getBoundingClientRect()
      return dialog.offsetWidth<=382 && dialog.scrollWidth===dialog.clientWidth &&
        face.right<title.left && Math.abs(face.top+face.height/2-title.top-title.height/2)<1
    }""")
    assert info.locator(".face .moveBadge").get_attribute("aria-label").startswith("Move level ")
    assert "Move level " not in info.inner_text() and "★" not in info.inner_text()
    assert not info.locator("h3, a").count() and "Tracker key" not in info.inner_text()
    def check_destructive(selector):
        assert page.eval_on_selector(selector, """button=>{
          const style=getComputedStyle(button)
          const danger=style.getPropertyValue('--danger').trim()
          const rgb=danger.slice(1).match(/../g).map(hex=>parseInt(hex,16)).join(', ')
          return style.color==='rgb('+rgb+')' && style.borderTopColor===style.color
        }""")
    assert not info.locator("#editOwned, #ownedBack").count()
    assert page.is_visible("#ownedSave")
    check_destructive("#ownedRemove")
    page.click("#ownedRemove")
    assert page.eval_on_selector("#acceptAction", "el=>getComputedStyle(el).backgroundColor") == "rgb(189, 50, 59)"
    page.click("#cancelAction")
    assert "Changes stay" not in info.inner_text()
    label = info.locator("#levelLabel").bounding_box()
    picker = info.locator("#level").bounding_box()
    ex, role = [row.bounding_box() for row in info.locator(".ownership label").all()]
    assert picker["x"] - label["x"] - label["width"] == 8
    assert label["x"] == ex["x"] == role["x"]
    assert ex["y"] - picker["y"] - picker["height"] == 4
    assert role["y"] - ex["y"] == ex["height"] == 32
    page.click("#level")
    assert info.locator("#levelOptions button").count() == 10
    page.click('#levelOptions button[value="8"]')
    assert info.locator(".face .moveBadge").get_attribute("aria-label") == "Superawakening 3"
    assert info.locator("#level .moveBadge").get_attribute("aria-label") == "Superawakening 3"
    page.click("#close")
    page.evaluate("switchTab(3); editMember(state.teams[0],1)")
    check_destructive("#remove")
    assert page.inner_text("article .primary") == "Save"
    flags = info.locator(".investmentFlags label").all()
    assert len(flags) == 3 and page.is_visible("#updateRoster")
    previous = info.locator("#level").bounding_box()
    for i, flag in enumerate(flags):
        row = flag.bounding_box()
        assert row["height"] == ex["height"] and row["x"] == flags[0].bounding_box()["x"]
        assert row["y"] - previous["y"] - previous["height"] == (4 if i == 0 else 0)
        previous = row
    assert info.locator("#target").bounding_box()["y"] - previous["y"] - previous["height"] == 4
    page.click("#close")
    page.evaluate("switchTab(4)")
    protected = "async()=>JSON.stringify([state.teams,state.roster,await archiveStore('getAll')])"
    before = page.evaluate(protected)
    members = "()=>state.library[0].keys.map(k=>state.library[0].members[k])"
    if not first.locator(".slots").count():
        first.locator(".clearArena").click()
    slot = first.locator('[data-saved-slot="1"]')
    slot.click()
    assert page.eval_on_selector("#level", "el=>el.value") == "2"
    level = page.locator("#level")
    target = page.locator("#target")
    label = page.locator(".targetRow span").bounding_box()
    assert target.bounding_box()["x"] - label["x"] - label["width"] == 8
    ex, role = page.locator(".investmentFlags label").all()
    a, b = ex.bounding_box(), role.bounding_box()
    assert a["x"] == b["x"] and b["y"] - a["y"] == a["height"] == 32
    assert target.bounding_box()["y"] - b["y"] - b["height"] == 4
    for flag in [ex, role]:
        assert flag.evaluate("""el=>{
          const range=document.createRange()
          range.selectNodeContents(el.lastChild)
          const text=range.getBoundingClientRect(), box=el.firstElementChild.getBoundingClientRect()
          return Math.abs(text.top+text.height/2-box.top-box.height/2)<=1
        }""")
    assert level.bounding_box()["width"] == target.bounding_box()["width"]
    dialog = page.locator("dialog[open]")
    bounds = dialog.bounding_box(), target.bounding_box()
    level.click()
    popup = page.locator("#levelOptions")
    popup.wait_for()
    assert bounds == (dialog.bounding_box(), target.bounding_box())
    box = popup.bounding_box()
    assert 0 <= box["x"] and box["x"] + box["width"] <= width
    assert 0 <= box["y"] and box["y"] + box["height"] <= 790
    page.keyboard.press("Escape")
    assert popup.is_hidden() and dialog.is_visible()
    level.click()
    page.click("#levelLabel")
    assert popup.is_hidden()
    level.click()
    choice = page.locator('#levelOptions button[value="3"]')
    if width < 600:
        choice.tap()
    else:
        choice.click()
    assert level.locator(".moveBadge").get_attribute("aria-label") == "Move level 3"
    assert page.locator("article .face .moveBadge").get_attribute("aria-label") == "Move level 3"
    assert page.evaluate(members)[1]["level"] == "2"
    page.click("article .primary")
    assert page.evaluate(members)[1]["level"] == "3"
    assert slot.locator(".moveBadge").get_attribute("aria-label") == "Move level 3"
    page.reload()
    page.evaluate("switchTab(4)")
    if not first.locator(".slots").count():
        first.locator(".clearArena").click()
    assert page.evaluate(members)[1]["level"] == "3"
    assert slot.locator(".moveBadge").get_attribute("aria-label") == "Move level 3"
    first.locator('[data-saved-slot="1"]').click()
    assert not page.locator("#updateRoster, #remove").count()
    assert not page.locator("#replace").count()
    assert page.eval_on_selector("#level", "el=>el.value") == "3"
    level.click()
    page.click('#levelOptions button[value="8"]')
    page.check("#ex")
    page.check("#exr")
    page.select_option("#target", "2")
    page.click("article .primary")
    manual = {"level": "8", "ex": True, "exr": True}
    assert page.evaluate(members)[0] == manual
    for action in ["#close", "article .primary"]:
        first.locator('[data-saved-slot="0"]').click()
        page.click("#useRoster")
        assert page.eval_on_selector("#level", "el=>el.value") == "4"
        assert page.evaluate(members)[0] == manual
        page.click(action)
    assert page.evaluate(members)[0]["level"] == "4"
    first.locator(".editSaved").click()
    preview = page.locator("article .savedPreview")
    assert preview.locator(".face").count() == 3
    assert preview.locator(".moveBadge").nth(1).get_attribute("aria-label") == "Move level 2"
    assert page.is_hidden("#refreshSummary")
    page.click("#refreshSaved")
    assert preview.locator(".moveBadge").nth(1).get_attribute("aria-label") == "Move level 5"
    missing = page.evaluate("byKey.get(state.library[0].keys[2]).name")
    assert page.inner_text("#refreshSummary") == f"{missing} is outside your roster. Saved investment unchanged."
    assert page.evaluate(members)[1]["level"] == "2"
    page.click("article form .primary")
    assert [m["level"] for m in page.evaluate(members)] == ["4", "5", "2"]
    assert page.evaluate("state.library[0].note") == "Keep me"
    assert page.evaluate(protected) == before
    page.reload()
    assert sorted(m["level"] for m in page.evaluate(members)) == ["2", "4", "5"]
    # Leave room for one team, but reject a full recovery snapshot.
    page.evaluate("""() => {
      const write=Storage.prototype.setItem
      window.limitWrites=true
      Storage.prototype.setItem=function(key,value){
        if(key===recoveryKey('undo') && value.length>JSON.stringify(state.library[0]).length+200 ||
           key===storageKey && window.limitWrites) throw new DOMException('Full','QuotaExceededError')
        write.call(this,key,value)
      }
      switchTab(4)
    }""")
    if not first.locator(".deleteSaved").count():
        first.locator(".clearArena").click()
    original = page.evaluate("state.library")
    prior = page.evaluate("recovery('undo')")
    page.evaluate("document.documentElement.dataset.theme='dark'")
    check_destructive(".deleteSaved")
    first.locator(".deleteSaved").click()
    assert page.eval_on_selector("#acceptAction", "el=>getComputedStyle(el).backgroundColor") == "rgb(189, 50, 59)"
    page.click("#acceptAction")
    assert page.evaluate("state.library") == original
    assert page.evaluate("recovery('undo')") == prior
    page.evaluate("window.limitWrites=false")
    first.locator(".deleteSaved").click()
    page.click("#acceptAction")
    assert page.evaluate("state.library.length") == 0
    page.reload()
    assert page.evaluate("state.library.length") == 0
    page.evaluate("state.teams[0].note='Later edit'; save(); switchTab(3)")
    page.click("#runDetails .recovery details:nth-of-type(2) summary")
    page.click("#undo")
    page.click("#acceptAction")
    page.reload()
    assert page.evaluate("state.library") == original
    assert page.evaluate("state.teams[0].note") == "Later edit"
    assert page.evaluate("recovery('undo')") is None
    page.evaluate("""() => {
      const t=state.library[0]
      t.keys[0]=t.keys[2]=null
      t.members={[t.keys[1]]:t.members[t.keys[1]]}
      const y=catalog.pairs.find(p=>!state.roster[p.key]&&!state.teams[0].keys.includes(p.key))
      state.roster[y.key]={level:3,stars:6,role:0,energy:0}
      // Both alternatives are assigned in the streak, one planned and one used.
      state.teams=Object.keys(state.roster).filter(k=>k!==t.keys[1]).map((key,i)=>({
        ...newTeam('Tornadus'),keys:[null,key,null],targets:[2,1,3],members:{},status:i+1
      }))
      state.pickerFilters={pickSource:'trainer',pickUsage:'available'}
      save()
      switchTab(4)
    }""")
    before = page.evaluate(protected)
    if not first.locator(".slots").count():
        first.locator(".clearArena").click()
    assert first.locator(".dropPair, button.vacant").count() == 0
    assert first.locator(".slot.vacant").count() == 2
    first.locator(".editSaved").click()
    preview.locator('[data-saved-slot="2"]').click()
    assert not page.locator("#pickUsage").count()
    assert page.locator("#choices button:enabled").count() == 2
    page.select_option("#pickSource", "")
    page.select_option("#pickSource", "trainer")
    assert page.evaluate("state.pickerFilters.pickUsage") == "available"
    page.click("#backToTeam")
    assert page.evaluate("state.library[0].keys.filter(Boolean).length") == 1
    preview.locator('[data-saved-slot="2"]').click()
    assert page.locator("#choices button:disabled").count() == 1
    page.locator("#choices button:enabled").first.click()
    page.click("article form .primary")
    added = page.evaluate("state.library[0].keys[0]")
    assert added and page.evaluate("state.library[0].keys[2]") is None
    first.locator('[data-saved-slot="0"]').click()
    page.click("#useRoster")
    page.click("article > .face")
    assert page.is_visible("#level") and not page.locator("#choices").count()
    page.click("#close")
    first.locator(".editSaved").click()
    preview.locator('[data-saved-slot="0"]').click()
    assert page.locator("#choices button:enabled").count() == 1
    page.click("#choices button:enabled")
    page.click("article form .primary")
    assert page.evaluate(protected) == before
    page.reload()
    edited = page.evaluate("state.library[0]")
    assert edited["keys"][0] != added and added not in edited["members"]
    assert edited["note"] == "Keep me" and len(edited["members"]) == 2
    page.evaluate("switchTab(4)")
    if not first.locator(".editSaved").count():
        first.locator(".clearArena").click()
    first.locator(".editSaved").click()
    assert preview.locator(".dropPair").count() == 2
    assert preview.locator(".face").count() == 2
    assert preview.locator(".vacant").count() == 1
    assert preview.evaluate("el=>el.scrollWidth <= el.clientWidth")
    def edit_slot(index):
        preview.locator(f'[data-saved-slot="{index}"]').click()
    preview.locator('.dropPair[data-slot="0"]').click()
    assert preview.locator(".face").count() == 1
    preview.locator('.dropPair[data-slot="1"]').click()
    assert page.is_disabled("article form .primary")
    page.click("#close")
    assert page.evaluate("state.library[0]") == edited
    first.locator(".editSaved").click()
    page.fill("#savedNote", "Draft note")
    assert page.is_hidden("#refreshSummary")
    page.click("#refreshSaved")
    assert page.is_hidden("#refreshSummary")
    edit_slot(0)
    page.click("#backToTeam")
    edit_slot(0)
    page.click("#choices button:enabled")
    edit_slot(2)
    page.click("#choices button:enabled")
    assert preview.locator(".face").count() == 3
    preview.locator('.dropPair[data-slot="1"]').click()
    assert page.input_value("#savedNote") == "Draft note"
    assert page.evaluate("state.library[0]") == edited
    page.click("article form .primary")
    page.reload()
    result = page.evaluate("state.library[0]")
    assert result["keys"] == [edited["keys"][0], added, None]
    assert result["note"] == "Draft note" and edited["keys"][1] not in result["members"]
    assert page.evaluate(protected) == before
    page.evaluate("state.teams=[];save();switchTab(0)")
    page.locator("#list .card").first.click()
    assert not info.locator("#add, [data-team]").count()
    page.click("#level")
    page.click('#levelOptions button[value="9"]')
    page.click("#ownedSave")
    page.reload()
    assert page.evaluate("!state.teams.length && Object.values(state.roster).some(v=>v.level===9)")
    page.evaluate("""() => {
      const egg=catalog.eggs.find(x=>x.species==='Alakazam'&&x.role==='Support')
      state.eggRoster=upgradeEggOwnership({eggRoster:{[egg.id]:true}}).eggRoster
      switchTab(1)
    }""")
    eggs = page.locator("#list .egg")
    roles=eggs.locator(".roles")
    assert eggs.count()==1 and roles.is_hidden()
    eggs.locator(".face").click()
    assert roles.is_visible() and eggs.locator(".roles .owned").inner_text() == "Support"
    assert eggs.locator(".roles .unowned").count() == 2
    assert not eggs.locator(".inspect, a").count()
    eggs.locator(".swap").click()
    assert eggs.locator("b").inner_text() == "Abra" and roles.is_visible()
    assert eggs.locator(".eggToggle").inner_text()=="Abra"
    assert roles.locator(".owned").inner_text()=="Support"
    assert eggs.locator(".face > img").evaluate("img=>img.naturalWidth===128")
    eggs.locator(".eggToggle").press("Enter")
    assert roles.is_hidden()
    eggs.locator("b").click()
    assert roles.is_visible()
    roles.click()
    assert roles.is_hidden()
    eggs.locator(".swap").click()
    assert eggs.locator("b").inner_text() == "Alakazam"
    page.fill("#search", "Abra")
    page.wait_for_function("document.querySelector('#list .egg b')?.textContent.includes('Abra')")
    page.click("#editRoster")
    assert page.inner_text("#rosterMode") == "Add Eggmon"
    page.click("#rosterMode")
    page.fill("#rosterQuery", "Arbok")
    page.wait_for_function("document.querySelector('.rosterRow')?.textContent.includes('Arbok')")
    page.locator(".rosterRow").filter(has_text="Arbok").first.click()
    assert page.input_value("#rosterQuery") == "Arbok"
    assert "Added Arbok" in page.inner_text("#rosterCount")
    assert page.evaluate("Object.keys(state.eggRoster).length") == 3
    page.click("#close")
    page.reload()
    page.evaluate("switchTab(1)")
    assert eggs.filter(has_text="Arbok").count() == 1
    page.evaluate("""() => {
      state.eggRoster={'egg-abra-tech':true,'egg-alakazam-support':true,
        'egg-kakuna-tech':true,'egg-igglybuff-tech':true}
      save()
    }""")
    page.reload()
    page.evaluate("switchTab(1)")
    for species in ["Abra","Kakuna","Igglybuff"]:
        page.fill("#search", species+" tech")
        page.wait_for_function("s=>document.querySelector('#list .egg b')?.textContent===s",arg=species)
        assert eggs.locator(".eggToggle").inner_text()==species
        eggs.locator(".eggToggle").click()
        assert roles.is_visible() and roles.locator(".owned").inner_text()=="Tech"
        assert eggs.locator(".face > img").evaluate("async img=>{await img.decode();const art=eggPortraits[img.closest('.egg').querySelector('b').textContent];const svg=atob(img.src.split(',')[1]);return svg.includes(art.icon)&&svg.includes(art.Tech)&&img.naturalWidth===128}")
        page.evaluate("window.testTeam=newTeam(state.rotation[0]);picker(window.testTeam,0)")
        page.select_option("#pickSource","egg")
        page.fill("#find",species+" tech")
        page.locator("#choices button").filter(has_text=species+" (Tech)").click()
        assert page.evaluate("window.testTeam.keys[0]")=="egg-"+species.lower()+"-tech"
    page.fill("#search","")
    page.evaluate("state.eggRoster={};switchTab(1)")
    assert not eggs.count() and page.is_visible("#editRoster")
    page.evaluate("state.eggRoster=null;switchTab(1)")
    assert eggs.count()>1 and not eggs.locator(".inspect").count()
    card = eggs.filter(has_text="Beedrill").first
    assert not card.locator(".roles button").count()
    card.locator(".swap").click()
    assert card.locator("b").inner_text() == "Kakuna"
    assert card.locator(".roles .owned").count() == 3
    assert page.evaluate("!state.teams.length && catalog.eggs.some(x=>x.type)")
    page.evaluate("""() => {
      const boss=state.rotation[0], keys=catalog.pairs.slice(0,2).map(x=>x.key)
      state.teams=keys.map((key,i)=>({...newTeam(boss),keys:[key,null,null],status:i+1}))
      communityRows=[{boss,selected:0,versions:[{boss,units:keys.map(key=>({key})),review:'',credit:'Example',search:'test'}]}]
      state.showHiddenDuos=true
      state.hiddenDuos=communityRows.map(duoId)
      state.skippedSolos=[{key:keys[0],boss}]
      switchTab(7)
    }""")
    page.click(".hiddenList summary")
    page.wait_for_selector(".hiddenPortraits .slot")
    assert page.locator(".hiddenPortraits .slot").evaluate_all("els=>els.map(el=>el.dataset.usage)") == ["Planned","Used"]
    page.fill("#search", "test nobody")
    page.wait_for_selector(".hiddenList summary:has-text('(0)')")
    page.fill("#search", "test example")
    page.wait_for_selector(".hiddenList .hiddenPortraits")
    page.uncheck("#showHiddenDuos")
    assert not page.locator(".hiddenPortraits").count()
    page.evaluate("switchTab(6)")
    page.click(".hiddenList summary")
    page.fill("#search", "nonmatchingpair")
    page.wait_for_selector(".hiddenList summary:has-text('(0)')")
    page.fill("#search", "")
    page.wait_for_selector(".hiddenPortraits .slot")
    page.click(".hiddenList [data-unhide]")
    assert page.evaluate("state.skippedSolos.length") == 0
    # Keep portrait elements mounted while checking URLs in the offline browser.
    icons = "https://pomasters.github.io/SyncPairsTracker/icons/**"
    page.route(icons, lambda route: route.fulfill(content_type="image/svg+xml", body='<svg xmlns="http://www.w3.org/2000/svg"/>'))
    # Hidden portraits should follow saved EX in either direction, even after roster changes.
    page.evaluate("""() => {
      const pairs=catalog.pairs.filter(x=>x.data.images.some(path=>path.endsWith('_EX.png')&&
        x.data.images.includes(path.replace('_EX.png','_5.png')))).slice(0,2)
      const team={...newTeam(state.rotation[0]),keys:[...pairs.map(x=>x.key),null],members:{}}
      state.roster={}
      pairs.forEach((x,i)=>{
        state.roster[x.key]={stars:i?6:5,level:1,role:false}
        team.members[x.key]={level:'3',ex:i===0,exr:false}
      })
      state.library=[team]
      state.hiddenTeams=[savedId(team)]
      switchTab(4)
    }""")
    page.click(".hiddenList summary")
    portraits=page.locator(".hiddenPortraits .slot")
    assert portraits.nth(0).locator(".face > img").get_attribute("src").endswith("_EX.png")
    assert portraits.nth(1).locator(".face > img").get_attribute("src").endswith("_5.png")
    assert "Move level 3" in portraits.first.get_attribute("aria-label")
    page.unroute(icons)
    # Hide, search, unhide, then delete with a panned keyboard-sized visual viewport.
    page.evaluate("""() => {
      state.library=catalog.pairs.slice(0,30).map(pair=>({
        ...newTeam(state.rotation[0]),keys:[pair.key,null,null],members:{},title:pair.name
      }))
      state.hiddenTeams=[]
      state.collapsedLists={...state.collapsedLists,saved:true}
      switchTab(4)
    }""")
    query=page.evaluate("state.library[5].title")
    saved_at(5).locator(".clearArena").click()
    saved_at(5).locator(".hideSaved").click()
    page.fill("#search",query)
    page.wait_for_function("document.querySelectorAll('#list .myTeam').length<10")
    if not page.locator(".hiddenList[open]").count():
        page.click(".hiddenList summary")
    page.click(".hiddenList [data-unhide]")
    page.evaluate("""() => {
      const view=window.visualViewport
      Object.defineProperty(view,'height',{configurable:true,value:240})
      Object.defineProperty(view,'offsetTop',{configurable:true,value:45})
    }""")
    page.locator(".myTeam .deleteSaved").first.click()
    for action in ["#cancelAction","#acceptAction"]:
        bounds=page.locator(action).bounding_box()
        assert 45 <= bounds["y"] and bounds["y"]+bounds["height"] <= 285
    page.evaluate("""() => {
      const view=window.visualViewport
      delete view.height
      delete view.offsetTop
      view.dispatchEvent(new Event('resize'))
    }""")
    page.click("#acceptAction")
    assert page.evaluate("state.library.length===29 && !document.querySelector('dialog[open]')")
    page.fill("#search","")
    page.wait_for_function("document.querySelectorAll('#list .myTeam').length>=20")
    page.evaluate("window.scrollTo(0,500)")
    page.wait_for_timeout(100)
    assert page.evaluate("scrollY") == 500
    # At the end of the list the new scroll limit is the closest valid position.
    page.evaluate("""() => {
      state.library=catalog.pairs.slice(0,20).map(pair=>({
        ...newTeam(state.rotation[0]),keys:[pair.key,null,null],members:{},title:pair.name
      }))
      state.hiddenTeams=[]
      switchTab(4)
    }""")
    if not cards.last.locator(".deleteSaved").count():
        cards.last.locator(".clearArena").click()
    page.evaluate("window.scrollTo(0,document.documentElement.scrollHeight)")
    cards.last.locator(".deleteSaved").click()
    page.click("#acceptAction")
    assert page.evaluate("state.library.length") == 19
    assert page.evaluate("scrollY>0 && Math.abs(scrollY+innerHeight-document.documentElement.scrollHeight)<2")
    # Allocations survive filters, role changes and alternate Eggmon evolutions.
    page.evaluate("""() => {
      state.rotation=['Tornadus','Cresselia','Entei']
      state.roster=null
      state.eggRoster=null
      state.collapseTeams=true
      state.teamStatus='completed'
      const egg=catalog.eggs.find(x=>x.species==='Alakazam'&&x.role==='Support')
      const keys=[catalog.pairs[0].key,catalog.pairs[1].key,egg.key]
      state.teams=keys.map((key,i)=>({...newTeam(state.rotation[i]),keys:[key,null,null],members:{},status:i?2:1}))
      state.library=[{...state.teams[0],title:'Test'}]
      state.hiddenTeams=[]
      active=2
      switchTab(0)
    }""")
    page.select_option("#usage","planned")
    def check_transparency(selector):
        page.locator(selector).first.wait_for()
        assert page.locator(selector).evaluate_all("""els=>{
          const root=document.documentElement, previous=root.dataset.theme
          try {
            return ['light','dark'].every(theme=>{
              root.dataset.theme=theme
              return els.every(el=>{
                const style=getComputedStyle(el)
                return style.backgroundColor==='rgba(0, 0, 0, 0)' && style.backgroundImage==='none' &&
                  style.borderTopWidth===(el.tagName==='BUTTON'?'1px':'0px') && style.boxShadow==='none' &&
                  (el.tagName!=='BUTTON'||style.appearance==='none')
              })
            })
          } finally {
            if(previous===undefined)delete root.dataset.theme
            else root.dataset.theme=previous
          }
        }""")
    check_transparency(".assignedCard.plannedPair .arenaShortcut")
    shortcut=page.locator(".assignedCard.plannedPair .arenaShortcut")
    assert "Planned · Tornadus" in shortcut.get_attribute("aria-label")
    assert shortcut.locator("img").get_attribute("alt") == "Tornadus"
    assert page.evaluate("""async () => {
      for(const boss of bosses){
        const img=new Image()
        img.src=arenaIcons[boss]
        await img.decode()
        if(img.naturalWidth!==40 || img.naturalHeight!==30)return false
      }
      return true
    }""")
    page.select_option("#usage","used")
    check_transparency(".card.usedPair .arenaShortcut")
    assert page.locator(".card.usedPair .arenaShortcut").count()==1
    page.select_option("#usage","planned")
    shortcut.click()
    assert page.evaluate("tab===3 && active===0 && !state.teamStatus")
    assert page.is_visible('.battle[data-row="0"] .slots')
    assert page.locator(".laneTabs .arenaSprite:visible").count()==3
    page.evaluate("picker(newTeams.Tornadus,0)")
    page.select_option("#pickSource","")
    page.select_option("#pickUsage","used")
    check_transparency("#choices .arenaShortcut")
    used_choice=page.locator("#choices .usedPair").first
    assert "Used" not in used_choice.inner_text()
    assert "Used ·" in used_choice.get_attribute("aria-label")
    assert page.is_visible("article h2 .arenaSprite")
    page.locator('#choices .arenaShortcut[aria-label*="Cresselia"]').first.click()
    assert page.is_visible('.battle[data-row="1"] .slots')
    page.evaluate("switchTab(1)")
    page.select_option("#usage","used")
    assert page.locator(".egg").count()==1
    page.click(".egg .swap")
    assert page.locator(".egg.usedPair").count()==1
    assert page.locator(".egg .roles").is_hidden()
    assert page.locator(".egg .roles .owned").evaluate_all(
        "els=>els.length===3 && new Set(els.map(el=>getComputedStyle(el).backgroundColor)).size===1")
    check_transparency(".egg .swap, .egg .arenaShortcut, .egg .arenaShortcut img")
    shortcut=page.locator(".egg .arenaShortcut")
    assert "Used · Entei" in shortcut.get_attribute("aria-label")
    assert shortcut.locator("img").get_attribute("alt")=="Entei"
    assert page.locator(".egg").evaluate("""el=>{
      const rect=q=>el.querySelector(q).getBoundingClientRect()
      const name=rect('b'),card=el.getBoundingClientRect()
      return Math.abs(name.left+name.right-card.left-card.right)<1 &&
        rect('.face').right<=rect('.swap').left && rect('.swap').right<=name.left &&
        rect('.swap').right<=rect('.arenaShortcut').left && el.scrollWidth<=el.clientWidth
    }""")
    shortcut.click()
    assert page.evaluate("active===2 && tab===3")
    assert page.is_visible('.battle[data-row="2"] .slots')
    page.evaluate("state.teams[2].status=1;switchTab(1)")
    page.select_option("#usage","planned")
    check_transparency(".egg .swap, .egg .arenaShortcut, .egg .arenaShortcut img")
    planned=page.locator(".egg.plannedPair .arenaShortcut")
    assert "Planned · Entei" in planned.get_attribute("aria-label")
    page.select_option("#usage","available")
    assert not page.locator(".egg [data-view-team]").count()
    page.evaluate("switchTab(4)")
    if not first.locator(".slots").count():
        first.locator(".clearArena").click()
    first.locator("[data-saved-slot]").first.click()
    assert page.is_visible("#level")
    page.click("article .allocationLink")
    assert page.is_visible('.battle[data-row="0"] .slots')
    page.evaluate("""()=>{
      state.hiddenDuos=[]
      state.showHiddenDuos=true
      communityRows[0].boss='Tornadus'
      switchTab(7)
    }""")
    page.select_option("#communityArena","")
    duo_toggle=page.locator(".duo .listToggle").first
    if duo_toggle.get_attribute("aria-expanded")=="true":
        duo_toggle.click()
    assert not duo_toggle.locator(":scope > svg").count()
    duo_toggle.click()
    assert duo_toggle.locator(":scope > svg").is_visible()
    assert page.locator(".duo .clearArena .arenaSprite").first.is_visible()
    page.locator(".duoDetails .slot[data-usage=Used]").first.click()
    assert "Used · Cresselia" in page.inner_text("article .allocationLink")
    page.click("article .allocationLink")
    assert page.is_visible('.battle[data-row="1"] .slots')
    assert page.evaluate("active===1 && state.rotation.join()==='Tornadus,Cresselia,Entei'")
    page.evaluate("""()=>{
      state.teams=[]
      state.roster=null
      state.skippedSolos=[]
      state.rotation=['Terrakion','Cresselia','Entei']
      state.ignoreSoloInvestment=true
      const label=soloLabel(catalog.pairs[0])
      state.rotation.forEach((boss,i)=>soloIndex.set(boss,new Map(i===2?[]:[[label,[{level:1,investment:'1/5',grid:'https://example.org/grid',video:'https://example.org/video',advice:i?'':'Test notes'}]]])))
      switchTab(6)
    }""")
    solo=page.locator(".matrix .mUnit").first
    assert not solo.locator(".arenaSprite").count()
    assert solo.evaluate("""button=>{
      const pair=button.parentElement, box=pair.getBoundingClientRect()
      const range=document.createRange()
      range.selectNodeContents(pair.querySelector('.skipSolo'))
      const left=button.querySelector('b').getBoundingClientRect().left-box.left
      const right=box.right-range.getBoundingClientRect().right
      return Math.abs(left-right)<1
    }""")
    solo.click()
    assert page.locator(".matrix .arenaSprite:visible").count()==3
    assert not page.locator(".matrix .soloTitle,.matrix .soloNotes,.matrix .arenaName").evaluate_all(
        "els=>els.some(el=>el.textContent.trim())")
    page.click(".soloNotes")
    assert page.inner_text(".soloAdvice")=="Test notes"
    page.click("#close")
    page.evaluate("""()=>{for(const boss of bosses)if(!state.rotation.includes(boss))
        soloIndex.set(boss,soloIndex.get('Terrakion'))}""")
    assert page.evaluate("Math.abs($('#heading').getBoundingClientRect().right-$('#retrieve').getBoundingClientRect().right)<2")
    check_filter_spacing('#duoOptions',3)
    page.select_option("#communityArena","Azelf")
    assert not page.is_visible("#communitySortLabel") and not page.is_visible("#includeUnverified")
    if solo.get_attribute("aria-expanded")=="false": solo.click()
    assert page.locator('.matrix .soloActions').first.evaluate("""el=>{
        const box=selector=>el.querySelector(selector).getBoundingClientRect()
        const face=box('.face'), rating=box('.soloDetails b'), level=box('.clearLevel'), notes=box('.soloNotes')
        return face.width>0 && face.right<rating.left && rating.bottom<=level.top &&
            notes.left>=rating.right && notes.top<=rating.top
    }""")
    assert page.evaluate("""()=>{
        const edges=id=>[...document.querySelectorAll(id+' button')].filter(b=>b.offsetWidth).map(b=>b.getBoundingClientRect())
        const a=edges('#subtabs'), b=edges('#communityTabs')
        return Math.abs(a[0].left-b[0].left)<1 && Math.abs(a.at(-1).right-b.at(-1).right)<1
    }""")
    assert not page.locator(".matrix .arenaSprite,.addSolo").count()
    assert page.locator(".saveSolo").first.is_enabled()
    page.click(".soloNotes")
    assert page.inner_text(".soloAdvice")=="Test notes"
    page.click("#close")
    page.click(".skipSolo")
    assert page.evaluate("state.skippedSolos.length===1 && state.skippedSolos[0].boss==='Azelf'")
    page.select_option("#communityArena","Terrakion")
    def check_solo_alignment(row):
        assert row.evaluate("""el=>{
            const center=selector=>{
                const rect=el.querySelector(selector).getBoundingClientRect()
                return rect.left+rect.width/2
            }
            return Math.abs(center('.soloPortrait .face')-center('.saveSolo'))<1 &&
                ['.soloDetails b','.clearLevel','.clearLinks'].every(selector=>
                    Math.abs(center(selector)-center('.addSolo'))<1)
        }""")
    if solo.get_attribute("aria-expanded")=="false": solo.click()
    check_solo_alignment(page.locator('.matrix .mRow').first)
    assert page.locator(".mUnit").count()==1
    assert not page.locator('#communityArena option[value=""]').count()
    page.select_option("#communityArena","rotation")
    assert page.locator(".matrix .mCell").count()==3
    assert not page.is_visible("#communitySortLabel")
    page.check("#showHiddenDuos")
    page.evaluate("switchTab(7)")
    assert page.is_visible("#includeUnverified")
    page.select_option("#communityArena","Entei")
    page.evaluate("switchTab(6)")
    assert page.input_value("#communityArena")=="rotation" and not page.is_visible("#communitySortLabel")
    assert page.is_checked("#showHiddenDuos")
    assert page.evaluate("state.rotation.join(',')==='Terrakion,Cresselia,Entei'")
    # The arena and its side opponents share stat and mitigation labels.
    page.evaluate("details(catalog.bosses.find(b=>b.name==='Latias'))")
    tags = page.locator("dialog .tag").all_text_contents()
    for label in ["HP", "Attack", "Defense", "Sp. Atk", "Sp. Def", "Speed",
                  "Critical Rate", "Poison", "Paralysis", "Evasiveness"]:
        assert any(t.startswith(label+" ") for t in tags), (label, tags)
    assert all(t[0].isupper() and "_" not in t for t in tags)
    page.click("#close")

    # Running out the countdown must leave a playable next move.
    page.evaluate("switchTab(5)")
    assert page.eval_on_selector("#gArena", "select => select.selectedIndex") == 0
    def check_move_order(wide):
        order=page.locator("#gOrder").bounding_box()
        controls=page.locator("#gControls").bounding_box()
        half=page.locator("#gHalf").bounding_box()
        skip=page.locator("#gSkip").bounding_box()
        countdown=page.locator("#gCount").bounding_box()
        assert abs(half["y"]-skip["y"])<1 and half["x"]<skip["x"]
        assert countdown["y"]>=skip["y"]+skip["height"]
        if wide:
            setup=page.locator(".gSetup").bounding_box()
            assert abs(order["x"]-setup["x"])<1 and order["x"]+order["width"]<=controls["x"]
        else:
            assert order["y"]>=controls["y"]+controls["height"]
    check_move_order(width>=1200)
    if width>=1200:
        page.set_viewport_size({"width":1100,"height":790})
        page.wait_for_selector(".gBattle #gOrder")
        check_move_order(False)
        page.set_viewport_size({"width":width,"height":790})
        page.wait_for_selector(".gSetup #gOrder")
        check_move_order(True)
    half=page.get_by_role("button",name="Half bar")
    assert half.get_attribute("aria-pressed")=="false"
    play=page.locator("#gPlay")
    assert half.bounding_box()["width"]==play.bounding_box()["width"]
    assert half.bounding_box()["height"]>=44
    play.click()
    for pressed in [True,False,True]:
        half.click()
        assert half.get_attribute("aria-pressed")==str(pressed).lower()
        assert page.evaluate("gauge.half") == pressed
        assert play.inner_text()=="Pause"
        assert ("HP ≤ 50%" in page.inner_text("#gOrder"))==pressed
    page.click("#gNext")
    assert half.get_attribute("aria-pressed")=="false"
    page.click("#gReset")
    assert page.input_value("#gArena") == "Azelf"
    assert page.inner_text("#gAmount") == "2.75"
    assert "Confusion" in page.inner_text("#gMove")
    page.select_option("#gArena",label="Tapu Bulu")
    assert page.locator("#gStatus option").all_text_contents() == ["1×", "1.5×", "2×"]
    for pace, seconds in [("1", "4.42"), ("1.5", "2.95"), ("2", "2.21")]:
        page.select_option("#gStatus", pace)
        assert page.inner_text("#gTime").startswith(seconds)
        assert page.inner_text("#gAmount") == "1.50"
    page.select_option("#gStatus", "1.5")
    page.check("#gBoost")
    page.evaluate("gauge.started=performance.now()-10000; pauseGauge(); updateGauge()")
    assert page.inner_text("#gRemaining") == "35s"
    page.select_option("#gStatus", "1")
    page.click("#gReset")
    page.select_option("#gCount","1")
    page.evaluate("gauge.amount=4.1")
    page.click("#gPlay")
    page.click("#gPlay")
    assert page.input_value("#gCount")=="3"
    assert "Energy Ball" in page.inner_text("#gLast")
    assert "Brutal Swing" in page.inner_text("#gMove")
    page.uncheck("#gAuto")
    page.select_option("#gArena",label="Uxie")
    assert page.locator("#gAdd, #gSpend").count()==0
    slider=page.locator("#gProgress")
    slider.scroll_into_view_if_needed()
    box=slider.bounding_box()
    x,y=box["x"]+box["width"]/2,box["y"]+box["height"]/2
    if width<600:
        page.touchscreen.tap(x,y)
    else:
        page.mouse.move(box["x"]+10,y)
        page.mouse.down()
        page.mouse.move(x,y)
        page.mouse.up()
    assert page.inner_text("#gAmount")=="3.00"
    slider.press("ArrowRight")
    assert page.inner_text("#gAmount")=="3.05"
    page.select_option("#gCount","0")
    page.select_option("#gCount","1")
    page.click("#gQueue")
    assert page.input_value("#gCount")=="4"
    assert "Power-Up Punch" in page.inner_text("#gMove")
    page.click("#gQueue")
    assert "Hidden Power" in page.inner_text("#gMove")

    for name,bar,permanent in [
        ("Registeel",2,True),("Entei",2,True),("Cresselia",3,True),
        ("Raikou",3,True),("Latias",3,False),("Uxie",3,False)
    ]:
        page.select_option("#gArena",label=name)
        page.click("#gReset")
        for _ in range(bar-1):
            page.click("#gNext")
        if name!="Registeel":
            page.click("#gHalf")
            assert page.get_attribute("#gHalf","aria-pressed")=="true"
        assert page.is_checked("#gBoost")
        page.evaluate("gauge.started=performance.now()-61000; pauseGauge(); updateGauge()")
        assert page.is_checked("#gBoost")==permanent, name
        assert page.inner_text("#gRemaining")==("Permanent" if permanent else "")
        if bar==2:
            page.click("#gNext")
            assert page.is_checked("#gBoost")
        page.uncheck("#gBoost")
        assert not page.is_checked("#gBoost")
    page.reload()
    page.evaluate("switchTab(5)")
    assert not page.is_checked("#gBoost")
    linked = url + "?test=gauge&arena=Entei"
    page.route(linked, lambda r: r.fulfill(path=ROOT / (route or "index.html"), content_type="text/html"))
    page.goto(linked)
    assert page.input_value("#gArena") == "Entei"
    assert "Flamethrower" in page.inner_text("#gMove")
    page.goto(url)
    page.evaluate("""()=>{
      state.roster={[catalog.pairs[0].key]:{level:5,stars:6,role:1,energy:0}}
      state.eggRoster={}
      switchTab(0)
    }""")
    assert not page.locator("#filesDialog #allRoster").count()
    page.click("#planAll")
    page.reload()
    page.wait_for_selector("#useMine")
    assert page.evaluate("""()=>catalog.pairs.every(isOwned)&&catalog.eggs.every(isOwned)&&
        ratingFor(catalog.pairs[0]).level===1&&state.roster[catalog.pairs[0].key].level===5""")
    page.evaluate("switchTab(1)")
    page.click("#useMine")
    assert page.evaluate("""()=>!isOwned(catalog.pairs[1])&&!isOwned(catalog.eggs[0])&&
        ratingFor(catalog.pairs[0]).level===5""")
    if width>=901:
        page.evaluate("""()=>{
          state.teams=[]
          state.roster=null
          state.skippedSolos=[]
          state.ignoreSoloInvestment=true
          state.rotation=['Terrakion','Cresselia','Entei']
          for(const boss of bosses)soloIndex.set(boss,new Map(catalog.pairs.slice(0,24).map(x=>
            [soloLabel(x),[{level:1,investment:'3/5 EX + EX Role',pairLevel:'150',grid:'https://example.org/grid',video:'https://example.org/video',advice:'Test'}]])))
          switchTab(6)
        }""")
        for viewport, columns in [(1100,2),(1280,2),(1600,3)]:
            page.set_viewport_size({"width":viewport,"height":790})
            for scope in ["rotation","Terrakion"]:
                page.select_option("#communityArena",scope)
                page.check('#duoOptions .foldControl input')
                page.uncheck('#duoOptions .foldControl input')
                expected=columns if scope=='rotation' else (4 if viewport>=1280 else 3)
                matrix=page.locator(".matrix").first
                assert matrix.evaluate("el=>getComputedStyle(el).gridTemplateColumns.split(' ').length")==expected
                assert matrix.evaluate("""el=>{
                    const top=i=>el.children[i].children[1].getBoundingClientRect().top-el.getBoundingClientRect().top
                    const first=top(0), next=top(1), toggle=el.querySelector('.mUnit')
                    toggle.click()
                    const moved=top(0)>first && top(1)===next
                    toggle.click()
                    return moved
                }""")
                page.check('#duoOptions .foldControl input')
                row=matrix.locator('.mRow').first
                if scope=='rotation':
                    assert row.locator('.mCell:visible').count()==3
                    assert row.locator('.mCell b').first.inner_text()=='3/5 EX R'
                else:
                    assert row.locator('.soloDetails b').inner_text()=='3/5 EX R'
                    assert row.locator('.soloDetails .clearLevel').inner_text()=='Lv. 150'
                    assert row.locator('.soloActions').is_visible()
                    check_solo_alignment(row)
                assert page.evaluate("soloRequirement('3 EX + EX Role').role===1 && soloInvestmentLabel('3 EX')==='3 EX'")
                assert page.evaluate("""()=>document.documentElement.scrollWidth<=innerWidth &&
                    [...document.querySelectorAll('.matrix .mCell')].every(cell=>cell.scrollWidth<=cell.clientWidth+1)""")
        page.evaluate("state.rotation[2]='Unassigned'")
        page.select_option("#communityArena","rotation")
        assert page.locator(".matrix .mRow").first.locator(".mCell:visible").count()==2
    if width>900:
        page.evaluate("""()=>{
          const boss=state.rotation[0]
          state.hiddenDuos=[]
          state.showHiddenDuos=true
          communityRows=Array.from({length:28},(_,i)=>({boss,selected:0,versions:[{boss,
            units:catalog.pairs.slice(2*i,2*i+2).map(x=>({key:x.key})),review:'',credit:'Example',search:'test'}]}))
          switchTab(7)
        }""")
        page.select_option("#communityArena","")
        page.uncheck('#duoOptions .foldControl input')
        page.click('#moreClears')
        for viewport, columns in [(901,2),(1080,3),(1280,4),(1600,4)]:
            page.set_viewport_size({"width":viewport,"height":790})
            page.wait_for_function("n=>document.querySelector('.clearGrid').children.length===n",arg=columns)
            assert page.locator('.clearGrid .duo').count()==28
            assert page.evaluate("""()=>{
              const mid=el=>el.getBoundingClientRect().top+el.offsetHeight/2
              const checks=[...document.querySelectorAll('#duoOptions input')]
              const filters=['#search','#communityArena','#communitySort'].map(id=>document.querySelector(id))
              return checks.every(el=>Math.abs(mid(el)-mid(checks[0]))<1) &&
                filters.every(el=>Math.abs(mid(el)-mid(filters[0]))<1) &&
                (innerWidth<=1080?mid(checks[0])>mid(filters[0]):Math.abs(mid(checks[0])-mid(filters[0]))<1)
            }""")
            assert page.locator('.clearGrid').evaluate("""grid=>{
              const top=i=>grid.children[i].children[1].getBoundingClientRect().top-grid.getBoundingClientRect().top
              const a=top(0), b=top(1), toggle=grid.querySelector('.listToggle')
              toggle.click()
              const ok=top(0)>a && top(1)===b && grid.scrollWidth<=grid.clientWidth+1
              toggle.click()
              return ok
            }""")
    page.evaluate("""()=>{
      state.library=catalog.pairs.slice(0,12).map(pair=>({
        ...newTeam('Tornadus'),keys:[pair.key,null,null],members:{},title:pair.name,status:1
      }))
      state.hiddenTeams=[]
      sharedRows=state.library.slice()
      resetSharedFilters()
      switchTab(4)
    }""")
    for view in ['#myTeams','#viewShared']:
        page.click(view)
        if view=='#myTeams': page.uncheck('#unplannedOnly')
        else: check_filter_spacing('#sharedChecks',2)
        assert not page.get_by_text('Save from plan',exact=True).count()
        assert page.locator('.clearGrid .savedCard').count()==12
        if width>900:
            assert page.evaluate("""()=>{
              const box=id=>document.querySelector(id).getBoundingClientRect()
              return Math.abs(box('#myTeams').left-box('#subtabs button').left)<1 &&
                Math.abs(box('#viewShared').right-box('#subtabs button:last-child').right)<1
            }""")
            for viewport, count in [(901,2),(1100,3),(1280,4)]:
                page.set_viewport_size({"width":viewport,"height":790})
                page.wait_for_function("n=>document.querySelector('.clearGrid').children.length===n",arg=count)
                check_filter_row('#tools :is(input,select)' if view=='#myTeams' else '#sharedFilters :is(input,select)')
                assert page.locator('.clearGrid').evaluate("""grid=>{
                  const top=i=>grid.children[i].children[1].getBoundingClientRect().top-grid.getBoundingClientRect().top
                  const a=top(0), b=top(1), toggle=grid.querySelector('.listToggle')
                  toggle.click()
                  const ok=top(0)!==a && top(1)===b && grid.scrollWidth<=grid.clientWidth+1
                  toggle.click()
                  return ok
                }""")
    page.evaluate("""()=>{
      state.rotation=['Tornadus','Cresselia','Entei']
      state.roster=null
      state.teams=[]
      foldedDrafts.clear()
      savedDraft=null
      newTeams={}
      switchTab(3)
    }""")
    def draft_layout(selector):
        return page.locator(selector).first.evaluate("""card=>{
          const box=card.getBoundingClientRect()
          return [box.width,...[...card.querySelectorAll('.slots > *')].flatMap(slot=>{
            const rect=slot.getBoundingClientRect()
            return [rect.left-box.left,rect.width,rect.height]
          })]
        }""")
    streak=draft_layout('.draftLane.current .newTeam')
    page.evaluate('switchTab(4);selectLibrary(false)')
    saved=draft_layout('#savedBuilder .newTeam')
    assert len(streak)==len(saved)==10 and all(abs(a-b)<1 for a,b in zip(streak,saved)), (streak,saved)
    page.evaluate("""()=>{
      const boss=state.rotation[0]
      state.hiddenDuos=[]
      communityRows=[{boss,selected:0,versions:[{boss,units:catalog.pairs.slice(0,2).map(x=>({key:x.key})),
        review:'',credit:'Example',search:'test'}]}]
      switchTab(7)
    }""")
    page.select_option('#communityArena','')
    page.check('#duoOptions .foldControl input')
    assert page.locator('.saveDuo').first.evaluate("""save=>{
      const add=save.nextElementSibling
      const style=el=>{const s=getComputedStyle(el);return [s.color,s.backgroundColor,s.border].join()}
      return !add.disabled && add.textContent==='Add to Streak' && style(save)===style(add) &&
          parseFloat(getComputedStyle(add).borderTopWidth)>0
    }""")
    page.evaluate("state.showCommander=true;renderCommander()")
    heading_size=page.locator('#commander').evaluate("el=>parseFloat(getComputedStyle(el).fontSize)")
    expected_size=104 if width<=900 else 128
    assert page.locator('#commanderSlot').bounding_box()['width']==expected_size
    if width<=900:
        assert heading_size/expected_size==20/128
    else:
        assert heading_size>=20
    page.click('#commander')
    choices=page.locator('#commanderChoices button')
    assert choices.count()==40
    size=choices.first.bounding_box()
    if width>=1200: assert page.locator('dialog:has(#commanderChoices)').bounding_box()['width']>900
    query=page.evaluate("""()=>catalog.pairs.find(p=>catalog.pairs.filter(x=>
        p.name.toLowerCase().split(/ +/).every(word=>x.name.toLowerCase().includes(word))).length===1).name""")
    page.fill('#commanderSearch',query)
    page.wait_for_function("document.querySelectorAll('#commanderChoices button').length===1")
    single=choices.first.bounding_box()
    assert all(abs(size[k]-single[k])<1 for k in ['width','height'])
    choices.first.click()
    art=page.locator('#commanderSlot .face').bounding_box()
    assert art['width']==art['height']==expected_size
    page.click('#commander')
    page.click('#removeCommander')
    # Complete teams out of order, with a planned team between the completed slots.
    page.evaluate("""()=>{
      state.rotation=['Tornadus','Cresselia','Entei']
      state.teams=catalog.pairs.slice(0,5).map((pair,i)=>({
        ...newTeam(state.rotation[i===4?1:0]),keys:[pair.key,null,null],members:{},status:1
      }))
      active=0
      state.teamStatus=''
      state.teamSort='added'
      state.reverseTeams=state.completedLast=state.completionOrder=false
      switchTab(3)
    }""")
    def order():
        return page.locator('.lane .battle').evaluate_all("els=>els.map(el=>+el.dataset.row).filter(i=>i<4)")
    page.check('#completionOrder')
    for n in [3,0,2]:
        page.check(f'.battle[data-row="{n}"] .markUsed input')
    assert order()==[0,1,2,3]
    page.check('#expandTeams')
    assert page.locator('.battle .finishOrder').count()==3
    page.select_option('#teamSort','completion')
    assert order()==[3,1,0,2]
    def snapshot_order():
        return page.evaluate("""() => currentSnapshot().teams
            .filter(t=>t.boss===state.rotation[0])
            .map(t=>state.teams.findIndex(row=>row.keys.includes(t.keys.find(Boolean))))""")
    assert snapshot_order()==order()
    page.uncheck('#completionOrder')
    assert order()==[3,1,0,2] and not page.locator('.battle .finishOrder').count()
    page.check('#expandTeams')
    assert page.locator('.battle[data-row="3"] .run .teamToggle').inner_text().strip()=='Completed'
    page.check('#completionOrder')
    page.select_option('#teamSort','custom')
    assert order()==[3,1,0,2] and page.locator('.battle.complete .dragTeam').count()==3
    page.select_option('#teamSort','completion')
    page.reload()
    assert page.is_checked('#completionOrder') and order()==[3,1,0,2]
    page.uncheck('.battle[data-row="3"] .markUsed input')
    page.check('.battle[data-row="3"] .markUsed input')
    assert order()==[0,1,2,3]
    page.check('#completedLast')
    assert order()==[1,0,2,3]
    page.click('#reverseTeams')
    assert order()==[1,3,2,0]
    assert snapshot_order()==order()
    assert page.evaluate("""()=>{
      const backup=drivePlan(driveSnapshot()).next
      return backup.completionOrder && backup.teamSort==="completion" && backup.teams[3].finishOrder>backup.teams[2].finishOrder
    }""")
    page.uncheck('#completionOrder')
    page.uncheck('#completedLast')
    assert order()==[3,2,1,0]
    page.check('#completionOrder')
    page.click('#reverseTeams')
    def change_finish(row,n):
        field=page.locator(f'.battle[data-row="{row}"] .finishOrder')
        field.fill(str(n))
        field.press("Enter")
    card=page.locator('.battle[data-row="3"]')
    if card.locator('.teamToggle').get_attribute('aria-expanded')=='true':
        card.locator('.teamToggle').click()
    assert card.locator('.collapsedTeam .markUsed input').is_checked()
    assert not card.locator('.finishOrder').count()
    card.locator('.teamToggle').click()
    assert card.locator('.run .finishOrder').input_value()=='3'
    assert card.evaluate("""card=>{
        const background=selector=>getComputedStyle(card.querySelector(selector)).backgroundColor
        return background('.finishOrder')===background('.slot.vacant')
    }""")
    card.locator('.finishOrder').click()
    assert card.locator('.finishOrder').evaluate('el=>el===document.activeElement')
    header=card.locator('.run')
    gap=header.evaluate("""el=>{
        const box=selector=>el.querySelector(selector).getBoundingClientRect()
        const rect=el.getBoundingClientRect()
        return {x:(box('.clearNumber').right+box('.saveTeam').left)/2-rect.left,y:rect.height/2}
    }""")
    (header.tap if width<600 else header.click)(position=gap)
    assert card.locator('.teamToggle').get_attribute('aria-expanded')=='false'
    card.locator('.teamToggle').click()
    change_finish(3,1)
    assert page.evaluate('state.teams.map(t=>t.finishOrder)')==[2,None,3,1,None]
    assert card.evaluate("""card=>{
        const box=selector=>card.querySelector(selector).getBoundingClientRect()
        const arrow=box('.run .teamToggle svg'), number=box('.run .finishOrder')
        const inset=arrow.left-card.getBoundingClientRect().left
        return inset>0 && inset<16 && number.left>arrow.right && number.left-arrow.right<28 &&
          Math.abs((number.top+number.bottom-arrow.top-arrow.bottom)/2)<2 &&
          number.right<=box('.saveTeam').left && box('.edit').right<=card.getBoundingClientRect().right
    }""")
    assert card.locator('.finishOrder').get_attribute('maxlength')=='4'
    change_finish(3,9999)
    change_finish(2,9999)
    assert page.evaluate('state.teams.map(t=>t.finishOrder)')==[1,None,2,9999,None]
    change_finish(3,3)
    change_finish(2,4)
    assert page.evaluate('state.teams.map(t=>t.finishOrder)')==[1,None,4,2,None]
    page.check('.battle[data-row="1"] .markUsed input')
    page.evaluate("active=1;teams()")
    page.check('.battle[data-row="4"] .markUsed input')
    assert page.evaluate('state.teams.map(t=>t.finishOrder)')==[1,3,4,2,5]
    page.reload()
    assert page.evaluate('state.teams.map(t=>t.finishOrder)')==[1,3,4,2,5]
    # A stale tab must not overwrite edits or the recovery slot, even from Settings.
    stale = context.new_page()
    stale.route("**/*", lambda r: r.fulfill(
        path=ROOT / (route or "index.html"), content_type="text/html"
    ) if r.request.url == url else r.abort())
    stale.goto(url)
    page.evaluate("""()=>{
      state.teams[0].note='Saved in the first tab'
      save()
      checkpoint('newer recovery')
    }""")
    stale.evaluate("settings()")
    stale.click("#showCommander")
    assert "Another tab" in stale.inner_text(".storageWarning")
    assert not stale.evaluate("checkpoint('stale recovery')")
    assert not stale.evaluate("commitPlan({teams:[]})")
    stale.reload()
    assert stale.evaluate("state.teams[0].note") == "Saved in the first tab"
    assert stale.evaluate("recovery('backup').reason") == "newer recovery"
    assert stale.evaluate("commitPlan({gauntletTitle:'After reload'})")
    stale.close()
    page.reload()
    assert page.evaluate("state.gauntletTitle") == "After reload"

    # A workbook's copy numbers must be independent of both people's rosters.
    assert page.evaluate("""async()=>{
      const rating={stars:4,level:1,role:0,energy:0}
      const solo=key=>({...newTeam('Entei'),keys:[key,null,null],status:1,members:{}})
      for(const base of ['001|0869','039|0585']){
        const second=base+'|2'
        for(const key of [base,second]){
          state.teams=[solo(key)]
          state.roster={[key]:rating}
          const blob=streakWorkbook(currentSnapshot(),'')
          for(const roster of [null,{[key===base?second:base]:rating}]){
            state.roster=roster
            if((await readStreak(blob)).teams[0].keys[0]!==key)return false
          }
        }
      }
      return true
    }""")
    # Simulate a refreshed catalog on one device and a fresh offline install on another.
    backup = page.evaluate("""()=>{
      const card=n=>({...catalog.pairs[0].data,dexNumber:'999',pokemonNumber:String(n),
        trainerName:'Test '+n,trainerId:'test-'+n})
      addMissing([card(9999),card(9998),card(9997)])
      const solo=key=>({...newTeam('Entei'),keys:[key,null,null],status:1,members:{}})
      state.planAll=true
      state.teams=[solo('999|9999')]
      state.library=[{...solo('999|9998'),title:'Saved only'}]
      state.roster=null
      state.extraCards=[]
      if(currentSnapshot().extraCards.length!==1)throw Error('Missing history card')
      return driveSnapshot()
    }""")
    page.reload()
    csv = page.evaluate("""text=>{
      if(byKey.has('999|9999'))throw Error('Expected embedded catalog')
      const {next}=drivePlan(text)
      if(next.extraCards.length!==2 || next.library[0].keys[0]!=='999|9998')
        throw Error('Incorrect Drive catalog')
      return JSON.parse(text).csv
    }""", backup)
    page.set_input_files('#planFile', dict(name='gauntlet-plan.csv',mimeType='text/csv',buffer=csv.encode()))
    page.click('#acceptAction')
    page.wait_for_function("state.teams[0]?.keys.includes('999|9999')")
    page.reload()
    assert page.evaluate("""()=>state.planAll&&byKey.has('999|9999')&&
        byKey.has('999|9998')&&!byKey.has('999|9997')&&drivePlan(driveSnapshot()).next.extraCards.length===2""")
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
