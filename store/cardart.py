"""Flat 2D drawings for the system cards: one calm picture per kind of business, all in the site's own greens with two warm accents.
Each is a 400 x 220 SVG with no text in it, so it stays clear at any size and in both light and dark mode."""

G, D, L, M, W = '#1B7A62', '#0F3D33', '#CFE6DA', '#E4F0E8', '#FFFFFF'     # green, deep green, mint, panel, white
Y, R, Y2 = '#F2B84B', '#E8786B', '#E0A22E'                                  # amber, coral, deeper amber


def _wrap(body, label, ground=True):
    return (f'<svg class="sc-svg" viewBox="0 0 400 220" role="img" aria-label="{label}" xmlns="http://www.w3.org/2000/svg">'
            f'<rect width="400" height="220" fill="{M}"/><circle cx="60" cy="52" r="52" fill="#D6EADF"/><circle cx="352" cy="176" r="62" fill="#D6EADF"/>'
            f'{"<rect y=\"186\" width=\"400\" height=\"34\" fill=\"#CFE5D9\"/>" if ground else ""}{body}</svg>')


def trading():
    x0, w, n = 105, 190, 7; sw = w / n; aw = ''
    for i in range(n):
        c = G if i % 2 == 0 else W; x = x0 + i * sw
        aw += f'<path d="M{x:.1f} 62h{sw:.1f}v30a{sw / 2:.1f} {sw / 2:.1f} 0 0 1-{sw:.1f} 0z" fill="{c}"/>'
    shelf = lambda x: (f'<rect x="{x}" y="116" width="54" height="48" rx="5" fill="{L}"/><path d="M{x + 4} 140h46" stroke="{W}" stroke-width="3"/>'
                       f'<rect x="{x + 7}" y="126" width="12" height="14" rx="2" fill="{Y}"/><rect x="{x + 22}" y="122" width="12" height="18" rx="2" fill="{R}"/><rect x="{x + 37}" y="128" width="10" height="12" rx="2" fill="{G}"/>'
                       f'<rect x="{x + 7}" y="148" width="14" height="16" rx="2" fill="{G}"/><rect x="{x + 25}" y="152" width="12" height="12" rx="2" fill="{Y}"/><rect x="{x + 40}" y="146" width="8" height="18" rx="2" fill="{R}"/>')
    body = (f'<rect x="105" y="88" width="190" height="98" rx="6" fill="{W}"/>{aw}<rect x="99" y="54" width="202" height="11" rx="4" fill="{D}"/>'
            f'{shelf(120)}{shelf(226)}<rect x="188" y="124" width="34" height="62" rx="3" fill="{G}"/><circle cx="214" cy="158" r="2.6" fill="{Y}"/>'
            f'<rect x="50" y="150" width="34" height="36" rx="3" fill="{Y}"/><rect x="58" y="164" width="18" height="4" fill="{Y2}"/><rect x="62" y="124" width="30" height="28" rx="3" fill="{R}"/>'
            f'<path d="M318 140h12l8 28h34l6-22h-44" fill="none" stroke="{D}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="344" cy="178" r="5" fill="{D}"/><circle cx="366" cy="178" r="5" fill="{D}"/>'
            f'<rect x="338" y="150" width="30" height="14" rx="3" fill="{Y}"/>')
    return _wrap(body, 'A shop front with an awning, shelves of goods and a shopping cart')


def production():
    roof = f'M90 100V66L135 100V66L180 100V66L225 100V66L270 100H310V186H90z'
    wins = ''.join(f'<rect x="{x}" y="122" width="26" height="22" rx="3" fill="{L}"/>' for x in (106, 142, 178, 252))
    body = (f'<rect x="278" y="34" width="22" height="70" rx="3" fill="{D}"/><circle cx="289" cy="26" r="10" fill="{W}"/><circle cx="304" cy="14" r="7" fill="{W}"/><circle cx="318" cy="6" r="5" fill="{W}"/>'
            f'<path d="{roof}" fill="{W}"/><path d="M90 100V66L135 100zM135 100V66L180 100zM180 100V66L225 100zM225 100V66L270 100z" fill="{G}"/>{wins}'
            f'<rect x="214" y="132" width="40" height="54" rx="3" fill="{G}"/><path d="M214 146h40M214 160h40M214 174h40" stroke="{D}" stroke-width="2" opacity=".5"/>'
            f'<circle cx="52" cy="138" r="27" fill="none" stroke="{Y}" stroke-width="9" stroke-dasharray="8.4 8.4"/><circle cx="52" cy="138" r="21" fill="{Y}"/><circle cx="52" cy="138" r="8" fill="{M}"/>'
            f'<rect x="322" y="166" width="72" height="10" rx="5" fill="{D}"/><circle cx="334" cy="181" r="5" fill="{D}"/><circle cx="382" cy="181" r="5" fill="{D}"/>'
            f'<rect x="332" y="146" width="22" height="20" rx="3" fill="{Y}"/><rect x="360" y="150" width="20" height="16" rx="3" fill="{R}"/>')
    return _wrap(body, 'A factory with a chimney, a gear and a conveyor belt carrying boxes')


