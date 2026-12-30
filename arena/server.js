'use strict'
const http=require('node:http'),fs=require('node:fs'),cp=require('node:child_process'),{WebSocketServer}=require('ws')
const admin='/engine/',play='/',port=Number(process.env.PORT||8350)
const engines=new Set()
// The referee needs frame geometry and rules only. Phones retain all original art.
const gzip=require('node:zlib').gzipSync
const game=gzip(fs.readFileSync('index.html'),{level:2})
function referee(){
 const pixel='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
 const html=fs.readFileSync('index.html','utf8')
  .replace(/assets47\/[0-9a-f]+\.(png|jpeg|webp)/g,pixel)
  .replace(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/g,pixel)
  .replace(/data:audio\/mpeg;base64,[A-Za-z0-9+/=]+/g,'')
  .replace(/'SUQz[A-Za-z0-9+/=]{1000,}'/g,"''")
  .replace('await prepare13().catch(()=>poses13.length=0);','')
 return gzip(html,{level:2})
}
const simulation=referee()
console.log('Referee bytes',simulation.length)
const {randomInt,randomUUID}=require('node:crypto')
const rooms=new Map(),queue=[],scores=new Map()
let serial=0,maxPick=0
function post(ws,data){if(ws?.readyState===1&&ws.bufferedAmount<65536)ws.send(JSON.stringify(data))}
function cast(r,data){for(const p of r.people)post(p.ws,data)}
function lobby(r){
 const players=r.people.map(({name,pick,team,ok,ms,ws})=>({name,pick,team,ok,ms,online:!!ws}))
 r.people.forEach((p,i)=>post(p.ws,{lobby:true,code:r.code,n:r.n,players,you:i,stage:r.stage,queue:queue.indexOf(r)+1,round:r.round,champ:r.champ,duel:r.match?.map(x=>x.name)}))
}
function enqueue(r){
 if(queue.includes(r))return
 r.stage='queue';queue.push(r);lobby(r);advance()
}
function advance(){
 const engine=[...engines].find(w=>!w.room&&w.readyState===1)
 if(!engine||!queue.length)return
 const r=engine.room=queue.shift()
 r.engine=engine
 r.stage='fight';r.id=++serial;r.last=Date.now()
 r.match=r.n===4?[0,1,0,1].map((team,j)=>r.people.filter(p=>p.team===team)[j>>1]):r.pool.splice(0,2)
 lobby(r)
 r.match.forEach((p,i)=>post(p.ws,{start:i,id:r.id,size:r.match.length}))
 post(engine,{start:r.match.map(p=>p.pick),id:r.id})
}
function release(r){
 if(!r.engine)return
 post(r.engine,{stop:true});r.engine.room=null;r.engine=null
}
function reset(r){
 release(r)
 clearTimeout(r.timer)
 if(queue.includes(r))queue.splice(queue.indexOf(r),1)
 r.stage='lobby';r.match=null;r.round='';r.people.forEach(p=>p.ok=false)
 lobby(r);advance()
}
function finish(r,s){
 release(r)
 const names=r.match.map(p=>p.name),result=s.result
 const report={names,result,damage:names.map((_,i)=>s.stats[i]?.damage||0),date:Date.now()}
 r.match.forEach((p,i)=>{
  const row=scores.get(p.key)||{name:p.name,w:0,l:0,d:0}
  row.name=p.name;row[result===2?'d':result===i%2?'w':'l']++
  scores.set(p.key,row);post(p.ws,{report,seat:i})
 })
 if(scores.size>2000)scores.delete(scores.keys().next().value)
 r.stage='result'
 if(r.n===8){
  if(result===2)r.pool.unshift(...r.match)
  else r.wins.push(r.match[result])
  if(!r.pool.length){
   if(r.wins.length===1)r.champ=r.wins[0].name
   else{r.pool=r.wins;r.wins=[];r.round=r.pool.length===4?'Semifinais':'Final'}
  }
 }
 lobby(r)
 r.timer=setTimeout(()=>{if(r.n===8&&!r.champ)enqueue(r);else reset(r)},6500)
 advance()
}
function remove(p){
 const r=p.room
 clearTimeout(p.timer);p.ws=null;r.people=r.people.filter(x=>x!==p)
 if(r.stage!=='lobby'){cast(r,{note:'Um jogador saiu. Monte a sala de novo.'});reset(r)}
 if(!r.people.length)rooms.delete(r.code);else lobby(r)
}
function join(ws,d){
 if(typeof d.code!=='string'||!/^([0-9]{6}|PUBLIC|NEW)$/.test(d.code))return
 let code=d.code
 if(code==='NEW')do{code=String(randomInt(100000,1000000))}while(rooms.has(code))
 let r=rooms.get(code)
 if(!r&&(d.code==='NEW'||code==='PUBLIC')&&rooms.size<80){
  r={code,n:code==='PUBLIC'?4:[2,4,8].includes(d.n)?d.n:4,people:[],stage:'lobby'}
  rooms.set(code,r)
 }
 if(!r)return post(ws,{fail:'Sala não encontrada.'})
 let p=r.people.find(p=>p.key===d.key)
 if(!p){
  if(r.people.length>=r.n)return post(ws,{fail:'Sala cheia.'})
  const key=typeof d.key==='string'&&/^[a-f0-9-]{36}$/.test(d.key)?d.key:ws.key
  const name=String(d.name||'Jogador').replace(/[^\p{L}\p{N} ._-]/gu,'').trim().slice(0,16)||'Jogador'
  p={room:r,name,key,pick:0,team:+(r.people.filter(x=>!x.team).length>=2||r.people.filter(x=>x.team).length<r.people.filter(x=>!x.team).length)}
  r.people.push(p)
 }
 if(p.ws)p.ws.close(4001)
 clearTimeout(p.timer);ws.p=p;p.ws=ws;post(ws,{key:p.key,code})
 lobby(r)
 if(r.stage==='fight'&&r.match.includes(p))post(ws,{start:r.match.indexOf(p),id:r.id,size:r.match.length})
}
function client(ws,d){
 if(d.rank)return post(ws,{rank:[...scores.values()].sort((a,b)=>b.w-a.w||a.l-b.l).slice(0,30)})
 if(!ws.p){if(d.join)join(ws,d);return}
 const p=ws.p,r=p.room
 if(p.ws!==ws)return
 if(d.leave){remove(p);ws.close();return}
 if(r.stage==='lobby'){
  if(Number.isInteger(d.pick)&&d.pick>=0&&d.pick<maxPick){p.pick=d.pick;p.ok=false}
  if(d.switch&&r.n===4&&r.people.filter(q=>q.team!==p.team).length<2){p.team^=1;p.ok=false}
  if(d.swapTeam&&r.n===4){
   const other=r.people[d.swapTeam-1]
   if(other&&other.team!==p.team){p.want=other;if(other.want===p){other.team^=1;p.team^=1;p.ok=other.ok=false;r.people.forEach(x=>x.want=null)}else post(other.ws,{note:p.name+' quer trocar. Toque no nome para aceitar.'})}
  }
  if(d.ready)p.ok=!p.ok
  if(r.people.length===r.n&&r.people.every(q=>q.ok&&q.ws)){
   r.champ='';r.pool=r.people.slice();r.wins=[];r.round=r.n===8?'Quartas de final':''
   enqueue(r)
  }else lobby(r)
 }else if(r.engine&&r.id===d.id){
  const i=r.match.indexOf(p)
  if(i>=0)post(r.engine,{i,id:r.id,mask:Number.isInteger(d.mask)?d.mask&127:undefined,frame:Number.isSafeInteger(d.frame)?d.frame:0,duo:!!d.duo,call:Number.isSafeInteger(d.call)?d.call:0})
 }
}
function httpServer(local){
 const wss=new WebSocketServer({noServer:true,maxPayload:local?65536:1024,perMessageDeflate:false})
 const srv=http.createServer((req,res)=>{
  const path=req.url.split('?')[0]
  res.setHeader('Cache-Control','no-store')
  if(/^\/assets47\/[0-9a-f]{16}\.(png|jpeg|webp)$/.test(path)&&fs.existsSync('.'+path)){
   res.setHeader('Content-Type','image/'+path.split('.').pop());res.setHeader('Cache-Control','public,max-age=31536000,immutable')
   return fs.createReadStream('.'+path).pipe(res)
  }
  if(local&&path==='/workers')return res.end('<!doctype html><style>body{margin:0;display:flex}iframe{width:48vw;height:85vh;border:0}</style><iframe src="/engine/game/#central"></iframe><iframe src="/engine/game/#central"></iframe>')
  if(path==='/kart-health')return res.end('kart57')
  if(['/kart.html','/kart56.png','/pista57.png','/assets47/paquito52.png'].includes(path)){
   res.setHeader('Content-Type',path.endsWith('.png')?'image/png':'text/html; charset=utf-8')
   return fs.createReadStream('.'+path).pipe(res)
  }
  if(path==='/health')return res.end(engines.size===2?'ready':'starting')
  if(path.endsWith('/peerjs.min.js')){res.setHeader('Content-Type','application/javascript');return res.end(fs.readFileSync('peerjs.min.js'))}
  if(['/manifest.webmanifest','/apple-touch-icon.png','/icons/akva-32.png','/icons/akva-180.png','/icons/akva-192.png','/icons/akva-512.png'].includes(path)&&fs.existsSync('.'+path)){res.setHeader('Content-Type',path.endsWith('png')?'image/png':'application/manifest+json');return res.end(fs.readFileSync('.'+path))}
  if(path==='/'||path==='/engine/game/'||path==='/index.html'){
   res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Content-Encoding','gzip');return res.end(local?simulation:game)
  }
  res.writeHead(404);res.end()
 })
 srv.on('upgrade',(req,sock,head)=>{
  if(![...['http://','https://'].map(x=>x+req.headers.host),...local?[]:['https://leonardoufpamat-sketch.github.io']].includes(req.headers.origin))return sock.destroy()
  if(!local&&req.url==='/kart')return require('./kart.js')(req,sock,head)
  if(req.url!=='/ws')return sock.destroy()
  wss.handleUpgrade(req,sock,head,ws=>{
   ws.on('error',()=>ws.terminate())
   if(local){
    if(engines.size>=2)return ws.close()
    ws.on('message',raw=>{
     const d=JSON.parse(raw)
     if(d.init){engines.add(ws);maxPick=d.init;console.log('Central V47 pronta');advance();return}
     const r=ws.room
     if(!r||d.id!==r.id||!d.state)return
     r.last=Date.now()
     for(const p of r.match)post(p.ws,d)
     if(d.state.result!=null)finish(r,d.state)
    })
    ws.on('close',()=>{engines.delete(ws);if(ws.room)reset(ws.room)})
    return
   }
   ws.key=randomUUID();let count=0,when=0
   ws.on('message',raw=>{
    if(Date.now()-when>1000){when=Date.now();count=0}
    if(++count>120)return
    try{const d=JSON.parse(raw);if(d&&typeof d==='object')client(ws,d)}catch{}
   })
   ws.on('pong',()=>{ws.misses=0;if(ws.p)ws.p.ms=Date.now()-ws.pingAt})
   ws.misses=0
   ws.on('close',()=>{
    const p=ws.p
    if(!p||p.ws!==ws)return
    p.ws=null;p.ok=false
    if(p.room.engine)post(p.room.engine,{i:p.room.match.indexOf(p),id:p.room.id,mask:0,frame:0})
    if(p.room.stage==='queue')reset(p.room)
    p.timer=setTimeout(()=>remove(p),20000);lobby(p.room)
   })
  })
 })
 if(!local)setInterval(()=>{
  for(const ws of wss.clients){if(ws.misses++>=3)ws.terminate();else{ws.pingAt=Date.now();ws.ping()}}
  for(const r of rooms.values())lobby(r)
  for(const w of engines)if(w.room&&Date.now()-w.room.last>12000)reset(w.room)
 },2500)
 return srv
}
httpServer(false).listen(port,'0.0.0.0')
httpServer(true).listen(0,'127.0.0.1',function(){
 const url='http://127.0.0.1:'+this.address().port+'/workers'
 function start(){
  const engine=cp.spawn('chromium',['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--mute-audio','--no-first-run','--disable-background-networking','--disable-background-timer-throttling','--disable-renderer-backgrounding','--user-data-dir=/tmp/arena-engine-'+port,url],{stdio:'ignore'})
  engine.on('exit',()=>setTimeout(start,2000))
  engine.on('error',e=>console.error(e.message))
 }
 start()
})
