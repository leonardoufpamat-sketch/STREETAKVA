// Race-only Canvas 2D artwork. Distances stay in simulation units.
const art=(()=>{
 const tile=document.createElement('canvas'),g=tile.getContext('2d')
 tile.width=1024;tile.height=1440
 let surface=-1,seed=42
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 function pave(){
  const kind=track===2||track===3?track:0
  if(surface===kind)return
  surface=kind;seed=184
  const sand=track===3,night=track===2
  const data=g.createImageData(1024,1440),bytes=data.data
  const base=sand?[204,152,96]:night?[44,49,66]:[81,84,91]
  for(let x=0;x<1024;x++){
   const lane=Math.abs(x-512),rut=(lane+140)%280-140
   const light=4*sin(x*.03)-15*Math.exp(-((Math.abs(rut)-53)**2)/460)-Math.max(0,lane-355)*.12
   for(let y=0;y<1440;y++){
    const i=(y*1024+x)*4,n=(random()-.5)*26+light+3*sin(y*.022+x*.007)
    for(let k=0;k<3;k++)bytes[i+k]=base[k]+n
    bytes[i+3]=255
   }
  }
  g.putImageData(data,0,0)
  for(let j=0;j<64;j++){
   let x=100+random()*810,y=random()*1440
   if(!sand&&j%9===0){g.fillStyle='#10192630';g.fillRect(x,y,60+random()*95,40+random()*90)}
   g.beginPath();g.moveTo(x,y)
   for(let k=0;k<10;k++)g.lineTo(x+=random()*22-12,y+=random()*11)
   g.strokeStyle=sand?'#ffedb439':'#10152070';g.lineWidth=random()*2;g.stroke()
  }
  for(let j=0;j<7;j++){
   const x=220+random()*520,y=random()*1440,h=random()*240-120
   for(let dx of [-50,50]){
    g.beginPath();g.moveTo(x+dx,y);g.quadraticCurveTo(x+dx+h,y+116,x+dx+h,y+276)
    g.lineWidth=9;g.strokeStyle='#08091132';g.stroke()
   }
  }
 }
 function pavement(proj,z,d){
  const steps=z<3?5:z<10?2:1
  for(let i=0;i<steps;i++){
   const [x,y,r]=proj(z+i/steps),[X,Y,R]=proj(z+(i+1)/steps)
   if(Y>485||y<Y)continue
   const h=30/steps
   c.drawImage(tile,96,(47-d%48)*30+(steps-i-1)*h,832,h,(x+X)/2-208*(r+R),Y-.35,416*(r+R),y-Y+1.1)
  }
 }
  const grove=document.createElement('canvas'),b=grove.getContext('2d')
 grove.width=1200;grove.height=190
 let ready=false
 function horizon(H,p,turn){
  if(!ready&&scenery.naturalWidth){
   for(let j=0;j<45;j++){
    const x=random()*1200,w=80+random()*110
    b.drawImage(scenery,0,0,627,615,x,202-w+18*Math.sin(x*.02),w,w)
   }
   ready=true
  }
  const off=-(p.s*(5/3)%600)-turn*98
  c.save();c.globalAlpha=track===2?.22:.58
  for(let i=-1;i<=2;i++)c.drawImage(grove,off+i*600,H-58,620,85)
  c.restore()
  const haze=c.createLinearGradient(0,H-65,0,H+55)
  haze.addColorStop(0,'#00000000');haze.addColorStop(.66,track===2?'#9581bd35':'#fff2d84a');haze.addColorStop(1,'#00000000')
  rect(-60,H-65,1080,120,haze)
 }
 function verge(x,y,s,d,side,z){
  const u=x+side*590*s
  if(u< -340*s-50||u>1010+340*s)return
  const gust=sin(now*.003+d)+Math.max(0,1-Math.abs(z)/12)*player.v*.069
  c.save();c.translate(u,y);c.scale(side*s,s)
  oval(85,0,174,10,'#15241948')
  if(d%24===0){
   rect(0,-221,5,221,'#c9bfa2')
   for(let i=0;i<9;i++){
    const h=sin(now*.006+d-i*.63)*6
    rect(i*10,-219+h,11,49,i<3?'#a62629':i<6?'#fff3cf':'#204671')
   }
  }
  for(let j=0;j<13;j++){
   const a=-55+j*14,h=10+14*sin(j*31+d)**2
   poly(track===3?'#b58b46':j%2?'#44612f':'#91a752',a,0,a+gust*5+j%5,-h,a+7,0)
   if(j%6===0)oval(a+gust*5,-h,3,3,'#f8ce74')
  }
  c.restore()
 }
 function crowd(u,y,w,d){
  if(w<83)return
  for(let j=0;j<5;j++){
   const x=u+w*(j-2)*.144,Y=y-w*.14,k=w/510,t=sin(now*.006+j+d)
   oval(x,Y,k*21,k*23,'#192237')
   oval(x,Y-23*k,k*12,k*13,'#c48860')
   oval(x,Y-32*k,k*14,k*7,colors[j%4])
   poly('#1b2436',x+10*k,Y,x+26*k,Y-36*k+t*18*k,x+34*k,Y-33*k+t*18*k,x+20*k,Y+5*k)
   oval(x+30*k,Y-37*k+t*18*k,k*6,k*8,'#d29460')
  }
 }
 function atmosphere(p){
  const night=track===2
  const tint=c.createLinearGradient(0,0,0,480)
  tint.addColorStop(0,night?'#0b154055':'#ffdca51a')
  tint.addColorStop(.57,night?'#12245840':'#ffdb8706')
  tint.addColorStop(1,night?'#070d2950':'#0a152928')
  rect(-65,-40,1100,570,tint)
  for(let i=0;i<24;i++){
   const r=((p.s*.021+i*.371)%1),x=480+sin(i*124)*780*r+sin(now*.001+i)*17
   const y=146+(i%7-2)*60*r
   rect(x,y,1+r*2,1+r,night?'#ff984678':'#fff1a564')
  }
 }
 function pilot(q,s){
  const dir=q.look?0:Math.abs(q.turn)<.38?1:q.turn<0?2:3
  const steer=q.turn,load=q.slow?1:q.boost?-.65:0
  const buzz=sin(now*.048+q.i)*(.25+q.v*.009),jolt=q.bump?sin(now*.045)*3:0
  const a=[0,330,656,984,1312],b=[0,294,590,899,1199]
  c.save()
  c.scale(s,s);c.translate(0,75-9+buzz+jolt+sin(q.s*1.7)*(track===3?1.8:.8))
  c.rotate(steer*.028+jolt*.013)
  // Anchor the driver at the seat. Steering poses already include hands and wheel.
  const split=dir===1?.51:.46,top=-152.72
  function band(from,to){
   const h=b[q.i+1]-b[q.i]
   c.drawImage(sheet,a[dir],b[q.i]+h*from,a[dir+1]-a[dir],h*(to-from),-83,top*(1-from),166,-top*(to-from))
  }
  band(split,1)
  c.save()
  const pivot=top*(1-split)
  c.translate(0,pivot);c.transform(1,0,steer*.082,1-load*.045,0,0);c.translate(0,-pivot)
  band(.324,split+.012)
  c.translate(0,top*.676);c.transform(1,0,.044*steer+.018*sin(now*.004),1+.012*sin(now*.008),0,0);c.translate(0,-top*.676)
  band(0,.338)
  c.restore()
  if(q.i===2){
   const x=166*[.145,.003,.182,-.18][dir],y=-166*[.225,.27,.27,.27][dir]
   oval(x,y,15,15,'#ffdc65');oval(x,y,13,13,'#292032')
   label('★',x,y+6,18,gold)
  }
  if((dir===2||dir===3)&&s>.32){
   const side=dir===2?-1:1
   for(const [x,y,r] of [[62,-46,9],[25,-25,11]]){
    for(let j=0;j<5;j++){
     const phase=q.s*1.8+j*1.2566
     oval(side*(x+r*.52*sin(phase)),y+r*Math.cos(phase),1.1,1.7,'#f6f4dcbb')
    }
   }
  }
  if(dir===1&&s>.23){
   for(const side of [-1,1]){
    const x=side*51
    for(let j=0;j<4;j++){
     const y=-52+((q.s*22+j*9)%36)
     rect(x-8,y,16,1.5,'#b7b6b326')
    }
    if(track===3||Math.abs(q.x)>.86){
     for(let j=0;j<12;j++)rect(x+7*sin(j*31),-14-j*2,2+j%3,2,'#b4854c99')
    }
    if(q.slow||track===2)oval(side*27,-34,11,5,'#ff472c6e')
    if(q.i!==2){
     const y=-20+buzz
     oval(side*11,y,9.8,9.8,'#241d1e')
     oval(side*11,y-1,8.9,8.9,'#aba7a1')
     oval(side*11,y,7.2,7.2,'#17141b')
     oval(side*11,y+1,5,5,q.boost?'#ffe688':'#090a10')
    }
   }
  }
  c.restore()
 }
 function spray(q,x,y,s){
  if(q.jump||q.v<5)return
  const dirt=Math.abs(q.x)>.86,sand=track===3
  if(!dirt&&!sand&&!q.charge&&!q.bump)return
  for(let j=0;j<16;j++){
   const t=(now*.0025+j*.137)%1,k=j%2?1:-1
   const X=x+(k*(50+24*t)-q.turn*t*39)*s,Y=y+s*(t*43-22*sin(t*3.14)-13)
   c.globalAlpha=(1-t)*.54
   oval(X,Y,(3+t*13)*s,(3+t*10)*s,dirt?'#916b40':sand?'#efc289':'#d3d6db')
   if(dirt||sand)rect(X,Y-23*t*s,5*s,4*s,'#56331c')
   if(q.bump)rect(X,Y-48*t*s,6*s,2*s,'#ffbc50')
  }
  c.globalAlpha=1
 }
 return {pave,pavement,verge,horizon,crowd,atmosphere,pilot,spray}
})()
