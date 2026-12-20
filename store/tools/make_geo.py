"""Makes api's country list (geo-country.bin) from the free DB-IP "IP to Country Lite" file.
   1. Download dbip-country-lite-YYYY-MM.csv.gz from https://db-ip.com/db/download/ip-to-country-lite
   2. python3 store/tools/make_geo.py dbip-country-lite-2026-12.csv.gz geo-country.bin   (or: ... dbip-country-ipv4.csv dbip-country-ipv6.csv geo-country.bin)
   3. Upload geo-country.bin to the folder store-data (beside the orders database), NOT to public_html.
   The data is CC BY 4.0: the privacy page credits DB-IP. Only the country is kept for a visit; the address is dropped."""
import sys, gzip, ipaddress, struct
dst = sys.argv[-1]; srcs = sys.argv[1:-1]   # one or more files: the DB-IP csv(.gz), or the ipv4 and ipv6 csv from the npm package @ip-location-db/dbip-country
v4, v6 = [], []
def lines():
    for src in srcs:
        yield from (gzip.open(src, 'rt') if src.endswith('.gz') else open(src))
def merge(rs):   # neighbouring ranges in the same country become one: a much smaller file
    rs.sort(); out = []
    for a, b, c in rs:
        if out and out[-1][2] == c and out[-1][1] + 1 >= a: out[-1] = (out[-1][0], max(out[-1][1], b), c)
        else: out.append((a, b, c))
    return out
for line in lines():
    a, b, c = line.strip().split(',')[:3]; c = c.strip('"').upper()
    if len(c) != 2 or not c.isalpha() or c == 'ZZ': continue
    a, b = ipaddress.ip_address(a.strip('"')), ipaddress.ip_address(b.strip('"'))
    if a.version == 4: v4.append((int(a), int(b), c))
    else: v6.append((int(a) >> 64, int(b) >> 64, c))   # a /64 is one home or one phone: enough to tell the country
v4 = merge(v4); v6 = merge(v6)
with open(dst, 'wb') as f:
    f.write(b'GEO1' + struct.pack('>II', len(v4), len(v6)))
    for a, b, c in v4: f.write(struct.pack('>II', a, b) + c.encode())
    for a, b, c in v6: f.write(struct.pack('>QQ', a, b) + c.encode())
print(len(v4), 'IPv4 ranges,', len(v6), 'IPv6 ranges ->', dst)