def projects():
    lattice = 'M120 60l10 14-10 14 10 14-10 14 10 14-10 14 10 14' ; floors = ''.join(f'<path d="M262 {y}h82" stroke="{L}" stroke-width="3"/>' for y in (126, 150))
    wins = ''.join(f'<rect x="{x}" y="{y}" width="14" height="14" rx="2" fill="{L}"/>' for x in (270, 296, 322) for y in (136, 160))
    body = (f'<rect x="262" y="108" width="82" height="78" fill="{W}"/><path d="M262 108h82" stroke="{D}" stroke-width="4"/>{floors}{wins}'
            f'<path d="M258 108v-18m92 18v-18" stroke="{D}" stroke-width="3" stroke-dasharray="3 4"/>'
            f'<rect x="112" y="40" width="10" height="146" fill="{Y}"/><path d="{lattice}" transform="translate(-4 0)" fill="none" stroke="{D}" stroke-width="2.5"/>'
            f'<rect x="60" y="34" width="200" height="9" rx="2" fill="{Y}"/><rect x="60" y="43" width="40" height="14" fill="{D}"/><path d="M117 22l-28 12h56z" fill="{Y2}"/>'
            f'<path d="M232 43v52" stroke="{D}" stroke-width="2.5"/><rect x="205" y="95" width="54" height="9" rx="2" fill="{R}"/><path d="M215 95l17-22 17 22" fill="none" stroke="{D}" stroke-width="2"/>'
            f'<path d="M30 180a30 28 0 0 1 60 0z" fill="{Y}" transform="translate(0 0)"/><rect x="24" y="176" width="72" height="9" rx="4.5" fill="{Y2}"/><rect x="56" y="154" width="8" height="24" rx="2" fill="{Y2}"/>')
    return _wrap(body, 'A tower crane lifting a beam onto a building under construction, with a hard hat')


def services():
    bars = ''.join(f'<rect x="{x}" y="{140 - h}" width="18" height="{h}" rx="3" fill="{c}"/>' for x, h, c in ((148, 28, L), (172, 44, G), (196, 34, G), (220, 58, Y)))
    ticks = ''.join(f'<path d="M70 {y}v5" stroke="{D}" stroke-width="3" stroke-linecap="round" transform="rotate({a} 70 106)"/>' for y, a in ((78, 0), (78, 90), (78, 180), (78, 270)))
    body = (f'<rect x="130" y="58" width="140" height="96" rx="9" fill="{D}"/><rect x="139" y="67" width="122" height="78" rx="4" fill="{W}"/>{bars}<path d="M146 142h108" stroke="{L}" stroke-width="3"/>'
            f'<path d="M112 154h176l-10 18H122z" fill="{G}"/><rect x="170" y="154" width="60" height="5" rx="2.5" fill="{D}" opacity=".35"/>'
            f'<circle cx="70" cy="106" r="34" fill="{W}" stroke="{G}" stroke-width="7"/>{ticks}<path d="M70 106V86M70 106l15 9" stroke="{D}" stroke-width="4" stroke-linecap="round"/><circle cx="70" cy="106" r="4" fill="{Y}"/>'
            f'<g transform="rotate(6 326 112)"><rect x="296" y="66" width="64" height="88" rx="7" fill="{W}"/><rect x="306" y="80" width="30" height="5" rx="2.5" fill="{G}"/><rect x="306" y="94" width="44" height="4" rx="2" fill="{L}"/><rect x="306" y="104" width="44" height="4" rx="2" fill="{L}"/><rect x="306" y="114" width="34" height="4" rx="2" fill="{L}"/>'
            f'<circle cx="340" cy="138" r="11" fill="{Y}"/><path d="M334 138l4 4 8-8" fill="none" stroke="{D}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>')
    return _wrap(body, 'A laptop showing a chart, a clock for billable time and an invoice with a tick')


