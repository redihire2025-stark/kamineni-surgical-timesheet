const fs=require('fs');
const js=fs.readFileSync('bundle.js','utf8').replace(/<\/script/g,'<\\/script');
fs.writeFileSync('index.html',fs.readFileSync('shell.html','utf8').replace('/*APP*/',()=>js));
