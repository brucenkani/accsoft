//go:build windows

// Package win holds the small set of Win32 calls the BizManager installer needs:
// message boxes, a progress window, known folders, shortcuts (IShellLinkW) and registry.
package win

import (
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"syscall"
	"unsafe"
)

var (
	user32   = syscall.NewLazyDLL("user32.dll")
	kernel32 = syscall.NewLazyDLL("kernel32.dll")
	gdi32    = syscall.NewLazyDLL("gdi32.dll")
	shell32  = syscall.NewLazyDLL("shell32.dll")
	ole32    = syscall.NewLazyDLL("ole32.dll")
	advapi32 = syscall.NewLazyDLL("advapi32.dll")
	comctl32 = syscall.NewLazyDLL("comctl32.dll")

	pMessageBoxW       = user32.NewProc("MessageBoxW")
	pRegisterClassExW  = user32.NewProc("RegisterClassExW")
	pCreateWindowExW   = user32.NewProc("CreateWindowExW")
	pDefWindowProcW    = user32.NewProc("DefWindowProcW")
	pGetMessageW       = user32.NewProc("GetMessageW")
	pTranslateMessage  = user32.NewProc("TranslateMessage")
	pDispatchMessageW  = user32.NewProc("DispatchMessageW")
	pPostQuitMessage   = user32.NewProc("PostQuitMessage")
	pPostMessageW      = user32.NewProc("PostMessageW")
	pSendMessageW      = user32.NewProc("SendMessageW")
	pShowWindow        = user32.NewProc("ShowWindow")
	pUpdateWindow      = user32.NewProc("UpdateWindow")
	pSetWindowTextW    = user32.NewProc("SetWindowTextW")
	pGetSystemMetrics  = user32.NewProc("GetSystemMetrics")
	pLoadCursorW       = user32.NewProc("LoadCursorW")
	pLoadIconW         = user32.NewProc("LoadIconW")
	pGetDC             = user32.NewProc("GetDC")
	pReleaseDC         = user32.NewProc("ReleaseDC")
	pSetForegroundWin  = user32.NewProc("SetForegroundWindow")
	pGetDeviceCaps     = gdi32.NewProc("GetDeviceCaps")
	pCreateFontW       = gdi32.NewProc("CreateFontW")
	pGetModuleHandleW  = kernel32.NewProc("GetModuleHandleW")
	pMoveFileExW       = kernel32.NewProc("MoveFileExW")
	pSHGetKnownFolder  = shell32.NewProc("SHGetKnownFolderPath")
	pSHChangeNotify    = shell32.NewProc("SHChangeNotify")
	pCoInitializeEx    = ole32.NewProc("CoInitializeEx")
	pCoCreateInstance  = ole32.NewProc("CoCreateInstance")
	pCoTaskMemFree     = ole32.NewProc("CoTaskMemFree")
	pRegCreateKeyExW   = advapi32.NewProc("RegCreateKeyExW")
	pRegSetValueExW    = advapi32.NewProc("RegSetValueExW")
	pRegCloseKey       = advapi32.NewProc("RegCloseKey")
	pRegDeleteTreeW    = advapi32.NewProc("RegDeleteTreeW")
	pRegDeleteKeyW     = advapi32.NewProc("RegDeleteKeyW")
	pInitCommonCtrlsEx = comctl32.NewProc("InitCommonControlsEx")
)

func u16(s string) *uint16 { p, _ := syscall.UTF16PtrFromString(s); return p }

// ---------- message boxes ----------
const (
	MB_OK          = 0x0
	MB_OKCANCEL    = 0x1
	MB_YESNO       = 0x4
	MB_RETRYCANCEL = 0x5
	MB_ICONERROR   = 0x10
	MB_ICONQUEST   = 0x20
	MB_ICONWARN    = 0x30
	MB_ICONINFO    = 0x40
	MB_TOPMOST     = 0x40000
	MB_SETFOREGND  = 0x10000
	IDOK           = 1
	IDYES          = 6
	IDRETRY        = 4
)

