"""Linux SDL2 offscreen integration tests. Uses Mesa when available."""
import os, sys, subprocess, tempfile
from pathlib import Path

player = sys.argv[1] if len(sys.argv)>1 else 'dist/native/monegi-linux'
def run(driver,mode,*args,expected=0):
    env = dict(os.environ,SDL_VIDEODRIVER=driver,MONEGI_RENDERER=mode,MONEGI_ONE_FRAME='1')
    env.pop('MONEGI_BENCH',None)
    result = subprocess.run([player,'scene.mng',*args],env=env,timeout=30)
    assert result.returncode == expected, (mode,driver,result.returncode)

run('dummy','auto')
run('dummy','gpu',expected=5)
run('offscreen','gpu')
with tempfile.TemporaryDirectory() as d:
    cpu,gl = Path(d)/'cpu.bmp',Path(d)/'gl.bmp'
    for keys in ['', 'w'*24,'qe'+'e'*10, 'w'*24+'r']:
        run('offscreen','cpu',cpu,keys)
        run('offscreen','gpu',gl,keys)
        a,b=cpu.read_bytes(),gl.read_bytes()
        assert a[:54]==b[:54] and len(a)==len(b)==54+960*540*4
        error=sum(abs(x-y) for x,y in zip(a[54:],b[54:]))/(960*540*3)
        print('Mean absolute RGB error',error,flush=True)
        assert error < 2
        if not keys:
            original=b
        elif keys.endswith('r'):
            assert b==original
        else:
            assert b!=original
        if keys=='w'*24:
            pos=54+(12*960+15)*4
            assert b[pos:pos+3]==bytes.fromhex('78f5af')
