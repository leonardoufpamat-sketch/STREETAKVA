// 3D race renderer. The distance and lane coordinates remain in race units.
const world3=(()=>{
const T=THREE,pi=Math.PI,tau=2*pi,V=T.Vector3
let nextWidth=0,renderer,scene,cam,route,drivers,signs,props,night,trees,level=-1,labels=[],effects3=[],fps=0,count=0,stamp=0
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,10,7),rock=new T.DodecahedronGeometry(.5),pipe=new T.CylinderGeometry(.5,.5,1,12),cone=new T.CylinderGeometry(.04,.5,1,10),ring=new T.TorusGeometry(.42,.08,6,20)
const shieldGlass=new T.MeshBasicMaterial({color:0x62eeff,transparent:true,opacity:.23}),materials=new Map(),ink=0x111626,chrome=0xc3d1de,amber=0xffbd22
function mat(color){
 if(typeof color==='object')return color
 if(!materials.has(color))materials.set(color,new T.MeshLambertMaterial({color}))
 return materials.get(color)
}
function obj(parent,geometry,color,x,y,z,w,h,d){
 const m=new T.Mesh(geometry,mat(color));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
}
const box=(g,col,...a)=>obj(g,cube,col,...a),orb=(g,col,...a)=>obj(g,ball,col,...a)
function group(g){const o=new T.Group();g.add(o);return o}
function badge(g,text,bg,fg,x,y,z,w,h){
 const a=document.createElement('canvas');a.width=512;a.height=128
 const pen=a.getContext('2d');pen.fillStyle=bg;pen.fillRect(0,0,512,128);pen.fillStyle=fg;pen.font='italic 1000 96px Arial';pen.textAlign='center';pen.fillText(text,256,99,465)
 const tex=new T.CanvasTexture(a);tex.colorSpace=T.SRGBColorSpace
 return obj(g,new T.PlaneGeometry(),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}),x,y,z,w,h,1)
}
function batch(root){
 root.updateMatrixWorld(true)
 const batches=new Map()
 root.traverse(m=>{
 if(!m.isMesh)return
 const id=m.geometry.uuid
 if(!batches.has(id))batches.set(id,[])
 batches.get(id).push(m)
 })
 root.clear()
 for(const list of batches.values()){
 const mesh=new T.InstancedMesh(list[0].geometry,mat(0xffffff),list.length)
 list.forEach((m,j)=>{mesh.setMatrixAt(j,m.matrixWorld);mesh.setColorAt(j,m.material.color)})
 root.add(mesh)
 }
}
function path(k){
 const i=k===4?0:k
 const nodes=Array.from({length:16},(_,j)=>{
 const a=(k===4?-j:j)*tau/16
 const r=1+[.13,.15,.16,.13][i]*Math.sin((3+i%2)*a+i)+.065*Math.cos(5*a+i)
 return new V(112*r*Math.sin(a),[4,6,3,9][i]*Math.sin(3*a+i)+3*Math.cos(2*a),89*r*Math.cos(a))
 })
 const spline=new T.CatmullRomCurve3(nodes,true);spline.arcLengthDivisions=1800
 const samples=spline.getSpacedPoints(L*2)
 return samples.slice(0,-1).map((v,j)=>{
 const f=samples[(j+1)%(2*L)].clone().sub(samples[(j+2*L-1)%(2*L)]).normalize()
 return {v,f,r:new V(-f.z,0,f.x).normalize()}
 })
}
function at(s,x=0){
 const f=((s*2)%(L*2)+L*2)%(L*2),a=route[Math.floor(f)],b=route[(Math.floor(f)+1)%(2*L)],u=f%1
 return a.v.clone().lerp(b.v,u).addScaledVector(a.r.clone().lerp(b.r,u),x)
}
function angle(s){
 const a=at(s+1).sub(at(s-1));return Math.atan2(-a.x,-a.z)
}
function bend(s){return clamp(Math.sin(angle(s)-angle(s+12))*3,-1,1)}
function place(g,s,x=0,h=0){
 const p=at(s,x);g.position.copy(p);g.position.y+=h
 g.rotation.order='YXZ';g.rotation.y=angle(s);g.rotation.x=Math.atan2(at(s+1).y-at(s-1).y,2)
 return g
}
function surface(){
 const a=document.createElement('canvas');a.width=a.height=512
 const c=a.getContext('2d'),im=c.createImageData(512,512)
 let seed=137
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<im.data.length;i+=4){
 const n=175+80*rand()
 im.data[i]=im.data[i+1]=im.data[i+2]=n;im.data[i+3]=255
 }
 c.putImageData(im,0,0)
 for(let x of [56,101,231,281,411,456]){
 const band=c.createLinearGradient(x-14,0,x+14,0)
 band.addColorStop(0,'#0000');band.addColorStop(.5,'#0003');band.addColorStop(1,'#0000')
 c.fillStyle=band;c.fillRect(x-14,0,28,512)
 }
 for(let j=0;j<24;j++){
  let x=rand()*512,y=rand()*512
  if(track!==3&&j%8===0){c.fillStyle='#2224';c.fillRect(x,y,34+rand()*42,18+rand()*45)}
  c.strokeStyle=track===3?'#fff3':'#0006';c.beginPath();c.moveTo(x,y)
  for(let n=0;n<10;n++)c.lineTo(x+=rand()*14-7,y+=rand()*6)
  c.stroke()
 }
 for(let x of [88,151]){
  c.beginPath();c.moveTo(x,24);c.quadraticCurveTo(x+5,170,x+140,284)
  c.lineWidth=6;c.strokeStyle='#0003';c.stroke()
 }
 const tex=new T.CanvasTexture(a);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=1
 return tex
}
function road(){
 const pavement=new T.MeshLambertMaterial({map:surface(),vertexColors:true,side:T.DoubleSide})
 for(let block=0;block<L;block+=36){
 const verts=[],cols=[],uv=[]
 function tri(a,b,d,color){const col=new T.Color(color);for(const p of [a,b,d]){verts.push(p.x,p.y,p.z);cols.push(col.r,col.g,col.b)}}
 function quad(i,u,v,col,h=0){
 const a=at(i,u),b=at(i,v),d=at(i+1,u),e=at(i+1,v)
 for(const p of [a,b,d,e])p.y+=h
 if(Math.abs(v)>25){
  b.y+=2.9+2.3*sin(i*tau/60);e.y+=2.9+2.3*sin((i+1)*tau/60)
 }
 const l=u/14+.5,r=v/14+.5,t=i/12,bottom=(i+1)/12
 uv.push(l,t,r,t,l,bottom,l,bottom,r,t,r,bottom)
 const shade=night?1:1-.19*Math.max(0,sin(i*tau/36+track))**6
 if(Math.abs(u)>7.6&&Math.abs(v)<20&&i%12<6)col=new T.Color(col).multiplyScalar(.76)
 const color=new T.Color(col).multiplyScalar(shade)
 tri(a,b,d,color);tri(d,b,e,color)
 }
 const sand=track===3
 for(let i=block;i<block+36;i++){
 const odd=(i%8)<4
 quad(i,-7,7,sand?(odd?0xd59656:0xcc8f4d):(odd?0x414855:0x444b58))
 for(let j of [-1,1]){
 quad(i,j*7,j*7.72,odd?0xf03c30:0xfff1db)
 quad(i,j*7.72,j*8.35,sand?0xa36547:0xa89177)
 quad(i,j*8.35,j*17,sand?0xb57642:0x769148)
 quad(i,j*17,j*33,sand?0xc08a53:0x557d42)
 quad(i,j*6.7,j*6.85,0xfaf8e7,.022)
 if(i%9<4)quad(i,j*2.3,j*2.39,0xeee4c9,.025)
 }
 if(i<2)for(let j=0;j<14;j++)quad(i,j-7,j-6,(j+i)%2?ink:0xffffff,.035)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.computeVertexNormals()
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const piece=new T.Mesh(geo,pavement)
 scene.add(piece);sectors.push({g:piece,i:block})
 }
 const arch=place(group(scene),0)
 for(const x of [-8,8]){box(arch,ink,x,3.7,0,.55,7.4,.65);box(arch,amber,x,3,.37,.23,6,.08)}
 box(arch,ink,0,7.1,0,17,1.85,.8);badge(arch,'AKVA   KART','#10182d','#ffd535',0,7,.42,10,1.65)
 for(let i=0;i<4;i++)for(let j=0;j<2;j++)for(const side of [-1,1])box(arch,(i+j)%2?ink:0xffffff,side*(5.6+i*.73),6.7+.78*j,.44,.74,.79,.06)
}
let flags=[],sectors=[],cards=[],atlas,skyDome
function landmarks(){
 if(!scenery.naturalWidth||cards.length)return
 atlas=new T.Texture(scenery);atlas.colorSpace=T.SRGBColorSpace;atlas.needsUpdate=true
 const paper=new T.MeshBasicMaterial({map:atlas,color:night?0x8d88aa:0xffffff,alphaTest:.44,side:T.DoubleSide})
 const cuts=[[0,0,627,615],[630,110,624,480],[0,690,627,510]]
 function card(i,x,type,w){
  const [u,v,a,b]=cuts[type],geo=new T.PlaneGeometry(w,w*b/a)
  const uv=geo.attributes.uv
  for(let k=0;k<4;k++)uv.setXY(k,(u+uv.getX(k)*a)/scenery.width,1-(v+(1-uv.getY(k))*b)/scenery.height)
  const mesh=place(new T.Mesh(geo,paper),i,x,w*b/a/2-.07)
  mesh.rotation.x=0;scene.add(mesh);cards.push({mesh,i,type})
 }
 for(let i=0;i<L;i+=12){
  const side=i%24?1:-1
  card(i+6,-side*(20+4*sin(i)),0,11+3*sin(i*3))
  if(i%72===12)card(i+5,side*11,1,8)
  else if(i%36===0)card(i+6,side*10.7,2,3.55)
 }
}
function active(s,d,range=104){return (d-s+L*4+12)%L<range+12}
function animatePark(s){
 landmarks()
 for(const {g,i} of sectors)g.visible=active(s,i+36,129)
 for(const {mesh,i,type} of cards){
  mesh.visible=active(s,i)
  if(!mesh.visible)continue
  mesh.rotation.y=Math.atan2(cam.position.x-mesh.position.x,cam.position.z-mesh.position.z)
  if(type===0)mesh.rotation.z=.015*sin(now*.002+i)
  if(type===1)mesh.scale.y=1+.009*sin(now*.012+i)
 }
 for(const {banner,i} of flags){
  banner.visible=active(s,i,75)
  if(banner.visible){
   banner.rotation.y=angle(i)+.31*sin(i+now*.004)+.27*Math.max(0,1-Math.abs((i-s+4*L+L/2)%L-L/2)/12)
   banner.rotation.z=.085*sin(i+now*.006)
  }
 }
}
function build(){
 flags=[];cards=[];sectors=[]
 night=track===2;level=track;route=path(track)
 if(scene)scene.traverse(o=>{
 if(o.isSprite)o.material.dispose()
 if(o.isInstancedMesh)o.dispose()
 if(o.isMesh&&![cube,ball,rock,pipe,cone,ring].includes(o.geometry)){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}
 })
 scene=new T.Scene();cam=new T.PerspectiveCamera(58,2,.12,330)
 scene.background=new T.Color(night?0x121836:0x70caff)
 const sky=new T.Mesh(new T.SphereGeometry(245,32,20),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,
 uniforms:{high:{value:new T.Color(night?0x090d2b:0x267cd2)},low:{value:new T.Color(night?0x724467:0xfff2dc)}},
 vertexShader:'varying vec3 ray;void main(){ray=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 ray;uniform vec3 high,low;void main(){
 vec3 dir=normalize(ray);
 float elevation=dir.y;
 vec2 q=dir.xz/max(.09,elevation+.08);
 float m=sin(q.x*2.)+cos(q.y*2.1)+.42*sin(q.x*4.+q.y*3.)+.21*cos(q.y*7.-q.x*6.);
 float cloud=smoothstep(.4,1.95,m)*smoothstep(-.04,.2,elevation);

 gl_FragColor=vec4(mix(low,high,smoothstep(-.21,.32,elevation)),1.);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,low,cloud*.59);
 gl_FragColor.rgb+=low*pow(max(dot(dir,normalize(vec3(-.6,.33,.8))),0.),32.)*.48;
 #include <colorspace_fragment>
 }`
 }))
 skyDome=sky;sky.name='sky';scene.add(sky)
 scene.fog=new T.Fog(night?0x262444:0xc3edff,32,night?105:158)
 scene.add(new T.HemisphereLight(night?0x94b9ff:0xfffaf1,night?0x693250:0xabc8e3,night?1.65:2.05))
 const sun=new T.DirectionalLight(night?0xffba87:0xffefce,night?1.4:2.2);sun.position.set(-40,65,30);scene.add(sun)
 box(scene,0x78aa52,0,-15,0,580,1,580)
 road()
 for(let start=0;start<L;start+=36){
 const stat=group(scene)
 sectors.push({g:stat,i:start})
 for(let i=start;i<start+36;i+=4)for(const side of [-1,1]){
 const p=place(group(stat),i,side*8.65)
 if(i%36===0&&side===(i%72?1:-1)){
  box(p,chrome,0,2.33,0,.09,4.66,.09)
  const banner=place(group(scene),i,side*8.65,4.04)
  for(let n=0;n<3;n++)box(banner,[0xcd342a,0xfff8dc,0x213b63][n],side*(.28+n*.56),0,0,.57,.94,.04)
  flags.push({banner,i})
 }
 box(p,0xfff6dd,0,.6,0,.17,1.5,.19)
 if(i%8===0){
  box(p,ink,0,1.25,0,.22,.24,.22)
  box(p,amber,0,1.25,.12,.15,.11,.04)
  for(let k=0;k<4;k++)obj(p,rock,track===3?0xb88a46:[0x42662a,0x849f40][k%2],side*(.65+k*.56),.21,k*.73,.94,.8+.35*sin(i+k),1.32)
 }
 const n=at(i+4,side*8.65).sub(p.position)
 for(let h of [.48,1.07]){
 let bar=box(stat,0xf8f5ea,p.position.x+n.x/2,p.position.y+h+n.y/2,p.position.z+n.z/2,.11,.19,n.length()+.1)
 bar.lookAt(at(i+4,side*8.65).add(new V(0,h,0)))
 }
 if(i%12===0){
 const g=place(group(stat),i,side*(15+2*sin(i))),v=sin(i*33+side)
 if(i%84===0||track===1&&i%36===0){
 for(const z of [-4.8,-1.5,1.5,4.8])box(g,0x71432a,-side*3.67,2.27,z,.27,4.54,.24)
 box(g,0x673f27,-side*3.7,3.94,0,.22,.34,10.5)
 for(const z of [-5.01,5.01]){
  box(g,0x442f26,0,2.36,z,2.66,1.66,.08)
  for(let n=-2;n<=2;n++)box(g,0xd5944b,n*.51,2.36,z*1.01,.11,1.7,.1)
 }
 box(g,0xeed6a5,0,2,0,7,5,10)
 for(let k=-1;k<=1;k++){
 box(g,0x37261c,-side*3.51,1.8,k*3,.16,3.6,2.5)
 for(let j of [-1,1])box(g,0xe4b777,-side*3.79,1,k*3,.09,.12,2.8).rotation.x=j*.65
 box(g,0xa35232,-side*3.65,1,k*3,.2,2,2.35)
 }
 for(let j of [-1,1])box(g,0xb03923,j*2,5.2,0,4.9,.45,11).rotation.z=-j*.32
 }else{
 for(let k=0;k<5;k++){
  const h=k*1.26+i
  obj(g,rock,[0x286435,0x54843b,0x679942][k%3],3*sin(h),4.7+sin(h*4)+v,2.7*Math.cos(h),3.8,3.2,4.3)
 }
 for(const j of [-1,1])box(g,0x64412d,j*.83,3,0,.39,3.1,.44).rotation.z=-j*.56
 obj(g,pipe,0x6d4023,0,2,0,.85,6,.85)
 for(let j=0;j<3;j++)obj(g,rock,[0x237139,0x3e9e45,0x729849][j],j*1.4-1.5,5+j+v,0,5,5,5)
 }
 }
 if(i%16===0&&Math.abs(bend(i))>.41&&side*bend(i)<0){
 box(p,ink,0,2.1,0,2.6,1.4,.13)
 for(let j of [-1,1])for(let k of [-1,1])box(p,amber,k*.55,2.1+j*.24,.1,.85,.24,.08).rotation.z=side*j*.65
 }
 }
 batch(stat)
 }
 const extent=route.reduce((n,p)=>Math.max(n,Math.abs(p.v.x),Math.abs(p.v.z)),1)
 mapPts=Array.from({length:120},(_,i)=>{const v=at(i*6);return[116+v.x*69/extent,145+v.z*56/extent]})
 drivers=pilots.map((_,i)=>driver(i));props=[];signs=[];effects3=[]
 for(const [s,x,k] of course){
 const g=place(group(scene),s,x*7)
 if(k==='box'){
 box(g,0x03c6e1,0,0,0,1.14,1.14,1.14)
 for(const j of [-1,1])badge(g,'?','#14549b','#ffffff',0,0,j*.58,.98,.98).rotation.y=j===1?0:pi
 }else if(k==='cone'){
 obj(g,cone,0xff480a,0,.68,0,.85,1.35,.85);box(g,ink,0,.08,0,.94,.16,.94);obj(g,pipe,0xfff6eb,0,.66,0,.52,.2,.52)
 }else{
 const q=group(g);q.position.z=-1.45
 q.rotation.x=k==='ramp'?.29:0;q.position.y=k==='ramp'?.42:.025
 box(q,k==='ramp'?0xff7109:0x00cace,0,0,0,3.2,.1,3.2)
 for(let j of [-1,1])for(let t of [-1,1])box(q,0xffffff,.64*j,.08,t*.65,1.54,.04,.26).rotation.y=-j*.47
 }
 props.push({g,s,k})
 }
 for(let i=0;i<L;i+=24)signs.push({s:i,side:i%48?1:-1,id:i%72?2:1})
}
// Keep the four painted views in GPU memory. The sprite sits on the road
// at its tyre contact point and uses the same depth buffer as the scenery.
const poses=[]
function pose(i,dir){
 const id=i*4+dir
 if(poses[id])return poses[id]
 const a=[0,330,656,984,1312],b=[0,294,590,899,1199]
 const frame=document.createElement('canvas')
 frame.width=328;frame.height=302
 const pen=frame.getContext('2d')
 pen.drawImage(sheet,a[dir],b[i],a[dir+1]-a[dir],b[i+1]-b[i],0,0,328,302)
 if(i===2){
  const x=164+328*[.145,.003,.182,-.18][dir],y=302-328*[.225,.27,.27,.27][dir]
  pen.fillStyle='#292032';pen.strokeStyle='#ffdc65';pen.lineWidth=3
  pen.beginPath();pen.arc(x,y,28,0,tau);pen.fill();pen.stroke()
  pen.textAlign='center';pen.font='bold 41px serif';pen.fillStyle='#ffcf31';pen.fillText('★',x,y+14)
 }
 const tex=new T.CanvasTexture(frame);tex.colorSpace=T.SRGBColorSpace
 return poses[id]=tex
}
function driver(i){
 const g=group(scene),kart=group(g)
 const shade=orb(g,0x191c29,0,.058,-.40,2.84,.036,1.47)
 const sprite=new T.Sprite(new T.SpriteMaterial({map:pose(i,1),alphaTest:.16}))
 sprite.center.set(.5,.085);kart.add(sprite)
 const bubble=orb(kart,shieldGlass,0,1.35,0,3.85,3.88,3.85)
 return {g,kart,shade,sprite,bubble,dir:1}
}
function steer(q,d){
 const {g,kart,shade,sprite,bubble}=d
 place(g,q.s,q.x*7)
 const lift=2.3*sin(q.jump/.87*pi)+(q.flip?1.65*Math.abs(sin(q.spin*pi)):0)
 kart.position.y=lift+.066
 const skid=q.spin&&!q.flip?q.spin*8.85:0
 const turn=Math.abs(q.turn)>(d.dir===1?.38:.26)
 d.dir=skid?Math.cos(skid)<0?0:1:q.look?0:turn?q.turn<0?2:3:1
 sprite.material.map=pose(q.i,d.dir)
 const hit=q.bump*sin(now*.054),rough=sin(q.s*1.84)*Math.min(1,q.v/24)
 sprite.material.rotation=(q.flip?q.spin*tau:0)-q.turn*.043+hit*.12
 sprite.material.color.set(night?0xd1d8ff:0xffffff)
 const width=d.dir===1?3.58:3.32
 sprite.scale.set(width*(skid?Math.max(.13,Math.abs(Math.cos(skid))):1),
  width*.92+rough*(track===3?.061:.025)+hit*.1+(q.boost?.035:q.slow?-.09:0),1)
 shade.scale.x=2.84-lift*.32
 bubble.visible=q.shield>0
}
function project(v,w=1){
 const z=-v.clone().applyMatrix4(cam.matrixWorldInverse).z
 if(z<.6||z>112)return null
 const a=v.project(cam)
 return [480*(1+a.x),240*(1-a.y),240*w/(z*Math.tan(cam.fov*pi/360))]
}
function render(){
 if(!renderer){
 renderer=new T.WebGLRenderer({canvas:document.getElementById('world'),antialias:true,alpha:false,powerPreference:'high-performance'})
 renderer.setSize(864,432,false)
 }
 if(nextWidth){renderer.setSize(nextWidth,nextWidth/2,false);nextWidth=0}
 if(level!==track)build()
 const p=player,s=p.s,x=p.x*7
 for(const q of cars){
 const d=drivers[q.i]
 d.g.visible=q===p||active(s,q.s,86)
 if(d.g.visible)steer(q,d)
 }
 for(const {g,s:d,k} of props){
 const ahead=(d-s+L+10)%L-10
 g.visible=ahead<82
 if(k==='box'){g.position.y=at(d).y+1+.19*sin(now*.005+d);g.rotation.y=angle(d)+.52*sin(now*.003)}
 }
 const focus=at(s+6,x*.78+p.turn*.39);focus.y+=.35+drivers[p.i].kart.position.y*.23
 cam.position.copy(at(s-7.1,x*.93));cam.position.y+=4.58+.021*sin(s*1.8)+.09*p.bump*sin(now*.055)+drivers[p.i].kart.position.y*.34
 cam.lookAt(focus);cam.rotateZ(-.034*p.turn-.035*bend(s));cam.fov=55+Math.min(10,p.v*.17);cam.updateProjectionMatrix()
 skyDome.position.copy(cam.position);animatePark(s);renderer.render(scene,cam)
 const draws=[],tags=[]
 function add(pos,w,paint){const pt=project(pos,w);if(pt)draws.push([pt[2]/w,()=>paint(...pt)])}
 if(night)for(let j=0;j<13;j++)for(const side of [-1,1]){
 const d=Math.ceil(s/8)*8+j*8
 add(at(d,side*7.9),1,(u,v,r)=>{
 const glow=c.createRadialGradient(u,v-r,0,u,v-r,r*2.3)
 glow.addColorStop(0,'#ff9b32a8');glow.addColorStop(1,'#ffc64000')
 rect(u-r*2.3,v-3.3*r,r*4.6,r*4.6,glow)
 oval(u,v-r*.23,r*.51,r*.27,'#121323')
 for(let n=0;n<3;n++){const h=r*(1+.25*sin(now*.014+d+n));oval(u+(n-1)*r*.22,v-r*.7,r*.19,h*.67,'#ff5a0a');oval(u,v-r*.55,r*.22,h*.47,gold)}
 oval(u,v-r*2.15,r*.53,r*.71,'#18132199')
 })
 }
 for(const m of marks)if(m.s>s-5&&m.s<s+25)for(const side of [-1,1])add(at(m.s,m.x*7+side),.26,(u,v,r)=>rect(u,v,r,r,'#0006'))
 for(const o of [...loots,...events])if(o.s>s-3&&o.s<s+110){
 if(o.i===6){for(let j=-2;j<=2;j++)add(at(o.s,j*2.85),3,(u,v,r)=>decor(2,u,v,r))}
 else add(at(o.s,o.x*7),1.2,(u,v,r)=>label(items[o.i||2],u,v,r))
 }
 for(const q of cars){
 const v=drivers[q.i].g.position.clone();v.y+=drivers[q.i].kart.position.y
 add(v,2.5,(u,y,w)=>{
 if(!drivers[q.i].g.visible)return
 effects(q,u,y,w/166)
 if(q.v>6&&!q.jump&&(q.charge||q.bump||track===3||Math.abs(q.x)>.86)){
  const dirt=track===3||Math.abs(q.x)>.86
  for(let n=0;n<16;n++){
   const f=(now*.002+n*.136)%1,j=n%2?1:-1
   const xx=u+w*(j*(.4+.15*f)-q.turn*f*.25),yy=y+w*(.12+.13*f-.14*sin(pi*f))
   c.globalAlpha=(1-f)*.48
   oval(xx,yy,w*(.025+.065*f),w*(.02+.05*f),dirt?'#deae79':'#adb5c4')
   if(q.bump||dirt)rect(xx,yy-f*w*.17,.025*w,.023*w,dirt?'#795039':'#ffb330')
  }
  c.globalAlpha=1
 }
 if(q!==p&&w>23){let yy=y-w*1.36
 for(let k=0;k<3&&tags.some(([x,v])=>Math.abs(u-x)<96&&Math.abs(v-yy)<23);k++)yy-=27
 if(yy<62||(yy<125&&u>265&&u<695&&(clock<.8||p.draft||clock<p.until||p.charge>.35)))return
 tags.push([u,yy]);rect(u-46,yy-17,92,22,dark);label(pilots[q.i],u,yy,15,colors[q.i]);if(q.look)label(q.text,u,yy-21,16,gold,'center',195)}
 })
 }
 draws.sort((a,b)=>a[0]-b[0]).forEach(d=>d[1]())
 if(p.v>8){
  for(let j=0;j<20;j++){
   const r=(s*.018+j*.257)%1
   const x=480+sin(j*8)*655*r,y=172+sin(j*53)*246*r
   rect(x,y,1+2*r,1+r,night?'#ffbe696b':'#fff4c053')
  }
 }
 if(!stamp||now-stamp>1500){stamp=now;count=0}
 if(++count>=20||now-stamp>650){fps=Math.round(1000*count/(now-stamp));count=0;stamp=now
 const width=renderer.domElement.width
 const target=fps<26?672:fps<29?768:fps<32?Math.min(width,960):fps>53?1440:fps>43?1152:fps>35&&width<960?960:width
 if(target!==width)nextWidth=target}
 label(''+(fps||'—')+' FPS',944,467,13,'#fff','right')
}
return {render,bend,reset(){level=-1;stamp=count=fps=0}}
})()
