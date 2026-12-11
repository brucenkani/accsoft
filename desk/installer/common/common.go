// Package common holds product constants shared by the installer and uninstaller.
package common

import (
	"os"
	"path/filepath"
)

const (
	Product     = "BizManager"
	Version     = "1.29.2"
	Publisher   = "BizManager (bizmanager.co.za)"
	ExeName     = "BizManager.exe"
	Uninstaller = "Uninstall BizManager.exe"
	UninstKey   = `Software\Microsoft\Windows\CurrentVersion\Uninstall\BizManager`
	Description = "Accounting, payroll and IFRS 18 financial statements"
)

// InstallDir is the per-user install location (no administrator rights needed),
// the same place Windows itself uses for per-user apps.
func InstallDir() string {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		base = filepath.Join(os.Getenv("USERPROFILE"), "AppData", "Local")
	}
	return filepath.Join(base, "Programs", Product)
}
