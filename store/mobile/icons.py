"""Writes the Android launcher icons (the store's mark) into android/app/src/main/res. Run in store/mobile after `npx cap add android`."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from build_desktop import icon_png
R = 'android/app/src/main/res'
for d, s in (('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)):
    os.makedirs(os.path.join(R, 'mipmap-' + d), exist_ok=True)
    for n in ('ic_launcher.png', 'ic_launcher_round.png'): open(os.path.join(R, 'mipmap-' + d, n), 'wb').write(icon_png(s, '#0F3D33'))
    open(os.path.join(R, 'mipmap-' + d, 'ic_launcher_foreground.png'), 'wb').write(icon_png(int(s * 2.25), '#0F3D33'))
for f in ('mipmap-anydpi-v26/ic_launcher.xml', 'mipmap-anydpi-v26/ic_launcher_round.xml'):
    p = os.path.join(R, f)
    if os.path.exists(p): os.remove(p)   # use the plain icons above on every Android version
print('launcher icons written')
