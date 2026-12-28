const fs=require('fs'),{execFileSync}=require('child_process')
const [ff,source]=process.argv.slice(2)
let ass=`[Script Info]
ScriptType: v4.00+
PlayResX: 1600
PlayResY: 720
[V4+ Styles]
Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding
Style: Title,Microsoft YaHei,54,&H00FFFFFF,&H00FFFFFF,&H60371B07,&H80371B07,-1,0,0,0,100,100,4,0,1,1,2,1,0,0,0,1
Style: Small,Microsoft YaHei,21,&H009BE6FF,&H00FFFFFF,&H60371B07,&H80371B07,-1,0,0,0,100,100,3,0,1,1,1,1,0,0,0,1
[Events]
Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text
`
const ts=n=>'0:00:'+String(n).padStart(2,'0')+'.00'
const shots=[['介休一中','JIE XIU   /   DIGITAL CAMPUS'],['银杏落满来时路','01    心声广场'],['上课铃响之前','02    介子楼'],['穿过熟悉的连廊','03    教学楼群'],['再跑一圈吧','04    田径场'],['在礼堂前等你','05    大礼堂'],['欢迎回到介休一中','校园漫游    /    刘江涛   任嘉鑫   裴雨哲']]
shots.forEach(([title,caption],i)=>{
 for(const [style,str,y] of [['Title',title,630],['Small',caption,556]]){
 const tag=i===6?'\\an5\\pos(800,'+(style==='Title'?330:402)+')':'\\move(62,'+y+',92,'+y+',0,1000)'
 ass+='Dialogue: 0,'+ts(i*4)+','+ts(i*4+4)+','+style+',,0,0,0,,{'+tag+'\\fad(420,360)}'+str+'\n'
 }
})
fs.writeFileSync('outputs/reel.ass',ass)
const inputs=shots.flatMap((_,i)=>['-framerate','30','-i','outputs/reel/'+i+'-%d.jpg'])
execFileSync(ff,['-y','-loglevel','error',...inputs,'-i',source,'-filter_complex',shots.map((_,i)=>'['+i+':v]').join('')+'concat=n=7:v=1:a=0,format=yuv420p,fade=in:d=0.5,fade=out:st=27:d=1,ass=outputs/reel.ass[v]','-map','[v]','-map','7:a:0','-c:a','copy','-c:v','libx264','-preset','veryfast','-crf','16','-movflags','+faststart','-t','28','outputs/校园漫游宣传片.mp4'],{stdio:'inherit'})