func MessageBox(title, text string, flags uint32) int {
	r, _, _ := pMessageBoxW.Call(0, uintptr(unsafe.Pointer(u16(text))), uintptr(unsafe.Pointer(u16(title))), uintptr(flags|MB_SETFOREGND|MB_TOPMOST))
	return int(r)
}

// ---------- progress window ----------
const (
	wsOverlapped   = 0x00000000
	wsCaption      = 0x00C00000
	wsSysMenu      = 0x00080000
	wsChild        = 0x40000000
	wsVisible      = 0x10000000
	wsMinimizeBox  = 0x00020000
	wmDestroy      = 0x0002
	wmClose        = 0x0010
	wmSetFont      = 0x0030
	wmApp          = 0x8000
	pbmSetRange32  = 0x0406
	pbmSetPos      = 0x0402
	ssLeft         = 0x0
	iccProgress    = 0x20
	smCxScreen     = 0
	smCyScreen     = 1
	logPixelsY     = 90
	swShow         = 5
	colorWindow    = 5
	idcArrow       = 32512
	wsExDlgModal   = 0x00000001
	wsExAppWindow  = 0x00040000
)

type wndClassEx struct {
	cbSize        uint32
	style         uint32
	lpfnWndProc   uintptr
	cbClsExtra    int32
	cbWndExtra    int32
	hInstance     uintptr
	hIcon         uintptr
	hCursor       uintptr
	hbrBackground uintptr
	lpszMenuName  *uint16
	lpszClassName *uint16
	hIconSm       uintptr
}
type point struct{ x, y int32 }
type msg struct {
	hwnd    uintptr
	message uint32
	wParam  uintptr
	lParam  uintptr
	time    uint32
	pt      point
	private uint32
}

// Progress is a small native window with a status line and a progress bar.
type Progress struct {
	hwnd, status, bar uintptr
	ok                bool
}

var progressProc = syscall.NewCallback(func(hwnd, m, wp, lp uintptr) uintptr {
	switch m {
	case wmClose:
		// ignore close requests from the user while working; the worker closes via wmApp
		return 0
	case wmApp:
		r, _, _ := pDefWindowProcW.Call(hwnd, wmClose, 0, 0)
		return r
	case wmDestroy:
		pPostQuitMessage.Call(0)
		return 0
	}
	r, _, _ := pDefWindowProcW.Call(hwnd, m, wp, lp)
	return r
})

// RunWithProgress shows the window, runs work on a background goroutine and pumps
// messages until the work finishes. If the window cannot be created the work still runs.
func RunWithProgress(title, first string, work func(p *Progress) error) error {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	p := &Progress{}
	p.create(title, first)
	done := make(chan error, 1)
	go func() {
		err := work(p)
		done <- err
		if p.ok {
			pPostMessageW.Call(p.hwnd, wmApp, 0, 0)
		}
	}()
	if p.ok {
		var m msg
		for {
			r, _, _ := pGetMessageW.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0)
			if int32(r) <= 0 {
				break
			}
			pTranslateMessage.Call(uintptr(unsafe.Pointer(&m)))
			pDispatchMessageW.Call(uintptr(unsafe.Pointer(&m)))
		}
	}
	return <-done
}

