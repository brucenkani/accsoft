"""Tell Bing and other IndexNow search engines which pages changed.
Usage: python3 store/indexnow.py [url ...]   (no urls = every address in the live sitemap)"""
import sys, json, re, urllib.request
HOST, KEY = 'accsoft.store', '6f42035611c45b85c65bffa85d0b086e'
def sitemap():
    t = urllib.request.urlopen(f'https://{HOST}/sitemap.xml', timeout=30).read().decode()
    return re.findall(r'<loc>([^<]+)</loc>', t)
urls = sys.argv[1:] or sitemap()
body = json.dumps({'host': HOST, 'key': KEY, 'keyLocation': f'https://{HOST}/{KEY}.txt', 'urlList': urls}).encode()
r = urllib.request.urlopen(urllib.request.Request('https://api.indexnow.org/IndexNow', body, {'Content-Type': 'application/json; charset=utf-8'}), timeout=30)
print(r.status, len(urls), 'urls sent')
