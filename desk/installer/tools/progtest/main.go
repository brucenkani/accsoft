//go:build windows
package main
import ("time";"closingpack/installer/win")
func main(){
 win.RunWithProgress("ClosingPack Setup","Installing ClosingPack…",func(p *win.Progress) error{
  for i:=0;i<=40;i++{ p.Set("",float64(i)/40*0.95); time.Sleep(150*time.Millisecond) }
  p.Set("Creating shortcuts…",0.97); time.Sleep(time.Second); return nil })
}
