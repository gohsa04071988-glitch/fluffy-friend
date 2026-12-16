# -*- coding: utf-8 -*-
"""Качает музыку домика в audio/ с живым прогрессом.
Порядок на слот: прямые кандидаты -> Wikimedia Commons -> Internet Archive.
Хост, который не ответил, выключается на весь прогон: не тратим минуты.
Уже скачанное пропускает. Пишет audio/manifest.json с источниками.
Запусти: python fetch_audio.py
"""
import os, json, urllib.request, urllib.parse

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) DomikChudes/1.0"}
BASE = "https://incompetech.com/music/royalty-free/mp3-royaltyfree/"
COMMONS_API = ("https://commons.wikimedia.org/w/api.php?action=query&generator=search"
               "&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url|mime|size&format=json&gsrsearch=")
ARCH_SEARCH = "https://archive.org/advancedsearch.php?fl[]=identifier&rows=8&output=json&q="
ARCH_META = "https://archive.org/metadata/"

DEAD = {}          # host -> True, если не ответил в этом прогоне
MANIFEST = {}

SLOTS = {
    "kitchen.mp3": dict(direct=[BASE + "Wholesome.mp3", BASE + "Carefree.mp3"],
                        commons="filetype:audio acoustic guitar calm",
                        arch="title:(happy ukulele) AND mediatype:audio"),
    "play.mp3":    dict(direct=[BASE + "Monkeys%20Spinning%20Monkeys.mp3"],
                        commons="filetype:audio chiptune happy",
                        arch="title:(happy upbeat) AND mediatype:audio"),
    "bath.mp3":    dict(direct=[BASE + "Fluffing%20a%20Duck.mp3"],
                        commons="filetype:audio water drops",
                        arch="title:(calm piano water) AND mediatype:audio"),
    "garden.mp3":  dict(direct=[],
                        commons="filetype:audio grieg morning mood",
                        arch="title:(morning mood grieg) AND mediatype:audio"),
    "birds.mp3":   dict(direct=[], commons="filetype:audio birds chirping morning",
                        arch="title:(bird song morning) AND mediatype:audio"),
    "lull-1.mp3":  dict(direct=[BASE + "Gymnopedie%20No%201.mp3"],
                        commons="filetype:audio gymnopedie satie",
                        arch="title:(gymnopedie satie) AND mediatype:audio"),
    "lull-2.mp3":  dict(direct=[], commons="filetype:audio kinderszenen schumann",
                        arch="title:(kinderszenen schumann) AND mediatype:audio"),
    "lull-3.mp3":  dict(direct=[], commons="filetype:audio wiegenlied brahms",
                        arch="title:(wiegenlied brahms lullaby) AND mediatype:audio"),
    "purr.mp3":    dict(direct=[], commons="filetype:audio cat purring", arch="title:(cat purr) AND mediatype:audio"),
    "meow.mp3":    dict(direct=[], commons="filetype:audio cat meow", arch="title:(cat meow) AND mediatype:audio"),
    "pop.mp3":     dict(direct=[], commons="filetype:audio bubble pop", arch="title:(bubble pop) AND mediatype:audio"),
    "splash.mp3":  dict(direct=[], commons="filetype:audio water splash", arch="title:(water splash) AND mediatype:audio"),
    "bell.mp3":    dict(direct=[], commons="filetype:audio hand bell ring", arch="title:(hand bell) AND mediatype:audio"),
}


def log(*a):
    print(*a, flush=True)


def host_of(u):
    return urllib.parse.urlsplit(u).netloc


def get(url, timeout):
    h = host_of(url)
    if DEAD.get(h):
        raise IOError("host skipped")
    try:
        req = urllib.request.Request(url, headers=UA)
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read()
    except Exception as e:
        if isinstance(e, (urllib.error.URLError, TimeoutError, OSError)) and not isinstance(e, urllib.error.HTTPError):
            if not DEAD.get(h):
                DEAD[h] = True
                log("     хост", h, "не отвечает — выключаю его до конца прогона")
        raise


