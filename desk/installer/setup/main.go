//go:build windows

// BizManager Setup: a single-file, per-user installer.
// Double-click to install or update. "/S" installs silently (for IT deployment).
// "/UPDATE" is used by the app's Update button: no question, waits for BizManager to close, shows progress, reopens it.
package main

import (
	"archive/zip"
	"bytes"
	_ "embed"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"closingpack/installer/common"
	"closingpack/installer/win"
)

//go:embed payload.zip
var payload []byte

const title = "BizManager Setup"

var logf *os.File

// updating: started by the app's Update button (the user asked for the app to be closed and replaced)
var updating bool

func logln(a ...any) {
	if logf != nil {
		fmt.Fprintln(logf, append([]any{time.Now().Format("15:04:05")}, a...)...)
	}
}

func hasArg(names ...string) bool {
	for _, a := range os.Args[1:] {
		for _, n := range names {
			if strings.EqualFold(a, n) {
				return true
			}
		}
	}
	return false
}

// inUse reports whether the installed app is running (Windows locks a running .exe against writing).
func inUse(exe string) bool {
	f, err := os.OpenFile(exe, os.O_RDWR, 0)
	if err != nil {
		return !os.IsNotExist(err)
	}
	f.Close()
	return false
}

func main() {
	silent := hasArg("/S", "-s", "--silent")
	update := hasArg("/UPDATE", "--update")
	updating = update
	// The app starts Setup with the app's folder as the current folder. A process working "in" a folder stops
	// Windows renaming that folder, so Setup must not stay in it.
	_ = os.Chdir(os.TempDir())
	logf, _ = os.Create(filepath.Join(os.TempDir(), "BizManager-setup.log"))
	defer func() {
		if logf != nil {
			logf.Close()
		}
	}()
	dir := common.InstallDir()
	exe := filepath.Join(dir, common.ExeName)
	_, statErr := os.Stat(exe)
	existing := statErr == nil
	logln("install dir", dir, "existing", existing, "silent", silent)

	if update && existing {
		// the app has just closed itself; give Windows a moment to release the files
		for i := 0; i < 120 && inUse(exe); i++ {
			time.Sleep(500 * time.Millisecond)
		}
	}
	if !silent && !update {
		msg := "BizManager " + common.Version + " will be installed on this computer for your Windows account.\n\n" +
			"It will be added to the Start menu and your desktop. No administrator rights are needed.\n\nInstall now?"
		if existing {
			msg = "BizManager is already installed on this computer.\n\nUpdate it to version " + common.Version + "? Your companies, projects and saved reports are kept."
		}
		if win.MessageBox(title, msg, win.MB_YESNO|win.MB_ICONQUEST) != win.IDYES {
			return
		}
	}
	for existing && inUse(exe) {
		if silent {
			logln("app is running; aborting")
			os.Exit(2)
		}
		if win.MessageBox(title, "BizManager is open. Close it, then click Retry.", win.MB_RETRYCANCEL|win.MB_ICONWARN) != win.IDRETRY {
			return
		}
	}

	var size int64
	work := func(p *win.Progress) error {
		var err error
		size, err = install(dir, p)
		if err != nil {
			return err
		}
		p.Set("Creating shortcuts…", 0.97)
		shortcuts(dir)
		register(dir, size)
		win.NotifyShell()
		p.Set("Starting BizManager…", 1)
		time.Sleep(400 * time.Millisecond)
		return nil
	}
	var err error
	if silent {
		err = work(nil)
	} else {
		err = win.RunWithProgress(title, "Installing BizManager…", work)
	}
	if err != nil {
		logln("error", err)
		if !silent {
			win.MessageBox(title, "BizManager could not be installed.\n\n"+err.Error()+"\n\nClose any open BizManager windows and run Setup again. A log is saved at "+filepath.Join(os.TempDir(), "BizManager-setup.log"), win.MB_OK|win.MB_ICONERROR)
		}
		os.Exit(1)
	}
	logln("installed OK")
	// BizManager installs beside any other program: it never removes one
	if !silent || update || hasArg("/run") {
		cmd := exec.Command(exe)
		cmd.Dir = dir
		cmd.SysProcAttr = &syscall.SysProcAttr{CreationFlags: 0x00000008} // DETACHED_PROCESS
		if err := cmd.Start(); err != nil {
			logln("launch failed", err)
		}
	}
}

// endStale ends BizManager processes that are still running after the app was asked to close for an update.
func endStale(dir string) {
	logln("ending leftover BizManager processes")
	c := exec.Command("taskkill", "/F", "/T", "/IM", common.ExeName)
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000} // CREATE_NO_WINDOW
	out, err := c.CombinedOutput()
	logln("taskkill", strings.TrimSpace(string(out)), err)
	time.Sleep(1500 * time.Millisecond)
}

