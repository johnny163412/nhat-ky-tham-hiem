"""Give every source a frozen copy, so a reader can still check it after the live page changes or disappears:
Wikipedia sources get a link to the exact revision read today, other pages the latest Internet Archive snapshot if one exists.
Each source gets "archive" (URL) and "accessed" (YYYY-MM-DD). Sources already pinned are skipped. Run after adding sources:

    python3 pin_sources.py
"""
import datetime, json, re, time, urllib.parse, urllib.request

UA = {"User-Agent": "NhatKyThamHiem-sources/0.1 (https://github.com/johnny163412/nhat-ky-tham-hiem)"}
WIKI = re.compile(r"^https://([a-z\-]+)\.wikipedia\.org/wiki/([^#?]+)")
m = WIKI.match("https://vi.wikipedia.org/wiki/Tr%E1%BA%A7n_H%C6%B0ng_%C4%90%E1%BA%A1o#a")
assert m and m[1] == "vi" and urllib.parse.unquote(m[2]) == "Trần_Hưng_Đạo"
get = lambda u: json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30))
today = datetime.date.today().isoformat()

cards = json.load(open("cards.json", encoding="utf-8"))
todo = [s for c in cards for s in c.get("sources", []) if "archive" not in s]
wiki = {}
for s in todo:
    m = WIKI.match(s["url"])
    if m: wiki.setdefault(m[1], set()).add(urllib.parse.unquote(m[2]).replace("_", " "))
rev = {}
for lang, titles in wiki.items():
    titles = sorted(titles)
    for i in range(0, len(titles), 40):
        q = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "revisions", "rvprop": "ids", "redirects": 1,
                                    "titles": "|".join(titles[i:i + 40])})
        d = get(f"https://{lang}.wikipedia.org/w/api.php?{q}")["query"]
        back = {}  # page title -> title as asked, through normalization and redirects
        for step in d.get("normalized", []) + d.get("redirects", []): back[step["to"]] = back.get(step["from"], step["from"])
        for p in d["pages"].values():
            if "revisions" in p: rev[(lang, back.get(p["title"], p["title"]))] = p["revisions"][0]["revid"]
        time.sleep(1)

pinned = 0
for s in todo:
    m = WIKI.match(s["url"])
    if m:
        r = rev.get((m[1], urllib.parse.unquote(m[2]).replace("_", " ")))
        if r: s["archive"] = f"https://{m[1]}.wikipedia.org/w/index.php?oldid={r}"
    else:
        try:
            snap = get("https://archive.org/wayback/available?url=" + urllib.parse.quote(s["url"], safe=""))["archived_snapshots"].get("closest", {})
            if snap.get("available"): s["archive"] = snap["url"].replace("http://", "https://")
        except Exception as e:
            print("wayback failed", s["url"], e)
        time.sleep(1)
    if "archive" in s: s["accessed"] = today; pinned += 1
    else: print("no copy", s["url"])

json.dump(cards, open("cards.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print(f"{pinned} of {len(todo)} sources pinned")
