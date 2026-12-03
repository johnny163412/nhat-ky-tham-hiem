"""Check cards.json. Usage: python3 check_cards.py [--links]  (--links also checks each Wikipedia page exists)"""
import json, sys, time, urllib.error, urllib.parse, urllib.request

cards = json.load(open("cards.json", encoding="utf-8"))
ids = [c["id"] for c in cards]
assert len(ids) == len(set(ids)), "duplicate id"
for c in cards:
    for k in ("id", "title", "year", "place", "teaser", "story", "verdict", "verdictNote", "wiki"):
        assert c.get(k) not in (None, "", []), f"{c.get('id')}: missing {k}"
    assert c["verdict"] in ("that", "don", "chuaro"), f"{c['id']}: bad verdict"
    assert c.get("kind") in ("bian", "tran", "bien", "vua", "khampha", "doi"), f"{c['id']}: bad kind"
    assert isinstance(c["year"], int), f"{c['id']}: year must be int (negative = TCN)"
    assert c["wiki"][:3] in ("en:", "vi:"), f"{c['id']}: wiki must start with en: or vi:"
    assert not c["story"][0].startswith("## "), f"{c['id']}: story must open with prose, not a heading"
    for src in c.get("sources", []):
        assert src.get("label") and src.get("url", "").startswith("https://"), f"{c['id']}: bad source {src}"
    heads = sum(p.startswith("## ") for p in c["story"])
    for k, im in enumerate(c.get("images", [])):
        assert im.get("file", "").startswith("File:") and im.get("caption") and im.get("credit"), f"{c['id']}: bad image {im}"
        # only pictures past the ones each heading takes can be placed, and only after a prose paragraph (not the drop cap)
        assert "at" not in im or (k >= max(heads, 1) and isinstance(im["at"], int) and 0 < im["at"] < len(c["story"])
                                  and not c["story"][im["at"]].startswith("## ")), f"{c['id']}: bad image at {im.get('at')}"
    assert "pull" not in c or any(c["pull"] in p for p in c["story"] if not p.startswith("## ")), f"{c['id']}: pull quote must be copied from the story"
    assert all(isinstance(im.get("w", 1), int) and isinstance(im.get("h", 1), int) for im in c.get("images", [])), f"{c['id']}: image w/h must be int"
    assert "date" not in c or __import__("re").fullmatch(r"(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])", c["date"]), f"{c['id']}: date must be MM-DD"
    text = " ".join(x for x in c["story"] if not x.startswith("## "))
    assert "fact" not in c or (c["fact"].startswith("Bạn có biết") and c.get("fact_src", "").startswith("https://")), f"{c['id']}: fact must start with 'Bạn có biết' and have fact_src"
    assert "quote" not in c or (c["quote"].get("text") and c["quote"].get("by") and c["quote"]["text"] in text), f"{c['id']}: quote must be copied from the story"
    assert "ponder" not in c or c["ponder"].rstrip().endswith("?"), f"{c['id']}: ponder must be a question"
    for pp in c.get("people", []):
        assert pp.get("name") in text and pp.get("wiki", "")[:3] in ("en:", "vi:"), f"{c['id']}: bad person {pp}"
    for pt in c.get("route", []):
        assert len(pt) == 3 and -90 <= pt[0] <= 90 and -180 <= pt[1] <= 180 and pt[2], f"{c['id']}: bad route point {pt}"
    if "compare" in c:
        assert all(c["compare"][k].get("file", "").startswith("File:") and c["compare"][k].get("label") and c["compare"][k].get("credit") for k in ("before", "after")), f"{c['id']}: bad compare"
    assert not any(ch in p for p in c["story"] for ch in "—–"), f"{c['id']}: no em/en dashes in story (STYLE.md)"
    assert -90 <= c.get("lat", 999) <= 90 and -180 <= c.get("lng", 999) <= 180, f"{c['id']}: missing or bad lat/lng"
    # Sources, footnotes and the reading-like-a-historian fields (STYLE.md, "Nguồn và chú thích")
    re_ = __import__("re")
    unmk = lambda t: re_.sub(r"\[\d+\]", "", t)
    isodate = lambda d: bool(re_.fullmatch(r"\d{4}-\d{2}-\d{2}", d or ""))
    srcs = c.get("sources", [])
    for src in srcs:
        assert src.get("type", "bachkhoa") in ("goc", "nghiencuu", "baochi", "bachkhoa"), f"{c['id']}: bad source type {src}"
        assert "archive" not in src or (src["archive"].startswith("https://") and isodate(src.get("accessed"))), f"{c['id']}: archive needs accessed date {src}"
    assert sum(s.get("type", "bachkhoa") != "bachkhoa" for s in srcs) >= 2, f"{c['id']}: needs at least 2 sources that are not encyclopedias"
    marks = [int(n) for p in c["story"] + ([c["life"]["text"]] if c.get("life") else []) for n in re_.findall(r"\[(\d+)\]", p)]
    assert "life" not in c or (c["life"].get("object") and 40 <= len(unmk(c["life"]["text"]).split()) <= 160 and not any(ch in c["life"]["text"] for ch in "—–“”")), f"{c['id']}: life needs object and 40 to 160 words, straight quotes, no dashes"
    assert all(1 <= n <= len(srcs) for n in marks), f"{c['id']}: footnote points past the source list"
    assert not re_.search(r"\[\d+\]", c["story"][0]) and not any(p.startswith("## ") and "[" in p for p in c["story"]), f"{c['id']}: no footnotes in the opening or headings"
    words = len(re_.sub(r"\[\d+\]", "", text).split())
    heads = sum(p.startswith("## ") for p in c["story"])
    assert words <= 1000 and 3 <= heads <= 5, f"{c['id']}: story must be at most 1,000 words in 3 to 5 sections ({words} words, {heads} sections)"
    assert not any(ch in p for p in c["story"] for ch in "“”"), f"{c['id']}: use straight quotes"
    assert not re_.search(r"\b\d{1,2}/\d{1,2}/\d{3,4}\b", text), f"{c['id']}: write dates out (ngày 14 tháng 7 năm 1518)"
    assert not re_.search(r"theo Wikipedia|Wikipedia (gọi|ghi|tiếng)", text, re_.I), f"{c['id']}: cite the real source, not Wikipedia, in the prose"
    for k in c.get("claims", []):
        assert k.get("text") and k.get("status") in ("chac", "truyenthong", "truyenthuyet", "tranhcai"), f"{c['id']}: bad claim {k}"
    if "primary" in c:
        assert all(c["primary"].get(k) for k in ("text", "by", "date", "from")) and c["primary"].get("url", "").startswith("https://"), f"{c['id']}: primary needs text, by, date, from, url"
    for d in c.get("debate", []):
        assert d.get("view") and d.get("who") and d.get("src", "").startswith("https://"), f"{c['id']}: bad debate entry {d}"
    for mu in c.get("museum", []):
        assert mu.get("name") and mu.get("city") and mu.get("url", "").startswith("https://"), f"{c['id']}: bad museum {mu}"
    assert all(re_.fullmatch(r"Q\d+", x.get("qid", "Q1")) for x in [c, *c.get("people", [])]), f"{c['id']}: qid must look like Q123"
    assert "updated" not in c or isodate(c["updated"]), f"{c['id']}: updated must be YYYY-MM-DD"
    assert all(isodate(k.get("date")) and k.get("text") for k in c.get("corrections", [])), f"{c['id']}: corrections need date and text"
    for im in c.get("images", []) + ([c["compare"]["before"], c["compare"]["after"]] if c.get("compare") else []):
        assert im.get("auth") in (None, "bansao", "phucdung", "doisau"), f"{c['id']}: bad auth {im.get('auth')}"
        assert "obj" not in im or "url" not in im["obj"] or im["obj"]["url"].startswith("https://"), f"{c['id']}: bad object url"
        assert len(im.get("alt", "").split()) <= 20, f"{c['id']}: alt text over 20 words"

