// brand: replaces the icon and version strings of a Windows executable.
// usage: brand <in.exe> <icon.ico> <out.exe> <ProductName> <FileDescription> <Company> <version> <OriginalFilename>
package main

import (
	"fmt"
	"os"

	"github.com/tc-hib/winres"
	"github.com/tc-hib/winres/version"
)

func must(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, "error:", err)
		os.Exit(1)
	}
}

func main() {
	a := os.Args[1:]
	in, err := os.Open(a[0])
	must(err)
	defer in.Close()
	rs, err := winres.LoadFromEXE(in)
	must(err)
	icf, err := os.Open(a[1])
	must(err)
	icon, err := winres.LoadICO(icf)
	must(err)

	// Replace every existing icon group so Explorer, the taskbar and Alt-Tab all use ours.
	type key struct {
		id   winres.Identifier
		lang uint16
	}
	var groups []key
	rs.WalkType(winres.RT_GROUP_ICON, func(id winres.Identifier, lang uint16, _ []byte) bool {
		groups = append(groups, key{id, lang})
		return true
	})
	var oldIcons []key
	rs.WalkType(winres.RT_ICON, func(id winres.Identifier, lang uint16, _ []byte) bool {
		oldIcons = append(oldIcons, key{id, lang})
		return true
	})
	for _, k := range oldIcons {
		rs.Set(winres.RT_ICON, k.id, k.lang, nil)
	}
	if len(groups) == 0 {
		groups = append(groups, key{winres.ID(1), winres.LCIDNeutral})
	}
	for _, g := range groups {
		must(rs.SetIconTranslation(g.id, g.lang, icon))
	}
	fmt.Println("icon groups replaced:", len(groups), "old icon images removed:", len(oldIcons))

	// Version information shown in Properties > Details and Task Manager.
	var vi *version.Info
	if data := firstVersion(rs); data != nil {
		vi, err = version.FromBytes(data)
		must(err)
	} else {
		vi = &version.Info{}
	}
	vi.SetFileVersion(a[6])
	vi.SetProductVersion(a[6])
	for _, kv := range [][2]string{
		{version.ProductName, a[3]}, {version.FileDescription, a[4]}, {version.CompanyName, a[5]},
		{version.FileVersion, a[6]}, {version.ProductVersion, a[6]}, {version.OriginalFilename, a[7]},
		{version.InternalName, a[3]}, {version.LegalCopyright, "© " + a[5]},
	} {
		must(vi.Set(0x0409, kv[0], kv[1]))
	}
	rs.SetVersionInfo(*vi)

	_, err = in.Seek(0, 0)
	must(err)
	out, err := os.Create(a[2])
	must(err)
	must(rs.WriteToEXE(out, in, winres.WithAuthenticode(winres.RemoveSignature)))
	must(out.Close())
	fmt.Println("written", a[2])
}

func firstVersion(rs *winres.ResourceSet) []byte {
	var d []byte
	rs.WalkType(winres.RT_VERSION, func(_ winres.Identifier, _ uint16, data []byte) bool { d = data; return false })
	return d
}