def practices():
    left = ''.join(f'<rect x="120" y="{y}" width="{w}" height="4" rx="2" fill="{L}"/>' for y, w in ((86, 58), (98, 48), (110, 58), (122, 40), (134, 54), (146, 46)))
    right = ''.join(f'<rect x="213" y="{y}" width="{w}" height="4" rx="2" fill="{L}"/>' for y, w in ((86, 56), (98, 44), (110, 56), (122, 36), (134, 52), (146, 44)))
    keys = ''.join(f'<rect x="{x}" y="{y}" width="14" height="12" rx="3" fill="{c}"/>' for x, y, c in ((318, 124, W), (336, 124, W), (354, 124, Y), (318, 142, W), (336, 142, W), (354, 142, Y), (318, 160, W), (336, 160, W)))
    body = (f'<rect x="100" y="66" width="200" height="112" rx="9" fill="{G}"/><rect x="110" y="74" width="88" height="98" rx="5" fill="{W}"/><rect x="202" y="74" width="88" height="98" rx="5" fill="{W}"/>{left}{right}'
            f'<path d="M110 80v90M290 80v90" stroke="{L}" stroke-width="2"/><circle cx="258" cy="160" r="8" fill="{Y}"/><path d="M254 160l3 3 6-7" fill="none" stroke="{D}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<rect x="308" y="84" width="58" height="92" rx="8" fill="{D}"/><rect x="316" y="92" width="42" height="18" rx="3" fill="{L}"/>{keys}'
            f'<circle cx="58" cy="112" r="27" fill="{W}" fill-opacity=".7" stroke="{Y}" stroke-width="8"/><path d="M78 132l24 26" stroke="{Y2}" stroke-width="11" stroke-linecap="round"/>'
            f'<path d="M45 108h26M45 118h18" stroke="{G}" stroke-width="4" stroke-linecap="round"/>')
    return _wrap(body, 'An open ledger with a calculator and a magnifying glass')


def npo():
    hands = (f'<path d="M92 150c-20-4-34-18-34-36 0-12 9-22 21-22 9 0 15 4 21 12 6-8 12-12 21-12 12 0 21 10 21 22 0 18-14 32-34 36z" fill="{G}"/>'
             f'<path d="M113 150c-20-4-34-18-34-36" fill="none" stroke="{W}" stroke-width="3" stroke-linecap="round" opacity=".5"/>')
    bars = ''.join(f'<rect x="{x}" y="{154 - h}" width="16" height="{h}" rx="3" fill="{c}"/>' for x, h, c in ((236, 30, L), (258, 48, G), (280, 38, G), (302, 62, Y)))
    body = (f'<rect x="222" y="66" width="104" height="96" rx="9" fill="{D}"/><rect x="230" y="74" width="88" height="80" rx="4" fill="{W}"/>{bars}<path d="M234 156h80" stroke="{L}" stroke-width="3"/>'
            f'<circle cx="330" cy="62" r="20" fill="{Y}"/><path d="M322 62l6 6 11-12" fill="none" stroke="{D}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<g transform="translate(-6 8)">{hands}</g><circle cx="84" cy="70" r="9" fill="{Y}"/><circle cx="130" cy="64" r="6" fill="{Y2}" opacity=".8"/>')
    return _wrap(body, 'Open hands holding a heart beside a funds chart with a tick')


def trust():
    pillar = lambda x: f'<rect x="{x}" y="86" width="14" height="58" rx="3" fill="{G}"/><rect x="{x + 3}" y="90" width="4" height="50" rx="2" fill="{W}" fill-opacity=".25"/>'
    temple = f'<path d="M104 80l66-34 66 34z" fill="{D}"/><rect x="108" y="80" width="124" height="8" rx="2" fill="{G}"/>{pillar(118)}{pillar(144)}{pillar(170)}{pillar(196)}<rect x="104" y="146" width="132" height="12" rx="3" fill="{D}"/>'
    ledger = (f'<rect x="258" y="62" width="92" height="96" rx="10" fill="{W}"/><rect x="268" y="74" width="40" height="6" rx="3" fill="{L}"/><rect x="268" y="92" width="72" height="5" rx="2.5" fill="{L}"/><rect x="268" y="106" width="72" height="5" rx="2.5" fill="{L}"/>'
              f'<rect x="268" y="120" width="52" height="5" rx="2.5" fill="{L}"/><rect x="268" y="138" width="28" height="9" rx="4.5" fill="{Y}"/><path d="M322 142l5 5 10-11" fill="none" stroke="{G}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>')
    return _wrap(f'{temple}{ledger}<circle cx="70" cy="70" r="9" fill="{Y}"/><circle cx="372" cy="46" r="6" fill="{Y2}" opacity=".8"/>', 'A courthouse front beside a trust ledger page with a tick')


