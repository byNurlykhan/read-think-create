"""Creates the two original sample EPUB books bundled with the PWA."""

from __future__ import annotations

import html
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "books"
OUT.mkdir(parents=True, exist_ok=True)


def chapter(title: str, paragraphs: list[str], class_name: str | None = None) -> str:
    if class_name == "poem":
        body = f'<div class="poem">{html.escape(paragraphs[0])}</div>'
    elif class_name == "note":
        body = '<div class="note">' + "".join(f"<p>{html.escape(p)}</p>" for p in paragraphs) + "</div>"
    else:
        body = "\n".join(f"<p>{html.escape(p)}</p>" for p in paragraphs)
    return f"""<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="kk" lang="kk">
<head><meta charset="utf-8"/><title>{html.escape(title)}</title>
<link rel="stylesheet" type="text/css" href="../style.css"/></head>
<body><h1>{html.escape(title)}</h1>{body}</body></html>
"""


def cover(title: str, author: str, subtitle: str, color_a: str, color_b: str) -> str:
    return f"""<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="kk" lang="kk">
<head><meta charset="utf-8"/><title>{html.escape(title)}</title>
<style>
html,body{{margin:0;padding:0;height:100%;font-family:Georgia,'Times New Roman',serif;}}
.cover{{box-sizing:border-box;min-height:100vh;padding:9% 8%;display:flex;flex-direction:column;justify-content:space-between;
background:linear-gradient(145deg,{color_a},{color_b});color:#fff;}}
.label{{font-size:.85em;letter-spacing:.16em;text-transform:uppercase;opacity:.82;}}
.title{{font-size:2.5em;line-height:1.18;margin:.3em 0;font-weight:700;}}
.subtitle{{font-size:1.1em;opacity:.9;margin-top:.4em;}}
.author{{font-size:1.15em;border-top:1px solid rgba(255,255,255,.45);padding-top:.8em;}}
.star{{font-size:2em;margin-bottom:.2em;}}
</style></head>
<body><div class="cover">
<div><div class="star">✦</div><div class="label">READ – THINK – CREATE</div></div>
<div><div class="title">{html.escape(title)}</div><div class="subtitle">{html.escape(subtitle)}</div></div>
<div class="author">{html.escape(author)}</div>
</div></body></html>
"""


STYLE = """
@charset "utf-8";
body { margin: 0; padding: 4% 6%; line-height: 1.75; font-family: Georgia, 'Times New Roman', serif; font-size: 1.05em; }
h1 { font-family: 'Trebuchet MS', Arial, sans-serif; line-height: 1.25; margin: .2em 0 1.1em; color: #2F54EB; }
p { margin: 0 0 1em; text-align: justify; }
.poem { text-align: left; white-space: pre-line; line-height: 2; font-size: 1.12em; }
.note { background: #F2F4FF; border-left: 4px solid #F5A524; padding: 1em 1.2em; border-radius: 12px; }
.poem-title { text-align: center; font-weight: bold; font-size: 1.2em; margin-bottom: 1.2em; }
"""


