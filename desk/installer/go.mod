module closingpack/installer
go 1.21
require github.com/tc-hib/winres v0.0.0
require (
	github.com/nfnt/resize v0.0.0 // indirect
	golang.org/x/image v0.12.0 // indirect
	golang.org/x/text v0.13.0 // indirect
)
replace github.com/tc-hib/winres => /tmp/gtest/winres
replace github.com/nfnt/resize => /tmp/gtest/resize
replace golang.org/x/image => /tmp/gtest/ximage
replace golang.org/x/text => /tmp/gtest/xtext