if "--links" in sys.argv:
    bad = []
    for c in cards:
        lang, title = c["wiki"].split(":", 1)
        time.sleep(1)  # Wikipedia returns 429 on fast bursts
        url = f"https://{lang}.wikipedia.org/api/rest_v1/page/summary/{urllib.parse.quote(title)}"
        req = urllib.request.Request(url, headers={"User-Agent": "history-journal-check/0.1"})
        for attempt in range(3):
            try:
                with urllib.request.urlopen(req, timeout=15) as r:
                    img = "có ảnh" if json.load(r).get("thumbnail") else "không ảnh"
                    print(f"ok   {c['wiki']} ({img})")
                break
            except urllib.error.HTTPError as e:
                if e.code == 429 and attempt < 2: time.sleep(10); continue  # rate limit, not a broken link
                bad.append(c["wiki"]); print(f"FAIL {c['wiki']}: {e}"); break
            except Exception as e:
                bad.append(c["wiki"]); print(f"FAIL {c['wiki']}: {e}"); break
    for c in cards:
        for pp in c.get("people", []):  # person cards read Wikipedia's page summary
            lang, title = pp["wiki"].split(":", 1)
            time.sleep(1)
            try: urllib.request.urlopen(urllib.request.Request(f"https://{lang}.wikipedia.org/api/rest_v1/page/summary/{urllib.parse.quote(title)}", headers={"User-Agent": "history-journal-check/0.1"}), timeout=15)
            except Exception as e: bad.append(pp["wiki"]); print(f"FAIL {c['id']} person {pp['wiki']}: {e}")
    for c in cards:
        for src in c.get("sources", []) + ([{"url": c["fact_src"]}] if c.get("fact_src") else []):
            time.sleep(1)
            try:
                urllib.request.urlopen(urllib.request.Request(src["url"], headers={"User-Agent": "history-journal-check/0.1"}), timeout=15)
            except urllib.error.HTTPError as e:
                if e.code != 429: bad.append(src["url"]); print(f"FAIL {c['id']} source {src['url']}: {e}")
            except Exception as e:
                bad.append(src["url"]); print(f"FAIL {c['id']} source {src['url']}: {e}")
    assert not bad, f"{len(bad)} links broken"

print(f"{len(cards)} cards ok")
