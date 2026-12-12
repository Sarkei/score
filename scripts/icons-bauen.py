#!/usr/bin/env python3
"""Baut alle Symbole von ScoreTab aus einer Zeichnung.

Eine Quelle, alle Ausgaben: Web (Favicon, PWA, Badge), Desktop (EXE-Symbol),
Android (Launcher, Adaptive Icon, Splash, Benachrichtigung) und das Manifest.

    python3 scripts/icons-bauen.py

Motiv: eine Strichliste — vier Striche und die Diagonale darüber, das
Universalzeichen fürs Zählen. Dieselbe Form in jeder Größe; kleine Größen
bekommen nur drei Striche und einen dickeren Strich, sonst verschmieren sie.

Farben aus `src/design/farben.css`: Petrol `--accent` auf der dunklen Fläche,
die Diagonale in `--accent-ink`. Kein Text, keine Emoji.

Das Skript ist idempotent: zweimal laufen erzeugt dieselben Bytes.
"""
from __future__ import annotations

import json
import pathlib

from PIL import Image, ImageDraw

WURZEL = pathlib.Path(__file__).resolve().parent.parent
PUBLIC = WURZEL / "public"
DESKTOP = WURZEL / "desktop"
TWA = WURZEL / "twa"
RES = TWA / "app" / "src" / "main" / "res"

# --- Marke „Anzeigetafel" ---------------------------------------------------
PETROL = (0x46, 0xB3, 0xA4)  # --accent (dunkel)
PETROL_HELL = (0xC3, 0xEA, 0xE4)  # --accent-ink (dunkel)
OBEN = (0x18, 0x34, 0x31)  # Fläche oben (leicht petrol)
UNTEN = (0x0B, 0x14, 0x16)  # --bg, Fläche unten

SS = 4  # Supersampling: 4x zeichnen, einmal sauber runterskalieren
RADIUS = 96

DICHTEN = {"mdpi": 1.0, "hdpi": 1.5, "xhdpi": 2.0, "xxhdpi": 3.0, "xxxhdpi": 4.0}


def _mische(a, b, t: float):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def flaeche(groesse: int) -> Image.Image:
    """Senkrechter Verlauf im Petrol-Grund, randlos."""
    bild = Image.new("RGB", (1, groesse))
    for y in range(groesse):
        t = y / max(1, groesse - 1)
        # leichte Beschleunigung nach unten: oben bleibt Licht stehen
        bild.putpixel((0, y), _mische(OBEN, UNTEN, t ** 0.85))
    return bild.resize((groesse, groesse), Image.BILINEAR)


def _strich(d: ImageDraw.ImageDraw, x0: float, y0: float, x1: float, y1: float,
            dicke: float, farbe) -> None:
    """Linie mit runden Enden (PIL kennt keine caps)."""
    d.line([(x0, y0), (x1, y1)], fill=farbe, width=round(dicke))
    r = dicke / 2
    for (x, y) in ((x0, y0), (x1, y1)):
        d.ellipse([x - r, y - r, x + r, y + r], fill=farbe)


def motiv(s: int, klein: bool = False, farben: bool = True) -> Image.Image:
    """Strichliste als eigene Ebene (transparent), in 512 x SS Pixeln."""
    bild = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)

    stab = (255, 255, 255) if not farben else PETROL
    quer = (255, 255, 255) if not farben else PETROL_HELL

    if klein:
        dicke = 52 * SS
        xs = [176, 256, 336]
        oben, unten = 150 * SS, 362 * SS
    else:
        dicke = 34 * SS
        xs = [150, 222, 294, 366]
        oben, unten = 138 * SS, 374 * SS

    for x in xs:
        _strich(d, x * SS, oben, x * SS, unten, dicke, stab)

    # Diagonaler Schlussstrich: von links unten nach rechts oben, quer über alle
    # Striche — sonst sieht die Liste aus wie ein Buchstabe und nicht wie fünf.
    _strich(
        d,
        min(xs) * SS - 40 * SS,
        unten - 8 * SS,
        max(xs) * SS + 46 * SS,
        oben + 4 * SS,
        dicke,
        quer,
    )
    return bild