def hotel():
    house = f'<path d="M92 98l78-52 78 52v68H92z" fill="{W}"/><path d="M84 100l86-58 86 58" fill="none" stroke="{D}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>'
    wins = ''.join(f'<rect x="{x}" y="{y}" width="22" height="24" rx="4" fill="{L}"/>' for x in (112, 148, 184) for y in (108,)) + f'<rect x="156" y="134" width="28" height="32" rx="5" fill="{G}"/><circle cx="178" cy="151" r="2.5" fill="{Y}"/>'
    sign = f'<rect x="266" y="56" width="22" height="108" rx="4" fill="{D}"/><rect x="258" y="56" width="74" height="40" rx="8" fill="{G}"/><rect x="268" y="66" width="46" height="6" rx="3" fill="{W}"/><rect x="268" y="78" width="30" height="6" rx="3" fill="{W}" opacity=".6"/>'
    key = f'<circle cx="318" cy="132" r="13" fill="{Y}"/><circle cx="318" cy="132" r="5" fill="{M}"/><rect x="316" y="144" width="5" height="26" rx="2" fill="{Y}"/><rect x="321" y="158" width="9" height="4" rx="2" fill="{Y}"/>'
    return _wrap(f'{house}{wins}{sign}{key}<circle cx="64" cy="76" r="9" fill="{Y}"/>', 'A guest house with lit windows, a hotel sign and a room key')


def school():
    bld = f'<rect x="84" y="84" width="150" height="82" fill="{W}"/><path d="M76 86l83-44 83 44z" fill="{D}"/><rect x="146" y="112" width="26" height="54" rx="4" fill="{G}"/>'
    wins = ''.join(f'<rect x="{x}" y="100" width="22" height="22" rx="3" fill="{L}"/>' for x in (100, 192)) + f'<rect x="153" y="58" width="12" height="12" rx="6" fill="{Y}"/>'
    flag = f'<rect x="240" y="40" width="4" height="126" fill="{D}"/><path d="M244 42h40l-10 14 10 14h-40z" fill="{Y}"/>'
    book = f'<rect x="268" y="126" width="56" height="40" rx="5" fill="{G}"/><rect x="274" y="132" width="20" height="28" rx="2" fill="{W}"/><rect x="298" y="132" width="20" height="28" rx="2" fill="{W}"/>'
    return _wrap(f'{bld}{wins}{flag}{book}<circle cx="52" cy="70" r="9" fill="{Y}"/>', 'A school building with a flag and an open book')


def clinic():
    cross = f'<rect x="150" y="62" width="30" height="96" rx="9" fill="{G}"/><rect x="117" y="95" width="96" height="30" rx="9" fill="{G}"/><rect x="156" y="68" width="18" height="84" rx="6" fill="{W}" fill-opacity=".25"/>'
    pulse = f'<path d="M232 118h26l12-34 18 62 14-42 10 14h22" fill="none" stroke="{Y}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
    card = (f'<rect x="240" y="40" width="96" height="44" rx="8" fill="{D}"/><rect x="249" y="49" width="30" height="5" rx="2.5" fill="{L}"/><rect x="249" y="60" width="52" height="5" rx="2.5" fill="{L}" opacity=".6"/>'
            f'<circle cx="320" cy="62" r="10" fill="{Y}"/><path d="M315 62l3.5 3.5 6-7" fill="none" stroke="{D}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')
    body = f'<rect x="96" y="46" width="138" height="128" rx="14" fill="{W}"/>{cross}{card}{pulse}<circle cx="70" cy="70" r="9" fill="{Y}"/><circle cx="106" cy="36" r="6" fill="{Y2}" opacity=".8"/>'
    return _wrap(body, 'A medical cross on a clinic card with a pulse line and a claim tick')