// install unpacks the embedded app into a staging folder, then swaps it into place.
func install(dir string, p *win.Progress) (int64, error) {
	zr, err := zip.NewReader(bytes.NewReader(payload), int64(len(payload)))
	if err != nil {
		return 0, fmt.Errorf("the installer is damaged (%v). Download it again", err)
	}
	var total int64
	for _, f := range zr.File {
		total += int64(f.UncompressedSize64)
	}
	parent := filepath.Dir(dir)
	if err := os.MkdirAll(parent, 0o755); err != nil {
		return 0, err
	}
	stage := dir + ".installing"
	os.RemoveAll(stage)
	var done int64
	for _, f := range zr.File {
		name := filepath.FromSlash(f.Name)
		if strings.Contains(name, "..") {
			continue
		}
		target := filepath.Join(stage, name)
		if f.FileInfo().IsDir() {
			os.MkdirAll(target, 0o755)
			continue
		}
		if err := os.MkdirAll(filepath.Dir(target), 0o755); err != nil {
			return 0, err
		}
		rc, err := f.Open()
		if err != nil {
			return 0, err
		}
		out, err := os.Create(target)
		if err != nil {
			rc.Close()
			return 0, err
		}
		_, err = io.Copy(out, rc)
		rc.Close()
		out.Close()
		if err != nil {
			return 0, fmt.Errorf("writing %s: %v (is the disk full?)", f.Name, err)
		}
		done += int64(f.UncompressedSize64)
		if p != nil {
			p.Set("", 0.95*float64(done)/float64(total))
		}
	}
	// swap the new version into place
	if _, err := os.Stat(dir); err == nil {
		old := fmt.Sprintf("%s.old-%d", dir, time.Now().Unix())
		// Windows can hold the folder for a few seconds after BizManager closes (its helper processes, the virus
		// scanner). Keep trying; on an update, end any BizManager process still running from this folder.
		var rerr error
		tries := 20
		if updating {
			tries = 90
		}
		for i := 0; i < tries; i++ {
			if rerr = os.Rename(dir, old); rerr == nil {
				break
			}
			logln("folder busy, retrying", rerr)
			if updating && (i == 8 || i == 30) {
				endStale(dir)
			}
			if p != nil && i == 3 {
				p.Set("Waiting for BizManager to close…", 0.95)
			}
			time.Sleep(700 * time.Millisecond)
		}
		if rerr != nil {
			os.RemoveAll(stage)
			return 0, fmt.Errorf("the existing installation is in use (%v)", rerr)
		}
		if err := os.RemoveAll(old); err != nil {
			logln("could not remove old version now", err)
		}
	}
	if err := os.Rename(stage, dir); err != nil {
		return 0, err
	}
	// clean leftovers from earlier interrupted updates
	if m, _ := filepath.Glob(dir + ".old-*"); len(m) > 0 {
		for _, o := range m {
			os.RemoveAll(o)
		}
	}
	return total, nil
}

func shortcuts(dir string) {
	exe := filepath.Join(dir, common.ExeName)
	for _, d := range []string{win.StartMenuProgramsDir(), win.DesktopDir()} {
		lnk := filepath.Join(d, common.Product+".lnk")
		if err := win.CreateShortcut(lnk, exe, dir, common.Description, exe); err != nil {
			logln("shortcut failed", lnk, err)
		} else {
			logln("shortcut", lnk)
		}
	}
}

func register(dir string, size int64) {
	k, err := win.CreateKey(common.UninstKey)
	if err != nil {
		logln("registry failed", err)
		return
	}
	defer k.Close()
	un := filepath.Join(dir, common.Uninstaller)
	k.SetString("DisplayName", common.Product)
	k.SetString("DisplayVersion", common.Version)
	k.SetString("Publisher", common.Publisher)
	k.SetString("DisplayIcon", filepath.Join(dir, common.ExeName)+",0")
	k.SetString("InstallLocation", dir)
	k.SetString("UninstallString", `"`+un+`"`)
	k.SetString("QuietUninstallString", `"`+un+`" /S`)
	k.SetString("InstallDate", time.Now().Format("20060102"))
	k.SetString("Comments", common.Description)
	k.SetDWord("NoModify", 1)
	k.SetDWord("NoRepair", 1)
	k.SetDWord("EstimatedSize", uint32(size/1024))
	logln("registered uninstaller")
}

// BizManager was previously called ClosingPack. Remove the old program (not its data)
// so users are not left with two copies in the Start menu.
func removeOldClosingPack(silent bool) {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		return
	}
	un := filepath.Join(base, "Programs", "ClosingPack", "Uninstall ClosingPack.exe")
	if _, err := os.Stat(un); err != nil {
		return
	}
	logln("removing old ClosingPack", un)
	cmd := exec.Command(un, "/S")
	cmd.Dir = filepath.Dir(un)
	if err := cmd.Run(); err != nil {
		logln("old uninstall failed", err)
	}
}
