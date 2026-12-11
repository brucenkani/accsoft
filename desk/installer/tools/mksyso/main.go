// mksyso writes a Windows resource object (.syso) with icon, manifest and version info.
// usage: mksyso <icon.ico> <out.syso> <FileDescription> <OriginalFilename> <version>
package main

import (
	"os"

	"github.com/tc-hib/winres"
	"github.com/tc-hib/winres/version"
)

func main() {
	a := os.Args[1:]
	rs := &winres.ResourceSet{}
	f, err := os.Open(a[0])
	if err != nil {
		panic(err)
	}
	icon, err := winres.LoadICO(f)
	if err != nil {
		panic(err)
	}
	rs.SetIcon(winres.ID(1), icon)
	rs.SetManifest(winres.AppManifest{
		Identity:            winres.AssemblyIdentity{Name: "BizManager." + a[3], Version: [4]uint16{1, 0, 0, 0}},
		Description:         a[2],
		Compatibility:       winres.Win7AndAbove,
		ExecutionLevel:      winres.AsInvoker,
		DPIAwareness:        winres.DPIPerMonitorV2,
		UseCommonControlsV6: true,
	})
	vi := version.Info{}
	vi.SetFileVersion(a[4])
	vi.SetProductVersion(a[4])
	for k, v := range map[string]string{version.ProductName: "BizManager", version.FileDescription: a[2], version.CompanyName: "BizManager", version.OriginalFilename: a[3], version.LegalCopyright: "© BizManager"} {
		vi.Set(0x0409, k, v)
	}
	rs.SetVersionInfo(vi)
	out, err := os.Create(a[1])
	if err != nil {
		panic(err)
	}
	if err := rs.WriteObject(out, winres.ArchAMD64); err != nil {
		panic(err)
	}
	out.Close()
}