def erp():
    cx, cy = 200, 106; pos = [(88, 56), (200, 34), (312, 56), (88, 156), (200, 178), (312, 156)]
    spokes = ''.join(f'<path d="M{cx} {cy}L{x} {y}" stroke="{G}" stroke-width="2.5" stroke-dasharray="2 6" stroke-linecap="round" opacity=".6"/>' for x, y in pos)
    glyph = [
        f'<rect x="-10" y="2" width="6" height="10" rx="1.5" fill="{G}"/><rect x="-2" y="-6" width="6" height="18" rx="1.5" fill="{Y}"/><rect x="6" y="-1" width="6" height="13" rx="1.5" fill="{G}"/>',
        f'<circle cx="0" cy="0" r="11" fill="{Y}"/><circle cx="0" cy="0" r="6" fill="none" stroke="{Y2}" stroke-width="2.5"/>',
        f'<rect x="-11" y="-8" width="22" height="18" rx="2.5" fill="{G}"/><path d="M-11 -2h22M0 -8v6" stroke="{W}" stroke-width="2.5"/>',
        f'<circle cx="-5" cy="-5" r="5" fill="{G}"/><circle cx="6" cy="-4" r="4.2" fill="{Y}"/><path d="M-12 10a7 6 0 0 1 14 0zM1 10a6 5 0 0 1 12 0z" fill="{G}"/>',
        f'<rect x="-9" y="-11" width="18" height="22" rx="3" fill="{G}"/><path d="M-5 -4h10M-5 1h10M-5 6h6" stroke="{W}" stroke-width="2.2" stroke-linecap="round"/>',
        f'<circle cx="0" cy="0" r="8" fill="none" stroke="{G}" stroke-width="6" stroke-dasharray="4.2 3.2"/><circle cx="0" cy="0" r="3.5" fill="{Y}"/>',
    ]
    tiles = ''.join(f'<g transform="translate({x} {y})"><rect x="-26" y="-24" width="52" height="48" rx="12" fill="{W}"/><g>{g}</g></g>' for (x, y), g in zip(pos, glyph))
    hub = (f'<circle cx="{cx}" cy="{cy}" r="40" fill="{W}"/><circle cx="{cx}" cy="{cy}" r="32" fill="{G}"/>'
           f'<path d="M{cx - 15} {cy - 14}h13a4 4 0 0 1 4 4v24a4 4 0 0 0-4-4h-13zM{cx + 15} {cy - 14}h-13a4 4 0 0 0-4 4v24a4 4 0 0 1 4-4h13z" fill="{W}"/>')
    return _wrap(spokes + tiles + hub, 'Six linked parts of a business around one ledger', ground=False)


def group():
    def box(x, y, w, h, fill, bar=None):
        return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="7" fill="{fill}"/>' + (f'<rect x="{x + 8}" y="{y + 9}" width="{w - 16}" height="5" rx="2.5" fill="{bar}"/><rect x="{x + 8}" y="{y + 20}" width="{(w - 16) * .6:.0f}" height="5" rx="2.5" fill="{bar}" opacity=".6"/>' if bar else '')
    lines = ''.join(f'<path d="M200 82V98M200 98H{x}M{x} 98V118" fill="none" stroke="{G}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' for x in (100, 200, 300))
    kids = ''.join(box(x - 38, 118, 76, 44, W, L) for x in (100, 200, 300))
    body = (lines + box(150, 46, 100, 40, D, L) + kids +
            f'<circle cx="322" cy="48" r="20" fill="{Y}"/><path d="M314 48l6 6 11-12" fill="none" stroke="{D}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<rect x="150" y="172" width="100" height="6" rx="3" fill="{G}"/><circle cx="84" cy="70" r="9" fill="{Y}"/><circle cx="130" cy="64" r="6" fill="{Y2}" opacity=".8"/>')
    return _wrap(body, 'A holding company above three subsidiaries, joined to one consolidated total')


ART = {'trading': trading, 'production': production, 'projects': projects, 'services': services, 'npo': npo, 'clinic': clinic, 'trust': trust, 'hotel': hotel, 'school': school, 'practices': practices, 'group': group, 'erp': erp}


def art(pid):
    return ART[pid]() if pid in ART else ''
