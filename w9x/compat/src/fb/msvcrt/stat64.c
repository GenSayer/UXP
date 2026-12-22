/* _fstat64: msvcrt 7.0 and later (Windows Me). Windows 98's msvcrt has
   _fstati64, which differs only in having 32-bit times. */
#include <windows.h>

struct w9x_stati64 {
    unsigned int st_dev; unsigned short st_ino, st_mode; short st_nlink, st_uid, st_gid;
    unsigned int st_rdev; __int64 st_size; long st_atime_, st_mtime_, st_ctime_;
};
struct w9x_stat64 {
    unsigned int st_dev; unsigned short st_ino, st_mode; short st_nlink, st_uid, st_gid;
    unsigned int st_rdev; __int64 st_size; __int64 st_atime_, st_mtime_, st_ctime_;
};

int __cdecl w9x__fstat64(int fd, struct w9x_stat64 *out)
{
    typedef int (__cdecl *fn_t)(int, struct w9x_stati64 *);
    static fn_t real;
    struct w9x_stati64 s;
    int r;
    if (!real) real = (fn_t)GetProcAddress(GetModuleHandleA("msvcrt.dll"), "_fstati64");
    if (!real) return -1;
    r = real(fd, &s);
    if (r == 0 && out) {
        out->st_dev = s.st_dev; out->st_ino = s.st_ino; out->st_mode = s.st_mode;
        out->st_nlink = s.st_nlink; out->st_uid = s.st_uid; out->st_gid = s.st_gid;
        out->st_rdev = s.st_rdev; out->st_size = s.st_size;
        out->st_atime_ = (unsigned long)s.st_atime_;
        out->st_mtime_ = (unsigned long)s.st_mtime_;
        out->st_ctime_ = (unsigned long)s.st_ctime_;
    }
    return r;
}
