const {chromium}=require('playwright'),fs=require('fs');
(async()=>{
const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',args:['--enable-unsafe-swiftshader']})
const page=await b.newPage({viewport:{width:800,height:500},deviceScaleFactor:process.env.HD?2:1})
page.on('pageerror',e=>console.error(e.message))
await page.goto(require('url').pathToFileURL(process.cwd()+'/outputs/介休一中·校园漫游.html').href)
await page.waitForFunction(()=>window.ready,null,{timeout:90000})
await page.evaluate(()=>{document.getElementById('mini').style.visibility='hidden';for(let e of document.body.children)if(e!==render.domElement&&!e.contains(render.domElement))e.style.display='none'})
for(let [name,v] of Object.entries({
 net35:[-141,1.82,-102,1.35,.023,3.6],steps35:[-266,1.3,-111,1,.22,10],west35:[-260,1,-132,1.45,.81,36],
 westPlan:[-96,0,-92,0,1.55,56],westAerial:[-87,8,-91,-.84,.6,80],eastPhoto:[-30,10,-35,.78,-.235,32],thinWall:[-25,2,-33,.72,.04,10],stoneLeft:[-157.93,1.32,-248.85,0,.06,7.4],
 volleyPair:[-252,0,-50.5,1.57,1.54,43],volleyNet:[-252,1.8,-35,.44,.125,9.8],poolNear:[0,.57,-90,-.28,.31,12.4],poolSun:[0,.62,-123,2.15,.80,9.7],poolNight:[0,.62,-90,-.32,.41,10.9],poolDusk:[0,.62,-123,2.1,.31,11],poolTop:[0,.54,-34,-.035,.85,17.2],poolRow:[0,.5,-78.5,1.57,1.36,83],diningEntry:[90.25,5.82,-318,-1.57,-.072,5.45],
 garageBay:[-42,1.72,-109.65,-.86,.14,9.7],flightSide:[84.52,5.1,-322.8,-1.19,.08,6.5],entryPair:[-36,1.6,-132.1,-1.24,.08,6.2],garageNorth:[119,1,-164,3.1,.26,16],garageEast:[119,1.25,-23,.18,.21,15],fenceEast:[121,1,-33,.23,.63,32],libDoor:[-29,9,-237,-.58,-.17,33],compDoor:[37,9,-177,-.83,-.17,33],bridgeWest:[-40,3,-116.5,-1.48,.23,24],passWest:[-35,1.71,-132.7,-1.57,.03,7],redTrack:[-198,0,-330,0,1.555,196],redStairs:[84.5,5.6,-318,-1.57,.15,16],
 dining34:[81,5.13,-318,-1.5708,-.14,22.8],garden34:[-72,0,-170,0,1.55,66],glass34:[-24,6,-149,2.36,.09,10],front34:[-23,6,-133,1,.04,12],
 approach:[95,1.9,-37,0,.26,18],entrance:[-30.6,2.04,-134.6,-.52,.03,6.8],
 shedFront:[99,2,-47,0,.27,21],shedSide:[99,2,-55,.92,.38,35],shedRear:[99,1.95,-70.5,3.14,.06,7.4],
 hall33:[0,5,-201,0,.49,70],entry33:[-30.35,2.04,-134.6,0,.03,6.3],library33:[-36,4,-226,-.47,.55,38], mural30:[-40.3,2.6,-119.3,-1.57,-.045,16.8],
 blue30:[-40.3,2.6,-64.7,-1.57,-.045,16.8],
 west30:[-40.3,2,-118,-1.13,.026,12],
 art30:[-40.3,1.6,-119.3,-1.57,0,9],
 passage30:[-38,1.6,-116.5,3.17,.01,11],
 bay:[-132,20,-205,-.62,.36,18],passage:[-26,1.8,-133.17,-1.57,.04,5],library:[-30,8,-238,-.84,.38,37],wing:[38,8,-178,-.66,.34,35],lecture:[39,2,-116.5,-1.57,.28,15],confucius:[0,1.5,-179,.51,.28,11],grass32:[-76,.6,-180,1.6,.14,6],golden:[-62,1.1,-172,1.74,.09,9],lawn:[-75,1,-182,1.65,.12,10],bath29:[94,3,-379,-.68,.46,60],door29:[80,4,-378.5,-1.57,.19,26],north29:[78,0,-378,0,1.49,99],grove29:[-67,0,-172,3.14,1.48,65],judge29:[-220,0,-272,-.84,.3,21],corr29:[-31,4,-92,1.57,.39,64],glass29:[-38,3.2,-67.5,1.94,.07,15],walk29:[-38,1.6,-67.5,.11,.015,13],field29:[-198,-1,-330,1.57,1.41,163],se:[-154,0,-234,0,1.48,50],ne:[-154,0,-418,0,1.48,40],sw:[-244,0,-235,0,1.48,44],nw:[-244,0,-418,0,1.48,40],exit29:[-151,0,-249,0,1.47,38],referee:[-220,0,-272,.83,.32,20],judgeMap:[-198,0,-289,0,1.49,75],stone:[-235,2,-205,-.36,.14,10],cross:[62,0,-305,-1.57,1.5,67],theatre:[0,6,-205,.52,.55,65],tent:[-250,4,-330,1.57,.11,47],bridge:[34,2,-67,1.3,.29,25],dial:[-132,21,-205,-.74,.31,22],fence:[-270,1,-320,-.9,.12,7],paths:[-67,0,-171,3.14,1.38,72],led:[25.5,2,-5.15,-2.37,.13,12],flags:[-148.36,9,-328.6,-1.57,-.35,13],school:[-148.36,7.88,-324.1,-1.57,-.27,3.5],seats:[-149.7,-1,-298,-1.57,0,9],podium:[-148.36,3.2,-330,-1.57,.06,23],gate28:[-154,.5,-257,-2.25,.36,31],detail28:[-152,2,-251,-2.65,.11,14],front28:[-152,2,-251,2.55,.07,15],mark28:[-153.6,3,-250.5,2.62,.06,10],stairs28:[-151,.6,-256,-1.82,.27,22],plan28:[-153,0,-250,0,1.49,37],stone28:[-154,2,-249,0,.24,16],field28:[-198,-1,-330,1.57,1.31,139],exit27:[-154,-.6,-260,-2.54,.46,38],side27:[-252.5,1.2,-305,-.39,.24,12],gate27:[-153,-1,-257,-2.25,.36,30],low27:[-153,-1,-257,-2.24,.09,19],top27:[-155,0,-255,0,1.48,56],field27:[-198,-1,-330,1.57,1.31,139],west27:[-250,-.2,-305,-1.57,1.14,45],roof26:[81,4,-233,-1.85,.64,56],east:[-24,4,-302,.09,.59,20],hillside:[-23,3,-298,0,1.36,54],canteen:[76,5,-239,-1.58,.52,35],forecourt:[71,2,-237,-1.7,1.17,67],path:[-106,2,-169,3.52,.64,38],stand:[-250,1,-325,.45,.25,36],corner:[-155,0,-248,1.57,1.45,64],garden:[-42,0,-317,0,1.43,140],bath:[84,2,-398,0,.88,72],stairs:[85,3,-242,-2.4,.5,54],beds:[-72,0,-205,0,1.54,92],join:[36,0,-157,3.14,1.39,48],grove:[-72,0,-178,3.14,1.51,94],ring:[30,0,-209,3.14,1.51,166],food:[82,6,-232,-1.57,.12,18],old:[98,6,-318,-1.57,.32,56],trees:[-139,2,-354,0,.16,20]})){
 if(process.argv.length>2&&!process.argv.includes(name))continue
 if(name==="entrance")await page.setViewportSize({width:1280,height:500})
 await page.evaluate(([v,phase])=>{home();timePhase=phase;light();if(typeof v==='number')go(v);else{target.set(...v.slice(0,3));yaw=v[3];pitch=v[4];dist=v[5];dirty=true}},[v,name==="poolNight"?3:name==="poolDusk"?2:1])
 await page.waitForFunction(()=>!dirty);await page.waitForTimeout(160);await page.screenshot({path:'outputs/'+name+'.jpg',quality:92})
 if(name==='entrance')await page.setViewportSize({width:800,height:500})
}
await b.close()})().catch(e=>{console.error(e);process.exit(1)})
