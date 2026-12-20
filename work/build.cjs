require('fs').mkdirSync('outputs',{recursive:true})
const fs=require("fs"),read=s=>fs.readFileSync("work/"+s,"utf8")
fs.writeFileSync("outputs/介休一中·校园漫游.html",read('page.html').replace('/*THREE*/',()=> '/*'+read('license.txt')+'*/\n'+read('three.js')).replace('/*CODE*/',()=>read('scene.js').replace(/INK_([0-8])/g,(_,i)=>fs.readFileSync('work/ink'+i+'.png').toString('base64')).replace('GATE_CONTOURS',()=>read('glyphs.json')).replace(/ATLAS_(\w+)/g,(_,id)=>fs.readFileSync('work/'+id+'.jpg').toString('base64'))+'\n'+read('play.js')+'\n'+read('basketball.js')+'\n'+read('heli.js')))
