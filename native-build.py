"""Build stand-alone MNG2 players for supported CPU targets."""
from pathlib import Path
import os,subprocess,shutil,struct
out=Path('dist/native')
out.mkdir(parents=True,exist_ok=True)
zig=os.getenv("ZIG","zig")
def build(target,name,*libs):
    subprocess.run([zig,"cc","-target",target,"-s","-O3","-fno-math-errno","-std=c11","native.c",*libs,"-o",str(out/name)],check=True)
build('x86_64-linux-gnu','monegi-linux','-ldl','-lm')
build('x86_64-windows-gnu','Monegi.exe','-luser32','-lgdi32','-lopengl32')
data=bytearray(16384)
struct.pack_into(">II",data,0,0xcafebabe,2)
for i,(arch,cpu,sub) in enumerate([("x86_64",0x1000007,3),("aarch64",0x100000c,0)]):
    build(arch+'-macos.12.0',arch)
    blob=(out/arch).read_bytes()
    assert struct.unpack_from("<II",blob)==(0xfeedfacf,cpu)
    data.extend(bytes(-len(data)%16384))
    struct.pack_into(">IIIII",data,8+i*20,cpu,sub,len(data),len(blob),14)
    data.extend(blob)
    (out/arch).unlink()
(out/'monegi-mac').write_bytes(data)
(out/'monegi-mac').chmod(0o755)
shutil.copyfile('scene.mng',out/'scene.mng')
