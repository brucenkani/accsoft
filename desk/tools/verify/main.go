package main
import ("fmt";"os";"debug/pe";"github.com/tc-hib/winres";"github.com/tc-hib/winres/version")
func main(){
 f,_:=os.Open(os.Args[1]); p,err:=pe.NewFile(f); if err!=nil{panic(err)}
 fmt.Println("PE machine",p.Machine,"sections",len(p.Sections))
 f.Seek(0,0); rs,err:=winres.LoadFromEXE(f); if err!=nil{panic(err)}
 rs.WalkType(winres.RT_GROUP_ICON,func(id winres.Identifier,l uint16,d []byte)bool{fmt.Println("group icon",id,l,len(d));return true})
 n:=0; rs.WalkType(winres.RT_ICON,func(id winres.Identifier,l uint16,d []byte)bool{n++;return true}); fmt.Println("icon images",n)
 rs.WalkType(winres.RT_VERSION,func(id winres.Identifier,l uint16,d []byte)bool{vi,_:=version.FromBytes(d); for lang,t:=range vi.Table(){ fmt.Println("lang",lang,t)}; return true})
 rs.WalkType(winres.RT_MANIFEST,func(id winres.Identifier,l uint16,d []byte)bool{fmt.Println("manifest bytes",len(d));return true})
}