func (p *Progress) create(title, first string) {
	defer func() {
		if recover() != nil {
			p.ok = false
		}
	}()
	type iccex struct{ size, icc uint32 }
	ic := iccex{8, iccProgress}
	pInitCommonCtrlsEx.Call(uintptr(unsafe.Pointer(&ic)))
	hinst, _, _ := pGetModuleHandleW.Call(0)
	cls := u16("BizManagerSetupWindow")
	cur, _, _ := pLoadCursorW.Call(0, idcArrow)
	icon, _, _ := pLoadIconW.Call(hinst, 1)
	wc := wndClassEx{lpfnWndProc: progressProc, hInstance: hinst, hCursor: cur, hIcon: icon, hIconSm: icon, hbrBackground: 15 + 1, lpszClassName: cls}
	wc.cbSize = uint32(unsafe.Sizeof(wc))
	if r, _, _ := pRegisterClassExW.Call(uintptr(unsafe.Pointer(&wc))); r == 0 {
		return
	}
	// scale for display DPI
	dc, _, _ := pGetDC.Call(0)
	dpi, _, _ := pGetDeviceCaps.Call(dc, logPixelsY)
	pReleaseDC.Call(0, dc)
	if dpi == 0 {
		dpi = 96
	}
	s := func(v int) uintptr { return uintptr(v * int(dpi) / 96) }
	w, h := s(460), s(170)
	sw, _, _ := pGetSystemMetrics.Call(smCxScreen)
	sh, _, _ := pGetSystemMetrics.Call(smCyScreen)
	hwnd, _, _ := pCreateWindowExW.Call(wsExAppWindow, uintptr(unsafe.Pointer(cls)), uintptr(unsafe.Pointer(u16(title))),
		wsOverlapped|wsCaption|wsSysMenu|wsMinimizeBox, (sw-w)/2, (sh-h)/2, w, h, 0, 0, hinst, 0)
	if hwnd == 0 {
		return
	}
	fh := int32(-int(s(15)))
	font, _, _ := pCreateFontW.Call(uintptr(uint32(fh)), 0, 0, 0, 400, 0, 0, 0, 1, 0, 0, 5, 0, uintptr(unsafe.Pointer(u16("Segoe UI"))))
	status, _, _ := pCreateWindowExW.Call(0, uintptr(unsafe.Pointer(u16("STATIC"))), uintptr(unsafe.Pointer(u16(first))), wsChild|wsVisible|ssLeft, s(22), s(22), w-s(60), s(24), hwnd, 0, hinst, 0)
	bar, _, _ := pCreateWindowExW.Call(0, uintptr(unsafe.Pointer(u16("msctls_progress32"))), 0, wsChild|wsVisible, s(22), s(58), w-s(60), s(22), hwnd, 0, hinst, 0)
	if font != 0 {
		pSendMessageW.Call(status, wmSetFont, font, 1)
	}
	pSendMessageW.Call(bar, pbmSetRange32, 0, 1000)
	pShowWindow.Call(hwnd, swShow)
	pUpdateWindow.Call(hwnd)
	pSetForegroundWin.Call(hwnd)
	p.hwnd, p.status, p.bar, p.ok = hwnd, status, bar, true
}

// Set updates the status text and progress (0..1). Safe to call from any goroutine.
func (p *Progress) Set(text string, frac float64) {
	if p == nil || !p.ok {
		return
	}
	if text != "" {
		pSetWindowTextW.Call(p.status, uintptr(unsafe.Pointer(u16(text))))
	}
	if frac >= 0 {
		pPostMessageW.Call(p.bar, pbmSetPos, uintptr(frac*1000), 0)
	}
}

// ---------- known folders ----------
type guid struct {
	d1     uint32
	d2, d3 uint16
	d4     [8]byte
}

var (
	folderDesktop  = guid{0xB4BFCC3A, 0xDB2C, 0x424C, [8]byte{0xB0, 0x29, 0x7F, 0xE9, 0x9A, 0x87, 0xC6, 0x41}}
	folderPrograms = guid{0xA77F5D77, 0x2E2B, 0x44C3, [8]byte{0xA6, 0xA2, 0xAB, 0xA6, 0x01, 0x05, 0x4A, 0x51}}
)

func knownFolder(id *guid, fallback string) string {
	var p *uint16
	r, _, _ := pSHGetKnownFolder.Call(uintptr(unsafe.Pointer(id)), 0, 0, uintptr(unsafe.Pointer(&p)))
	if r != 0 || p == nil {
		return fallback
	}
	defer pCoTaskMemFree.Call(uintptr(unsafe.Pointer(p)))
	return syscall.UTF16ToString((*[32768]uint16)(unsafe.Pointer(p))[:])
}
func DesktopDir() string {
	return knownFolder(&folderDesktop, filepath.Join(os.Getenv("USERPROFILE"), "Desktop"))
}
func StartMenuProgramsDir() string {
	return knownFolder(&folderPrograms, filepath.Join(os.Getenv("APPDATA"), `Microsoft\Windows\Start Menu\Programs`))
}

