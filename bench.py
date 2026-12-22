"""Linux CPU frame benchmark. Optional second argument is a baseline source folder."""
import pathlib, subprocess, sys, tempfile, struct, statistics
harness = r"""
#define main player_main
#include "native.c"
#undef main
#include <time.h>
int main(int argc,char **argv){
 FILE *f=fopen(argv[1],"rb");
 if(!f||!load(f))return 1;
 fclose(f);
 frame();
 unsigned long long sum=0;
 struct timespec a,b;
 clock_gettime(CLOCK_MONOTONIC,&a);
 for(int i=0;i<40;i++){
   yaw=(i-20)*.0125f;
   frame();
   for(int j=0;j<W*H;j+=193)sum+=pixels[j];
 }
 clock_gettime(CLOCK_MONOTONIC,&b);
 printf("%.5f %llu\n",((b.tv_sec-a.tv_sec)*1000.+(b.tv_nsec-a.tv_nsec)*1e-6)/40,sum);
}
"""
with tempfile.TemporaryDirectory() as tmp:
    t=pathlib.Path(tmp)
    src=t/'bench.c'
    src.write_text(harness)
    builds=[]
    for i,folder in enumerate(sys.argv[1:] or ['.']):
        exe=t/f'run{i}'
        subprocess.run(['cc','-O3','-fno-math-errno','-std=gnu11','-I',folder,src,'-lm','-ldl','-o',exe],check=True)
        builds.append((folder,exe))
    demo=pathlib.Path('scene.mng').read_bytes()
    n=struct.unpack_from('<I',demo,4)[0]
    size=struct.unpack_from('<I',demo,36)[0]
    extra=bytearray(demo[32:56+size*88])
    struct.pack_into('<I',extra,0,0)
    stress=bytearray(demo)
    struct.pack_into('<I',stress,4,n+24)
    for i in range(24):
        shift=40*(-1 if i%2 else 1)*(1+i//2)
        copy=extra.copy()
        for pos in [8,*range(24,len(copy),88)]:
            for j in ([0] if pos==8 else [0,24,48]):
                struct.pack_into('<f',copy,pos+j,struct.unpack_from('<f',extra,pos+j)[0]+shift)
        stress.extend(copy)
    for name,data in [('demo',demo),('offscreen24',stress)]:
        scene=t/name
        scene.write_bytes(data)
        print(name,(len(data)-32-24*struct.unpack_from('<I',data,4)[0])//88, 'triangles')
        results={k:[] for k,_ in builds}
        for r in range(5):
            for folder,exe in builds[::1 if r%2==0 else -1]:
                elapsed,checksum=subprocess.check_output([exe,scene],text=True).split()
                results[folder].append(float(elapsed))
                print(folder,elapsed,checksum,flush=True)
        for folder,values in results.items():
            print(name,folder,statistics.median(values),'ms/frame',flush=True)