def make_epub(
    filename: str,
    title: str,
    author: str,
    genre: str,
    description: str,
    pages: int,
    chapters: list[tuple[str, list[str], str | None]],
    cover_colors: tuple[str, str],
    subtitle: str,
) -> None:
    book_id = f"urn:uuid:read-create-{filename.replace('.epub', '')}"
    path = OUT / filename

    manifest_items: list[str] = []
    spine_items: list[str] = []
    nav_items: list[str] = []
    files: dict[str, str] = {}

    files["OEBPS/style.css"] = STYLE
    files["OEBPS/cover.xhtml"] = cover(title, author, subtitle, *cover_colors)
    manifest_items.append('<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>')
    spine_items.append('<itemref idref="cover"/>')
    nav_items.append('<li><a href="cover.xhtml">Мұқаба</a></li>')

    for index, (chapter_title, paragraphs, class_name) in enumerate(chapters, start=1):
        chapter_file = f"text/ch{index}.xhtml"
        files[f"OEBPS/{chapter_file}"] = chapter(chapter_title, paragraphs, class_name)
        manifest_items.append(
            f'<item id="ch{index}" href="{chapter_file}" media-type="application/xhtml+xml"/>'
        )
        spine_items.append(f'<itemref idref="ch{index}"/>')
        nav_items.append(f'<li><a href="{chapter_file}">{html.escape(chapter_title)}</a></li>')

    files["OEBPS/nav.xhtml"] = f"""<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="kk" lang="kk">
<head><meta charset="utf-8"/><title>Мазмұны</title></head>
<body><nav epub:type="toc" id="toc"><h1>Мазмұны</h1><ol>{''.join(nav_items)}</ol></nav></body></html>
"""

    files["OEBPS/content.opf"] = f"""<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="kk">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="bookid">{book_id}</dc:identifier>
<dc:title>{html.escape(title)}</dc:title>
<dc:creator>{html.escape(author)}</dc:creator>
<dc:language>kk</dc:language>
<dc:description>{html.escape(description)}</dc:description>
<dc:subject>{html.escape(genre)}</dc:subject>
<meta property="dcterms:modified">2026-01-01T00:00:00Z</meta>
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="css" href="style.css" media-type="text/css"/>
{''.join(manifest_items)}
</manifest>
<spine>{''.join(spine_items)}</spine>
</package>
"""

    files["META-INF/container.xml"] = """<?xml version="1.0" encoding="utf-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>
"""

    with zipfile.ZipFile(path, "w") as epub:
        epub.writestr("mimetype", "application/epub+zip", compress_type=zipfile.ZIP_STORED)
        for name, content in files.items():
            epub.writestr(name, content.encode("utf-8"), compress_type=zipfile.ZIP_DEFLATED)

    print(f"created {path.name} ({pages} pages, {genre})")


fairy_tale = [
    (
        "Кітапхананың сыры",
        [
            "Мектептің ескі кітапханасында әр сөреде ұйықтап жатқан кітаптар тұратын. Айгүл сол жерге жиі келетін. Ол кітаптардың мұқабасын сипап, иісін иіскеп, өзіне бейтаныс әлемдерге саяхат жасағанды ұнататын.",
            "Бір күні сөренің ең тереңінде көк түсті, алтын жұлдызбен безелген жұқа кітапты байқады. Оның беттерін ашқанда, кітаптың ішінен күмістей жылтыраған шаң ұшып шықты. Бір сәтте кітапхананың төбесі жұлдызды аспанға айналып кетті.",
            "— Сен мені таптың, — деді кітап сыбырлап. — Менің атым — Жұлдызды кітапхана. Мені тек шын жүректен оқитын бала ғана аша алады.",
            "Айгүл таңырқап, кітаптың бетін парақтады. Алғашқы бетте: «Егер батыл болсаң, келесі бетті аш», — деп жазылыпты.",
        ],
        None,
    ),
    (
        "Жұлдызды есік",
        [
            "Айгүл келесі бетті ашты. Кенет алдында жарқыраған есік пайда болды. Есіктің ар жағынан түрлі-түсті шамдар мен желбіреген жалаулар көрінді. Ол бір қадам аттап, ертегілер еліне кірді.",
            "Оны ақ халат киген, көзілдірігі үлкен үкі қарсы алды. Үкінің аты — Дана. Ол Айгүлге ертегілер елінде бір қайғы бар екенін айтты: осы елдегі сөздер бір-бірлеп ұшып кетіп жатыр екен.",
            "— Сөздер ұшса, ертегілер де жоғалады, — деді Дана. — Оларды қайтаруға тек өз ойын анық жеткізе білетін, кітап оқыған бала ғана көмектесе алады.",
            "Айгүл қорқып қалмады. Ол қалтасынан қалам мен дәптерін алып: «Мен көмектесемін!» — деп жазды. Сол сәтте ұшып бара жатқан бір сөз қайта оралып, гүлге айналды.",
        ],
        None,
    ),
    (
        "Жоғалған сөз",
        [
            "Айгүл ертегілер елін аралап, жоғалған сөздерді іздеді. Ол жолда кездескен әр кейіпкермен сөйлесті: қу түлкіге «жақсылық» деген сөзді, батыр балаға «батырлық» деген сөзді қайтарып берді.",
            "Күн бата, Айгүл шаршағанын сезді. Бірақ ол әлі де бір маңызды сөзді — «үміт» деген сөзді таппай жүрді. Дана үкі оған: «Үміт — ең мықты сөз. Оны жүрекпен ізде», — деді.",
            "Айгүл көзін жұмып, өзінің ең сүйікті кітабын есіне алды. Ол кітаптың соңғы бетінде: «Ертең — жаңа бастама», — деп жазылған еді. Сол естелік оның жүрегін жылытты. Көзін ашқанда, алдында жарқырап «үміт» деген сөз тұрды.",
            "Сөз қайта оралды! Ертегілер елі қайтадан жанданып, гүлдер ашылып, құстар сайрады. Ертегі кейіпкерлері Айгүлге риза болып, оған алтын жұлдызды кішкентай белгі сыйлады.",
        ],
        None,
    ),
    (
        "Үйге оралған жол",
        [
            "Дана үкі Айгүлді жұлдызды есікке апарып: «Енді сен үйге орала аласың. Бірақ есіңде болсын: әр кітап — жаңа әлемге апаратын есік. Оны ашу үшін оқу жеткіліксіз, ойлану да керек», — деді.",
            "Айгүл басын изеп, кітапханаға қайта оралды. Сөреде бәрі бұрынғыдай еді: тыныш, жылы, кітап иісі аңқыған. Тек қана енді оның қолындағы көк кітаптың жұлдыздары бұрынғыдан да жарық жылтырап тұрды.",
            "Ол кітапты орнына қойып, жаңа бір кітапты ашты. Бұл жолы да беттерден жұлдызды шаң ұшты. Айгүл күлімсіреп, алғашқы сөзін оқи бастады.",
            "Сол күннен бастап ол күн сайын кітап оқитын болды. Өйткені ол енді білетін: әр оқылған бет — жаңа бір әлемге ашылған есік.",
        ],
        None,
    ),
    (
        "Ойлан және жаз",
        [
            "• Ертегіде Айгүл қандай қиындыққа тап болды?",
            "• Сен оның орнында болсаң, қай сөзді бірінші болып қайтарар едің?",
            "• «Үміт» деген сөз саған нені еске түсіреді? Өз сөзіңмен жаз.",
            "• Ертегінің басқаша аяқталуын ойлап көр.",
        ],
        None,
    ),
]

