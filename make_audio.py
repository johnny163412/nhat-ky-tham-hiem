"""Record every story with the macOS Vietnamese voice "Linh" (audio/<id>.m4a) and the time each sentence starts and ends
(audio/<id>.json), so the app can play it on devices without a Vietnamese voice and still highlight the sentence being read.
macOS only (uses `say` and `afconvert`). Run after editing a story; unchanged stories are skipped:

    python3 make_audio.py            # or: python3 make_audio.py pompeii vay-tyre
"""
import array, concurrent.futures, json, os, re, subprocess, sys, tempfile, wave

RATE = 22050
GAP = {"sentence": 0.25, "part": 0.6}  # seconds of silence after a sentence, and after a paragraph or heading
# Same split as sentences() in app.js, on the same text the app reads: teaser, then each paragraph or heading without [n] marks.
SENT = re.compile(r"\S.*?(?:[.!?…]+[\"”’»)]*(?=\s|$)|$)", re.S)
assert [m.group() for m in SENT.finditer("Dài 1.700 m. Hết!")] == ["Dài 1.700 m.", "Hết!"]


def parts(c):
    return [c["teaser"]] + [p[3:] if p.startswith("## ") else re.sub(r" ?\[\d+\]", "", p) for p in c["story"]]


def speak(text):
    with tempfile.TemporaryDirectory() as d:
        open(f"{d}/t.txt", "w", encoding="utf-8").write(text)
        subprocess.run(["say", "-v", "Linh", "-f", f"{d}/t.txt", "-o", f"{d}/t.wav", f"--data-format=LEI16@{RATE}"], check=True)
        with wave.open(f"{d}/t.wav") as w:
            assert w.getframerate() == RATE and w.getnchannels() == 1
            return w.readframes(w.getnframes())


def whole(sents):
    """One `say` call for the whole story (each call costs ~2 s to start), cut back into sentences at long inserted silences.
    Returns None when the cuts do not match the sentences, e.g. a pause inside a sentence ran as long as the marker."""
    pcm, win = array.array("h", speak(" [[slnc 1200]] ".join(sents))), RATE // 100
    quiet = [max(map(abs, pcm[i:i + win]), default=0) < 300 for i in range(0, len(pcm), win)]
    runs, st = [], None
    for k, q in enumerate(quiet + [False]):
        if q and st is None: st = k
        if not q and st is not None:
            if (k - st) * win >= RATE * 0.9 and st and k < len(quiet): runs.append((st * win, k * win))
            st = None
    if len(runs) != len(sents) - 1: return None
    cuts = [0] + [x for r in runs for x in r] + [len(pcm)]
    return [pcm[cuts[2 * k]:cuts[2 * k + 1]].tobytes() for k in range(len(sents))]


def record(c, pool):
    plan = [(s, k == len(ss) - 1) for t in parts(c) for ss in [[m.group() for m in SENT.finditer(t)]] for k, s in enumerate(ss)]
    out, info = f"audio/{c['id']}.m4a", f"audio/{c['id']}.json"
    if os.path.exists(out) and os.path.exists(info) and [s[0] for s in json.load(open(info, encoding="utf-8"))["s"]] == [s for s, _ in plan]:
        return f"{c['id']}: unchanged"
    clips = whole([s for s, _ in plan]) or list(pool.map(speak, [s for s, _ in plan]))
    pcm, times, pos = bytearray(), [], 0
    for (s, last), frames in zip(plan, clips):
        pcm += frames
        times.append([s, round(pos / RATE / 2, 2), round((pos + len(frames)) / RATE / 2, 2)])
        pcm += bytes(2 * int(RATE * GAP["part" if last else "sentence"]))
        pos = len(pcm)
    with tempfile.TemporaryDirectory() as d:
        with wave.open(f"{d}/all.wav", "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(bytes(pcm))
        subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "24000", f"{d}/all.wav", out], check=True)
    json.dump({"s": times}, open(info, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    return f"{c['id']}: {len(times)} sentences, {pos / RATE / 2 / 60:.1f} min"


os.makedirs("audio", exist_ok=True)
cards = [c for c in json.load(open("cards.json", encoding="utf-8")) if not sys.argv[1:] or c["id"] in sys.argv[1:]]
with concurrent.futures.ThreadPoolExecutor(24) as pool:
    for c in cards:
        print(record(c, pool), flush=True)
