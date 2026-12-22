// Windows x64 host. Resource 101 is the self-contained editor or game.
#define UNICODE
#define _UNICODE
#include <windows.h>
#include <shlobj.h>
#include <shlwapi.h>
#include <strsafe.h>

int WINAPI WinMain(HINSTANCE instance,HINSTANCE previous,LPSTR args,int show){
    WCHAR path[MAX_PATH],url[2048],options[2200];
    DWORD size=2048,written=0;
    HRSRC resource=FindResourceW(instance,MAKEINTRESOURCEW(101),RT_RCDATA);
    if (!resource) goto failed;
    HGLOBAL handle=LoadResource(instance,resource);
    DWORD bytes=SizeofResource(instance,resource);
    const void *data=LockResource(handle);
    if (!data || !bytes) goto failed;
    if (FAILED(SHGetFolderPathW(NULL,CSIDL_LOCAL_APPDATA,NULL,0,path))) goto failed;
    if (FAILED(StringCchCatW(path,MAX_PATH,L"\\MonegiEngine"))) goto failed;
    if (!CreateDirectoryW(path,NULL) && GetLastError()!=ERROR_ALREADY_EXISTS) goto failed;
    if (FAILED(StringCchCatW(path,MAX_PATH,APPFILE))) goto failed;
    HANDLE out=CreateFileW(path,GENERIC_WRITE,0,NULL,CREATE_ALWAYS,FILE_ATTRIBUTE_NORMAL,NULL);
    if (out==INVALID_HANDLE_VALUE) goto failed;
    BOOL ok=WriteFile(out,data,bytes,&written,NULL);
    CloseHandle(out);
    if (!ok || written!=bytes) goto failed;
    if (FAILED(UrlCreateFromPathW(path,url,&size,0))) goto failed;
    if (FAILED(StringCchPrintfW(options,2200,L"--app=\"%s\" --window-size=1420,900",url))) goto failed;
    // Look up a browser only inside the system installation directories.
    const int roots[]={CSIDL_PROGRAM_FILESX86,CSIDL_PROGRAM_FILES};
    const WCHAR* names[]={L"\\Microsoft\\Edge\\Application\\msedge.exe",L"\\Google\\Chrome\\Application\\chrome.exe"};
    for (int n=0;n<2;n++) for(int i=0;i<2;i++){
        WCHAR exe[MAX_PATH];
        if (FAILED(SHGetFolderPathW(NULL,roots[i],NULL,0,exe))) continue;
        if (FAILED(StringCchCatW(exe,MAX_PATH,names[n]))) continue;
        if (GetFileAttributesW(exe)==INVALID_FILE_ATTRIBUTES) continue;
        if ((INT_PTR)ShellExecuteW(NULL,L"open",exe,options,NULL,SW_SHOWNORMAL)>32) return 0;
    }
failed:
    MessageBoxW(NULL,L"Check that Microsoft Edge or Chrome is installed in Program Files and LocalAppData is writable.",L"Monegi Engine",MB_ICONERROR);
    return 1;
}
