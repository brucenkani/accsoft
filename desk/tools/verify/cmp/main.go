package main
import ("bytes";"debug/pe";"fmt";"os")
func main(){
 a,_:=pe.Open(os.Args[1]); b,_:=pe.Open(os.Args[2])
 fmt.Printf("entry %x %x\n", a.OptionalHeader.(*pe.OptionalHeader64).AddressOfEntryPoint, b.OptionalHeader.(*pe.OptionalHeader64).AddressOfEntryPoint)
 for i,s:=range a.Sections{ t:=b.Sections[i]; da,_:=s.Data(); db,_:=t.Data(); fmt.Printf("%-8s va %8x/%8x size %9d/%9d identical=%v\n",s.Name,s.VirtualAddress,t.VirtualAddress,s.Size,t.Size,bytes.Equal(da,db)) }
}
