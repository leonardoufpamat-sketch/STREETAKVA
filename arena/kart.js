// Isolated kart relay. The host simulates the race; guests send controls only.
const {WebSocketServer}=require('ws')
const {randomInt}=require('node:crypto')
const sockets=new WebSocketServer({noServer:true,maxPayload:16384})
const rooms=new Map()
function send(s,d){if(s?.readyState===1&&s.bufferedAmount<32768)s.send(JSON.stringify(d))}
function upgrade(req,sock,head){
 sockets.handleUpgrade(req,sock,head,s=>{
  let room,id,last=0,count=0
  const reject=reason=>{send(s,{reject:reason});s.close()}
  s.on('error',()=>s.terminate())
  s.alive=true;s.on('pong',()=>s.alive=true)
  s.on('message',buf=>{
   const t=Date.now()
   if(t-last>1000){count=0;last=t}
   if(++count>90)return s.close()
   let d
   try{d=JSON.parse(buf)}catch{return s.close()}
   if(!d||typeof d!=='object')return
   if(!room){
    if(!Number.isInteger(d.pick)||d.pick<0||d.pick>=16)return s.close()
    id=d.pick
    if(d.create){
     if(rooms.size>=64)return reject('Servidor cheio.')
     let code
     do{code=String(randomInt(10000,100000))}while(rooms.has(code))
     room={code,host:s,members:new Map()};rooms.set(code,room)
    }else{
     const r=rooms.get(d.code)
     if(!r||r.started)return reject('Sala inexistente ou já em corrida.')
     if(r.members.size>=4)return reject("Sala cheia.")
     if(r.members.has(id))return reject('Piloto ocupado. Escolha outro na garagem.')
     room=r
    }
    room.members.set(id,s)
    send(s,{code:room.code})
    if(s!==room.host)send(room.host,{join:id})
    return
   }
   if(s===room.host){
    if(Array.isArray(d.cars)&&d.cars.length===4)room.started=true
    else if(typeof d.text!=='string')return
    for(const ws of room.members.values())if(ws!==s)send(ws,d)
   }else if(Array.isArray(d.keys)&&buf.length<256)send(room.host,{id,keys:d.keys,action:d.action})
  })
  s.on('close',()=>{
   if(!room)return
   room.members.delete(id)
   if(room.host===s){rooms.delete(room.code);for(const ws of room.members.values())ws.close()}
   else send(room.host,{left:id})
  })
 })
}
setInterval(()=>{for(const ws of sockets.clients){if(!ws.alive)ws.terminate();else{ws.alive=false;ws.ping()}}},15000).unref()
module.exports=upgrade
