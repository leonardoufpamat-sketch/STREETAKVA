'use strict'
const http=require('node:http'),fs=require('node:fs'),cp=require('node:child_process'),{WebSocketServer}=require('ws')
const admin='/engine/',play='/',port=Number(process.env.PORT||8350)
let central,guests=new Map(),ready=false
// The referee needs frame geometry and rules only. Phones retain all original art.
const gzip=require('node:zlib').gzipSync
const game=gzip(fs.readFileSync('arena.html'),{level:2})
function referee(){
 const pixel='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
 const html=fs.readFileSync('arena.html','utf8')
  .replace(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/g,pixel)
  .replace(/data:audio\/mpeg;base64,[A-Za-z0-9+/=]+/g,'')
  .replace(/'SUQz[A-Za-z0-9+/=]{1000,}'/g,"''")
  .replace('await prepare13().catch(()=>poses13.length=0);','')
 return gzip(html,{level:2})
}
const simulation=referee()
console.log('Referee bytes',simulation.length)
function send(res,type,b){res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});res.end(b)}
function httpServer(local){
 const wss=new WebSocketServer({noServer:true,maxPayload:local?32768:2048,perMessageDeflate:false})
 const root=local?admin:play
 const srv=http.createServer((req,res)=>{
  const path=req.url
  if(path==='/health')return send(res,'text/plain',ready?'ready':'starting')
  if(path==='/peerjs.min.js')return send(res,'application/javascript',fs.readFileSync('peerjs.min.js'))
  if(path===(local?admin+'game/':play)){
   res.setHeader('Content-Encoding','gzip');return send(res,'text/html; charset=utf-8',local?simulation:game)
  }
  res.writeHead(404);res.end()
 })
 srv.on('upgrade',(req,sock,head)=>{
  if(req.url!==(local?admin+'game/ws':play+'ws')||!['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin))return sock.destroy()
  wss.handleUpgrade(req,sock,head,ws=>{
   ws.on('error',()=>ws.terminate())
   ws.alive=true;ws.on('pong',()=>ws.alive=true)
   if(local){
    if(central)return ws.close(4001)
    central=ws;ready=true;console.log('Central conectada.')
    ws.on('message',raw=>{
     const g=guests.get(raw[0]-48)
     if(g?.readyState===1&&g.bufferedAmount<65536)g.send(raw.subarray(1).toString())
    })
    ws.on('close',()=>{central=null;ready=false;for(const g of guests.values())g.close(4000);guests.clear()})
   }else{
    if(!central||central.readyState!==1||!ready)return ws.close(4002)
    const seat=[0,1,2,3].find(i=>!guests.has(i))
    if(seat==null)return ws.close(4001)
    guests.set(seat,ws);central.send(seat+'JOIN');ws.send('SEAT'+seat)
    console.log('J'+(seat+1)+' entrou.')
    let time=Date.now(),count=0
    ws.on('message',raw=>{
     if(Date.now()-time>1000){time=Date.now();count=0}
     if(++count>160||!central||guests.get(seat)!==ws)return
     try{
      const p=JSON.parse(raw.toString())
      if(!p||Array.isArray(p)||typeof p!=='object')return
      if(p.pick&&(!Array.isArray(p.pick)||p.pick.length!==1))return
      if(p.mask!=null&&!Number.isInteger(p.mask))return
      central.send(seat+JSON.stringify(p))
     }catch{}
    })
    ws.on('close',()=>{
     if(guests.get(seat)!==ws)return
     console.log('J'+(seat+1)+' saiu. Reiniciando a sala.')
     ready=false;central?.close(4000)
    })
   }
  })
 })
 setInterval(()=>{for(const ws of wss.clients){if(!ws.alive)ws.terminate();else{ws.alive=false;ws.ping()}}},15000).unref()
 srv.on('error',e=>{console.error('Nao foi possivel abrir a porta. Feche outra central ou verifique a rede.',e.message);process.exit(1)})
 return srv
}

httpServer(false).listen(port,'0.0.0.0')
httpServer(true).listen(0,'127.0.0.1',function(){
 const url='http://127.0.0.1:'+this.address().port+admin+'game/#central'
 function start(){
  const engine=cp.spawn('chromium',['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--mute-audio','--no-first-run','--disable-background-networking','--disable-background-timer-throttling','--disable-renderer-backgrounding','--user-data-dir=/tmp/arena-engine-'+port,url],{stdio:'ignore'})
  engine.on('exit',()=>setTimeout(start,2000))
  engine.on('error',e=>console.error(e.message))
 }
 start()
})
