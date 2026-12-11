//go:build windows

// Uninstall BizManager: removes the app, its shortcuts and its Apps & features entry.
// Working data (%APPDATA%\BizManager), project files and saved reports are kept.
package main

import (
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"time"

	"closingpack/installer/common"
	"closingpack/installer/win"
)

const title = "Uninstall BizManager"

func hasArg(n string) bool {
	for _, a := range os.Args[1:] {
		if strings.EqualFold(a, n) {
			return true
		}
	}
	return false
}
func argAfter(n string) string {
	for i, a := range os.Args[1:] {
		if a == n && i+2 < len(os.Args) {
			return os.Args[i+2]
		}
	}
	return ""
}
func inUse(exe string) bool {
	f, err := os.OpenFile(exe, os.O_RDWR, 0)
	if err != nil {
		return !os.IsNotExist(err)
	}
	f.Close()
	return false
}

func main() {
	silent := hasArg("/S")
	if d := argAfter("--stage2"); d != "" {
		stage2(d, silent)
		return
	}
	self, _ := os.Executable()
	dir := filepath.Dir(self)
	if !silent && win.MessageBox(title, "Remove BizManager from this computer?\n\nYour saved reports, project files and working data are kept.", win.MB_YESNO|win.MB_ICONQUEST) != win.IDYES {
		return
	}
	for inUse(filepath.Join(dir, common.ExeName)) {
		if silent || win.MessageBox(title, "BizManager is open. Close it, then click Retry.", win.MB_RETRYCANCEL|win.MB_ICONWARN) != win.IDRETRY {
			os.Exit(2)
		}
	}
	// Run the removal from a temporary copy so this folder can be deleted.
	tmp := filepath.Join(os.TempDir(), "BizManager-uninstall-"+strconv.Itoa(os.Getpid())+".exe")
	if err := copyFile(self, tmp); err != nil {
		stage2(dir, silent) // fall back: remove what we can from here
		return
	}
	args := []string{"--stage2", dir}
	if silent {
		args = append(args, "/S")
	}
	cmd := exec.Command(tmp, args...)
	cmd.SysProcAttr = &syscall.SysProcAttr{CreationFlags: 0x00000008}
	if err := cmd.Start(); err != nil {
		stage2(dir, silent)
	}
}

func stage2(dir string, silent bool) {
	// Safety: only ever delete a folder that looks like a BizManager install.
	if !strings.EqualFold(filepath.Base(dir), common.Product) {
		if !silent {
			win.MessageBox(title, "Unexpected install folder: "+dir, win.MB_OK|win.MB_ICONERROR)
		}
		return
	}
	for _, d := range []string{win.StartMenuProgramsDir(), win.DesktopDir()} {
		os.Remove(filepath.Join(d, common.Product+".lnk"))
	}
	win.DeleteKey(common.UninstKey)
	var err error
	for i := 0; i < 40; i++ { // wait for the first uninstaller process to exit
		if err = os.RemoveAll(dir); err == nil {
			break
		}
		time.Sleep(250 * time.Millisecond)
	}
	win.NotifyShell()
	if !silent {
		if err != nil {
			win.MessageBox(title, "BizManager was removed, but some files could not be deleted:\n"+dir+"\n\nYou can delete that folder yourself.", win.MB_OK|win.MB_ICONWARN)
		} else {
			win.MessageBox(title, "BizManager has been removed.\n\nYour saved reports and project files have been kept.", win.MB_OK|win.MB_ICONINFO)
		}
	}
	// remove this temporary copy at the next restart
	if self, e := os.Executable(); e == nil && strings.Contains(filepath.Base(self), "BizManager-uninstall-") {
		win.DeleteOnReboot(self)
	}
}

func copyFile(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.Create(dst)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		out.Close()
		return err
	}
	return out.Close()
}