poem_lines = [
    "Кел, балалар, оқылық!",
    "Оқығанды көңілге",
    "Ықыласпен тоқылық!",
    "Оқысаңыз, балалар,",
    "Шамнан шырақ жағылар.",
    "Тірілген жан табылар.",
    "Іздегенге сұраған.",
    "Кел, балалар, оқылық!",
    "Оқығанды көңілге",
    "Ықыласпен тоқылық!",
]

poem_chapters: list[tuple[str, list[str], str | None]] = [
    (
        "Кел, балалар, оқылық!",
        ["\n".join(poem_lines)],
        "poem",
    ),
    (
        "Ойлан",
        [
            "Ақын балаларды неге оқуға шақырады?",
            "«Шамнан шырақ жағылар» деген жолды қалай түсінесің?",
            "Өзіңнің сүйікті өлеңіңнің бір шумағын жатқа айтып көр.",
        ],
        "note",
    ),
    (
        "Автор туралы",
        [
            "Ыбырай Алтынсарин (1841–1889) — қазақтың көрнекті ағартушысы, ақын, педагог және жазушы. Ол қазақ балаларына арналған тұңғыш оқулықтардың бірін жасаған, мектептер ашуға зор үлес қосқан.",
            "Оның «Кел, балалар, оқылық!» өлеңі бүгінге дейін балаларды білімге, кітап оқуға шақырып келеді.",
        ],
        "note",
    ),
]

make_epub(
    "zhuldyzdy-kitaphana.epub",
    "Жұлдызды кітапхана",
    "Оқу шеберханасы",
    "Ертегі",
    "Кітап оқудың құдіреті туралы жылы, қиялға толы ертегі.",
    12,
    fairy_tale,
    ("#2F54EB", "#5B37C9"),
    "Ертегі",
)

make_epub(
    "kel-balalar-okylyk.epub",
    "Кел, балалар, оқылық!",
    "Ыбырай Алтынсарин",
    "Өлең",
    "Қазақтың ұлы ағартушысы Ыбырай Алтынсариннің балаларға арналған өлеңі.",
    4,
    poem_chapters,
    ("#0F766E", "#0E7490"),
    "Өлең",
)
