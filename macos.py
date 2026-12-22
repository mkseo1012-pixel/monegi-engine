"""Build a universal offline macOS launcher with Zig 0.13 or Apple clang."""
from pathlib import Path
import os,sys,subprocess,plistlib,struct,zipfile,shutil

def package(html, name):
    dist = Path('dist')
    app = dist/(name+'.app')
    mac = app/'Contents/MacOS'
    assets = app/'Contents/Resources'
    for d in (mac, assets):
        d.mkdir(parents=True,exist_ok=True)
    shutil.copyfile(html,assets/'Monegi.html')
    with (app/'Contents/Info.plist').open('wb') as f:
        plistlib.dump(dict(CFBundleExecutable='Monegi',CFBundleName=name,
            CFBundleIdentifier='org.monegi.'+name.replace(' ','').lower(),
            CFBundleVersion='110',CFBundleShortVersionString='1.1.0',
            CFBundleInfoDictionaryVersion='6.0',CFBundlePackageType='APPL',
            LSMinimumSystemVersion='12.0',LSUIElement=True),f)
    archs=[('x86_64','x86_64',0x1000007,3),('aarch64','arm64',0x100000c,0)]
    pool=bytearray(16384)
    struct.pack_into('>II',pool,0,0xcafebabe,2)
    for i,(zig,apple,cpu,sub) in enumerate(archs):
        target=dist/zig
        cc=['clang','-arch',apple,'-mmacosx-version-min=12.0'] if sys.platform=='darwin' and not os.getenv('ZIG') else [os.getenv('ZIG','zig'),'cc','-target',zig+'-macos.12.0']
        subprocess.run(cc+['-Os','macos.c','-o',str(target)],check=True)
        binary=target.read_bytes()
        assert struct.unpack_from('<II',binary)==(0xfeedfacf,cpu)
        pool.extend(bytes(-len(pool)%16384))
        struct.pack_into('>IIIII',pool,8+20*i,cpu,sub,len(pool),len(binary),14)
        pool.extend(binary)
    exe=mac/'Monegi'
    exe.write_bytes(pool)
    exe.chmod(0o755)
    if sys.platform=='darwin':
        subprocess.run(['codesign','--force','--sign',os.getenv('MAC_SIGN_IDENTITY','-'),str(app)],check=True)
    with zipfile.ZipFile(dist/(name.replace(' ','-')+'-macOS.zip'),'w',zipfile.ZIP_DEFLATED) as z:
        for f in app.rglob('*'):
            if f.is_file():z.write(f,f.relative_to(dist))
        z.write(html,'Monegi.html')
        z.write('LICENSE')
        z.writestr('Readme.txt','Open Monegi.html in Safari or Chrome. The .app launches this offline HTML in your default viewer. This build has not been notarized.\n')
if __name__=='__main__':
    package(sys.argv[1] if len(sys.argv)>1 else 'Monegi.html','Monegi Game' if len(sys.argv)>1 else 'Monegi Engine')
