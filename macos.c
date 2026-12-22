// Finder launcher for the offline editor. Use the default HTML viewer on macOS.
#include <mach-o/dyld.h>
#include <limits.h>
#include <string.h>
#include <unistd.h>
#include <stdlib.h>
int main(void){
    char path[PATH_MAX], resolved[PATH_MAX];
    uint32_t n=sizeof(path);
    if(_NSGetExecutablePath(path,&n)||!realpath(path,resolved))return 1;
    char *last=strrchr(resolved,'/');
    if(!last)return 1;
    *last=0;
    if(strlcat(resolved,"/../Resources/Monegi.html",sizeof(resolved))>=sizeof(resolved))return 1;
    if(!realpath(resolved,path))return 1;
    execl("/usr/bin/open","open",path,(char*)NULL);
    return 1;
}