def icon(anteil: float = 0.74, rand: bool = True, klein: bool = False) -> Image.Image:
    """Vollständiges Symbol in 512 px."""
    s = round(512 * SS)
    bild = Image.new("RGBA", (s, s), (0, 0, 0, 0))

    maske = Image.new("L", (s, s), 0)
    md = ImageDraw.Draw(maske)
    if rand:
        md.rounded_rectangle([0, 0, s - 1, s - 1], radius=RADIUS * SS, fill=255)
    else:
        md.rectangle([0, 0, s, s], fill=255)
    bild.paste(flaeche(s).convert("RGBA"), (0, 0), maske)

    if rand:
        # Lichtkante: gibt dem Symbol Tiefe, ohne bunt zu werden.
        ImageDraw.Draw(bild).rounded_rectangle(
            [5 * SS, 5 * SS, s - 5 * SS, s - 5 * SS],
            radius=(RADIUS - 4) * SS,
            outline=(255, 255, 255, 52),
            width=2 * SS,
        )

    # Motiv einpassen: `anteil` beschreibt die Kantenlänge im Quadrat.
    m = motiv(s, klein=klein)
    if anteil < 1.0:
        ziel = round(s * anteil)
        m = m.resize((ziel, ziel), Image.LANCZOS)
        versatz = (s - ziel) // 2
        ebene = Image.new("RGBA", (s, s), (0, 0, 0, 0))
        ebene.paste(m, (versatz, versatz))
        m = ebene
    bild.alpha_composite(m)
    return bild


def nur_motiv(anteil: float, klein: bool = False, weiss: bool = True) -> Image.Image:
    """Motiv ohne Fläche, optional weiß — für Badge und Benachrichtigung."""
    s = round(512 * SS)
    m = motiv(s, klein=klein, farben=not weiss)
    ziel = round(s * anteil)
    m = m.resize((ziel, ziel), Image.LANCZOS)
    ebene = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    versatz = (s - ziel) // 2
    ebene.paste(m, (versatz, versatz))
    return ebene


def speichern(bild: Image.Image, ziel: pathlib.Path, groesse: int,
              vollton=None) -> None:
    """PNG schreiben; mit `vollton` bleibt eine einfarbige Fassung einfarbig."""
    ziel.parent.mkdir(parents=True, exist_ok=True)
    klein = bild.resize((groesse, groesse), Image.LANCZOS)
    if vollton is not None:
        alpha = klein.getchannel("A")
        klein = Image.new("RGBA", (groesse, groesse), vollton + (0,))
        klein.putalpha(alpha)
    klein.save(ziel, "PNG", optimize=True)
    print(f"{ziel.relative_to(WURZEL)}  {groesse}x{groesse}")


def _f(v: float) -> str:
    return f"{v:.1f}".rstrip("0").rstrip(".")


def _hex(farbe) -> str:
    return "#%02x%02x%02x" % farbe


def svg(klein: bool = False) -> str:
    """Dieselbe Geometrie als SVG — für icon.svg und favicon.svg."""
    if klein:
        dicke, xs, oben, unten = 52, [176, 256, 336], 150, 362
    else:
        dicke, xs, oben, unten = 34, [150, 222, 294, 366], 138, 374
    rand = 34

    teile = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">',
        "  <defs>",
        '    <linearGradient id="grund" x1="0" y1="0" x2="0" y2="1">',
        f'      <stop offset="0" stop-color="{_hex(OBEN)}"/>',
        f'      <stop offset="1" stop-color="{_hex(UNTEN)}"/>',
        "    </linearGradient>",
        "  </defs>",
        '  <rect width="512" height="512" rx="96" fill="url(#grund)"/>',
        '  <g stroke-linecap="round" fill="none">',
    ]
    teile.append(
        f'    <g stroke="{_hex(PETROL)}" stroke-width="{_f(dicke)}">'
    )
    for x in xs:
        teile.append(f'      <path d="M{_f(x)} {_f(oben)}V{_f(unten)}"/>')
    teile.append("    </g>")
    x0 = min(xs) - rand
    y0 = unten - rand * 0.55
    x1 = max(xs) + rand * 0.75
    y1 = oben + 18
    teile.append(
        f'    <path d="M{_f(x0)} {_f(y0)}L{_f(x1)} {_f(y1)}" stroke="{_hex(PETROL_HELL)}" stroke-width="{_f(dicke)}"/>'
    )
    teile.append("  </g>")
    teile.append("</svg>")
    return "\n".join(teile) + "\n"


