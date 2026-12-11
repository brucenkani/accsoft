const fs=require('fs'); let h=fs.readFileSync('/home/claude/books/closing-pack.html','utf8');
h=h.replace('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js','xlsx.full.min.js').replace('https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js','chart.umd.js');
fs.writeFileSync('/tmp/claude-0/sm/prev.html','<!doctype html><meta charset=utf-8>'+h);
