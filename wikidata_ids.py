"""Add Wikidata ids ("qid") to every card and person, read from the Wikipedia page each one already links (wiki: "vi:Title").
The id ties a story to the same thing in museum and library catalogues (linked open data). Run after adding cards:

    python3 wikidata_ids.py   # run again if it lists some as missing: a big batch sometimes comes back short
"""
import json, time, urllib.parse, urllib.request

UA = {"User-Agent": "NhatKyThamHiem-wikidata/0.1 (https://github.com/johnny163412/nhat-ky-tham-hiem)"}
cards = json.load(open("cards.json", encoding="utf-8"))
items = [x for c in cards for x in [c, *c.get("people", [])] if "qid" not in x]
by_lang = {}
for x in items:
    lang, title = x["wiki"].split(":", 1)
    by_lang.setdefault(lang, {}).setdefault(title.replace("_", " "), []).append(x)

for lang, titles in by_lang.items():
    names = list(titles)
    for i in range(0, len(names), 40):
        q = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "pageprops", "ppprop": "wikibase_item",
                                    "redirects": 1, "titles": "|".join(names[i:i + 40])})
        d = json.load(urllib.request.urlopen(urllib.request.Request(f"https://{lang}.wikipedia.org/w/api.php?" + q, headers=UA), timeout=30))["query"]
        back = {}  # final title -> title we asked for, through normalization and redirects
        for step in d.get("normalized", []) + d.get("redirects", []):
            back[step["to"]] = back.get(step["from"], step["from"])
        for p in d["pages"].values():
            qid = p.get("pageprops", {}).get("wikibase_item")
            for x in titles.get(back.get(p["title"], p["title"]), []) if qid else []:
                x["qid"] = qid
        time.sleep(1)

json.dump(cards, open("cards.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)
missing = [x["wiki"] for c in cards for x in [c, *c.get("people", [])] if "qid" not in x]
print(f"{len(items) - len(missing)} ids added, missing: {missing}")