def good(b):
    return len(b) > 40000


def save(name, blob, src):
    with open(os.path.join("audio", name), "wb") as f:
        f.write(blob)
    MANIFEST[name] = {"source": src, "bytes": len(blob)}
    log("   +", name, "<-", urllib.parse.unquote(src)[:95], "(%.1f MB)" % (len(blob) / 1e6))


def try_direct(name, urls):
    for u in urls:
        if DEAD.get(host_of(u)):
            continue
        try:
            log("   прямой:", urllib.parse.unquote(u.split("/")[-1]))
            b = get(u, 6)
            if good(b):
                save(name, b, u)
                return True
        except Exception:
            continue
    return False


def try_commons(name, terms):
    try:
        log("   Commons:", terms)
        data = json.loads(get(COMMONS_API + urllib.parse.quote(terms), 12).decode("utf-8", "replace"))
        pages = (data.get("query") or {}).get("pages") or {}
        cands = []
        for p in pages.values():
            ii = (p.get("imageinfo") or [{}])[0]
            url, mime, size = ii.get("url", ""), ii.get("mime", ""), ii.get("size", 0)
            if mime.startswith("audio") and 40000 < size < 9000000 and url.lower().endswith((".ogg", ".mp3", ".wav")):
                cands.append((size, url))
        cands.sort()
        for size, url in cands[:3]:
            try:
                b = get(url, 20)
                if good(b):
                    save(name, b, url)
                    return True
            except Exception:
                continue
        log("     Commons: подходящих нет")
    except Exception:
        log("     Commons: недоступен или пусто")
    return False


def try_archive(name, q):
    try:
        log("   Archive:", q)
        data = json.loads(get(ARCH_SEARCH + urllib.parse.quote(q), 15).decode("utf-8", "replace"))
        docs = (data.get("response") or {}).get("docs") or []
        for d in docs[:5]:
            ident = d.get("identifier")
            if not ident:
                continue
            try:
                meta = json.loads(get(ARCH_META + ident, 15).decode("utf-8", "replace"))
            except Exception:
                continue
            picks = [f for f in (meta.get("files") or [])
                     if f.get("name", "").lower().endswith((".mp3", ".ogg"))
                     and 40000 < int(f.get("size") or 0) < 12000000]
            picks.sort(key=lambda f: int(f.get("size") or 0))
            for f in picks[:3]:
                url = "https://archive.org/download/" + ident + "/" + urllib.parse.quote(f["name"])
                try:
                    b = get(url, 25)
                    if good(b):
                        save(name, b, url)
                        return True
                except Exception:
                    continue
        log("     Archive: подходящих нет")
    except Exception:
        log("     Archive: недоступен")
    return False


os.makedirs("audio", exist_ok=True)
mf = os.path.join("audio", "manifest.json")
if os.path.exists(mf):
    try:
        MANIFEST = json.load(open(mf, encoding="utf-8"))
    except Exception:
        MANIFEST = {}

ok, fail = [], []
for name, spec in SLOTS.items():
    log("[" + name + "]")
    p = os.path.join("audio", name)
    if os.path.exists(p) and os.path.getsize(p) > 40000:
        log("   уже есть, пропускаю")
        ok.append(name)
        continue
    if try_direct(name, spec["direct"]) or try_commons(name, spec["commons"]) or try_archive(name, spec["arch"]):
        ok.append(name)
    else:
        fail.append(name)
        log("   - не найдено: комната будет на тихой синтез-петле")

with open(mf, "w", encoding="utf-8") as f:
    json.dump(MANIFEST, f, ensure_ascii=False, indent=1)

log("")
log("ЛЕГЛО (%d): %s" % (len(ok), ", ".join(ok) or "—"))
log("НЕ НАШЛОСЬ (%d): %s" % (len(fail), ", ".join(fail) or "—"))
log("Манифест источников: audio/manifest.json")
log("Закоммить audio/ целиком — музыка будет играть и офлайн.")