// ---------- shortcuts via IShellLinkW ----------
var (
	clsidShellLink = guid{0x00021401, 0, 0, [8]byte{0xC0, 0, 0, 0, 0, 0, 0, 0x46}}
	iidShellLinkW  = guid{0x000214F9, 0, 0, [8]byte{0xC0, 0, 0, 0, 0, 0, 0, 0x46}}
	iidPersistFile = guid{0x0000010B, 0, 0, [8]byte{0xC0, 0, 0, 0, 0, 0, 0, 0x46}}
)

func vcall(obj uintptr, index int, args ...uintptr) uintptr {
	vtbl := *(*uintptr)(unsafe.Pointer(obj))
	fn := *(*uintptr)(unsafe.Pointer(vtbl + uintptr(index)*unsafe.Sizeof(uintptr(0))))
	r, _, _ := syscall.SyscallN(fn, append([]uintptr{obj}, args...)...)
	return r
}

// CreateShortcut writes a .lnk file pointing at target.
func CreateShortcut(lnkPath, target, workDir, description, iconPath string) error {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	pCoInitializeEx.Call(0, 2) // COINIT_APARTMENTTHREADED
	var sl uintptr
	if r, _, _ := pCoCreateInstance.Call(uintptr(unsafe.Pointer(&clsidShellLink)), 0, 1, uintptr(unsafe.Pointer(&iidShellLinkW)), uintptr(unsafe.Pointer(&sl))); r != 0 || sl == 0 {
		return errors.New("could not create shortcut object")
	}
	defer vcall(sl, 2)
	vcall(sl, 20, uintptr(unsafe.Pointer(u16(target))))         // SetPath
	vcall(sl, 9, uintptr(unsafe.Pointer(u16(workDir))))         // SetWorkingDirectory
	vcall(sl, 7, uintptr(unsafe.Pointer(u16(description))))     // SetDescription
	vcall(sl, 17, uintptr(unsafe.Pointer(u16(iconPath))), 0)    // SetIconLocation
	var pf uintptr
	if r := vcall(sl, 0, uintptr(unsafe.Pointer(&iidPersistFile)), uintptr(unsafe.Pointer(&pf))); r != 0 || pf == 0 {
		return errors.New("could not save shortcut")
	}
	defer vcall(pf, 2)
	os.MkdirAll(filepath.Dir(lnkPath), 0o755)
	if r := vcall(pf, 6, uintptr(unsafe.Pointer(u16(lnkPath))), 1); r != 0 { // Save
		return errors.New("could not write shortcut file")
	}
	return nil
}

// NotifyShell tells Explorer that icons and shortcuts changed.
func NotifyShell() { pSHChangeNotify.Call(0x08000000, 0, 0, 0) }

// ---------- registry (HKEY_CURRENT_USER) ----------
const hkcu = 0x80000001

type Key uintptr

func CreateKey(path string) (Key, error) {
	var k uintptr
	r, _, _ := pRegCreateKeyExW.Call(hkcu, uintptr(unsafe.Pointer(u16(path))), 0, 0, 0, 0x20006, 0, uintptr(unsafe.Pointer(&k)), 0)
	if r != 0 {
		return 0, syscall.Errno(r)
	}
	return Key(k), nil
}
func (k Key) SetString(name, val string) {
	b, _ := syscall.UTF16FromString(val)
	pRegSetValueExW.Call(uintptr(k), uintptr(unsafe.Pointer(u16(name))), 0, 1, uintptr(unsafe.Pointer(&b[0])), uintptr(len(b)*2))
}
func (k Key) SetDWord(name string, v uint32) {
	pRegSetValueExW.Call(uintptr(k), uintptr(unsafe.Pointer(u16(name))), 0, 4, uintptr(unsafe.Pointer(&v)), 4)
}
func (k Key) Close() { pRegCloseKey.Call(uintptr(k)) }
func DeleteKey(path string) {
	if pRegDeleteTreeW.Find() == nil {
		pRegDeleteTreeW.Call(hkcu, uintptr(unsafe.Pointer(u16(path))))
	}
	pRegDeleteKeyW.Call(hkcu, uintptr(unsafe.Pointer(u16(path))))
}

// DeleteOnReboot asks Windows to remove a file at the next restart.
func DeleteOnReboot(path string) { pMoveFileExW.Call(uintptr(unsafe.Pointer(u16(path))), 0, 4) }
