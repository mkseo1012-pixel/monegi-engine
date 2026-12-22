"""Verify the MNG2 file renderer, input handling and truncated-file rejection."""
from pathlib import Path
import sys, subprocess, tempfile, struct
exe = sys.argv[1] if len(sys.argv)>1 else 'dist/native/monegi-linux'
with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    scene = root/'demo.mng'
    subprocess.run(['node','native-scene.js','--demo',str(scene)],check=True)
    samples=[]
    for i,keys in enumerate(['','w'*24,'w'*24+'r']):
        image=root/f'frame{i}.bmp'
        result=subprocess.run([exe,str(scene),str(image),keys],check=True,capture_output=True)
        b=image.read_bytes()
        assert b.startswith(b'BM') and len(b)==54+960*540*4
        assert struct.unpack_from('<ii',b,18)==(960,-540)
        assert (b'1/5' if i==1 else b'0/5') in result.stdout
        samples.append(b)
    assert samples[0]==samples[2] and samples[0]!=samples[1]
    scene.write_bytes(scene.read_bytes()[:-1])
    assert subprocess.run([exe,str(scene),str(image)],capture_output=True).returncode==2
    print('Render, movement, pickup, restart and malformed input checks passed.')