def main() -> None:
    # --- Web ---------------------------------------------------------------
    web = {
        "icon-192.png": (icon(anteil=0.76), 192),
        "icon-512.png": (icon(anteil=0.76), 512),
        "icon-maskable-192.png": (icon(anteil=0.62, rand=False), 192),
        "icon-maskable-512.png": (icon(anteil=0.62, rand=False), 512),
        "apple-touch-icon.png": (icon(anteil=0.68, rand=False), 180),
        "favicon-32.png": (icon(anteil=0.84, klein=True), 32),
        "favicon-16.png": (icon(anteil=0.88, klein=True), 16),
    }
    for name, (bild, groesse) in web.items():
        speichern(bild, PUBLIC / name, groesse)

    badge = nur_motiv(0.9, klein=True)
    for name, groesse in (("badge-96.png", 96), ("badge-24.png", 24)):
        speichern(badge, PUBLIC / name, groesse, vollton=(255, 255, 255))

    (PUBLIC / "icon.svg").write_text(svg(), encoding="utf-8")
    (PUBLIC / "favicon.svg").write_text(svg(klein=True), encoding="utf-8")
    print("public/icon.svg, public/favicon.svg")

    # --- Desktop und Store -------------------------------------------------
    speichern(icon(anteil=0.76), DESKTOP / "icon.png", 512)
    speichern(icon(anteil=0.76), TWA / "store_icon.png", 512)

    # --- Manifest ----------------------------------------------------------
    manifest = {
        "name": "ScoreTab",
        "short_name": "Score",
        "description": "Punkte in Runden zählen, Spieler und Vorlagen verwalten, Gewinner auswerten.",
        "start_url": "/",
        "scope": "/",
        "display": "standalone",
        "orientation": "portrait",
        "background_color": _hex(UNTEN),
        "theme_color": _hex(UNTEN),
        "lang": "de",
        "categories": ["games", "utilities"],
        "icons": [
            {"src": "/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": "/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
            {"src": "/icon-maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable"},
            {"src": "/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
            {"src": "/apple-touch-icon.png", "sizes": "180x180", "type": "image/png"},
        ],
    }
    (PUBLIC / "manifest.webmanifest").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print("public/manifest.webmanifest")

    # --- Android -----------------------------------------------------------
    rund = icon(anteil=0.76)
    randlos = icon(anteil=0.62, rand=False)
    vordergrund = nur_motiv(0.62, weiss=False)
    einfarbig = nur_motiv(0.62)
    benachrichtigung = nur_motiv(0.9, klein=True)
    splash = icon(anteil=0.74)
    grund = flaeche(round(512 * SS)).convert("RGBA")

    for dichte, faktor in DICHTEN.items():
        speichern(rund, RES / f"mipmap-{dichte}" / "ic_launcher.png", round(48 * faktor))
        speichern(randlos, RES / f"mipmap-{dichte}" / "ic_maskable.png", round(48 * faktor))
        speichern(vordergrund, RES / f"mipmap-{dichte}" / "ic_foreground.png",
                  round(108 * faktor))
        speichern(einfarbig, RES / f"mipmap-{dichte}" / "ic_monochrome.png",
                  round(108 * faktor), vollton=(255, 255, 255))
        speichern(grund, RES / f"mipmap-{dichte}" / "ic_background.png", round(108 * faktor))
        speichern(splash, RES / f"drawable-{dichte}" / "splash.png", round(300 * faktor))
        speichern(benachrichtigung, RES / f"drawable-{dichte}" / "ic_notification_icon.png",
                  round(24 * faktor), vollton=(255, 255, 255))

    adaptive = [
        '<?xml version="1.0" encoding="utf-8"?>',
        "<!-- Drei Ebenen aus scripts/icons-bauen.py: Grund, Vordergrund, einfarbig. -->",
        '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">',
        '    <background android:drawable="@mipmap/ic_background" />',
        '    <foreground android:drawable="@mipmap/ic_foreground" />',
        '    <monochrome android:drawable="@mipmap/ic_monochrome" />',
        "</adaptive-icon>",
    ]
    ziel = RES / "mipmap-anydpi-v26" / "ic_launcher.xml"
    ziel.parent.mkdir(parents=True, exist_ok=True)
    ziel.write_text("\n".join(adaptive) + "\n", encoding="utf-8")
    print(f"{ziel.relative_to(WURZEL)}")

    farben = [
        '<?xml version="1.0" encoding="utf-8"?>',
        "<resources>",
        f'    <color name="shortcut_background">{_hex(UNTEN)}</color>',
        f'    <color name="ic_launcher_background">{_hex(OBEN)}</color>',
        "</resources>",
    ]
    ziel = RES / "values" / "colors.xml"
    ziel.parent.mkdir(parents=True, exist_ok=True)
    ziel.write_text("\n".join(farben) + "\n", encoding="utf-8")
    print(f"{ziel.relative_to(WURZEL)}")

    # --- TWA-Manifest: Farben an die Palette ziehen ------------------------
    manifest_pfad = TWA / "twa-manifest.json"
    daten = json.loads(manifest_pfad.read_text(encoding="utf-8"))
    for schluessel in ("themeColor", "themeColorDark", "navigationColor",
                       "navigationColorDark", "backgroundColor"):
        daten[schluessel] = _hex(UNTEN)
    manifest_pfad.write_text(json.dumps(daten, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("twa/twa-manifest.json")

    print("Symbole gebaut")


if __name__ == "__main__":
    main()
