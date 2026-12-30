// 3D race renderer. The distance and lane coordinates remain in race units.
const world3=(()=>{
const T=THREE,pi=Math.PI,tau=2*pi,V=T.Vector3
let renderer,scene,cam,route,drivers,signs,props,night,trees,level=-1,labels=[],effects3=[],fps=0,count=0,stamp=0
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,12,9),rock=new T.DodecahedronGeometry(.5),pipe=new T.CylinderGeometry(.5,.5,1,16),cone=new T.CylinderGeometry(.04,.5,1,10),ring=new T.TorusGeometry(.42,.08,6,20)
const paint=new T.MeshPhongMaterial({specular:0x444452,shininess:32}),materials=new Map(),ink=0x111626,chrome=0xc3d1de,amber=0xffbd22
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
 const tex=new T.CanvasTexture(a);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=1
 return tex
}
function road(){
 const verts=[],cols=[],uv=[]
 function tri(a,b,d,color){const col=new T.Color(color);for(const p of [a,b,d]){verts.push(p.x,p.y,p.z);cols.push(col.r,col.g,col.b)}}
 function quad(i,u,v,col,h=0){
 const a=at(i,u),b=at(i,v),d=at(i+1,u),e=at(i+1,v)
 for(const p of [a,b,d,e])p.y+=h
 const l=u/14+.5,r=v/14+.5,t=i/12,bottom=(i+1)/12
 uv.push(l,t,r,t,l,bottom,l,bottom,r,t,r,bottom)
 tri(a,b,d,col);tri(d,b,e,col)
 }
 const sand=track===3
 for(let i=0;i<L;i++){
 const odd=(i%8)<4
 quad(i,-7,7,sand?(odd?0xd59656:0xcc8f4d):(odd?0x414855:0x444b58))
 for(let j of [-1,1]){
 quad(i,j*7,j*7.72,odd?0xf03c30:0xfff1db)
 quad(i,j*7.72,j*30,sand?0xb57642:odd?0x7bb54e:0x76ae48)
 quad(i,j*6.7,j*6.85,0xfaf8e7,.022)
 if(i%9<4)quad(i,j*2.3,j*2.39,0xeee4c9,.025)
 }
 if(i<2)for(let j=0;j<14;j++)quad(i,j-7,j-6,(j+i)%2?ink:0xffffff,.035)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.computeVertexNormals()
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 scene.add(new T.Mesh(geo,new T.MeshLambertMaterial({map:surface(),vertexColors:true,side:T.DoubleSide})))
 const arch=place(group(scene),0)
 for(const x of [-8,8]){box(arch,ink,x,3.7,0,.55,7.4,.65);box(arch,amber,x,3,.37,.23,6,.08)}
 box(arch,ink,0,7.1,0,17,1.85,.8);badge(arch,'AKVA   KART','#10182d','#ffd535',0,7,.42,10,1.65)
 for(let i=0;i<4;i++)for(let j=0;j<2;j++)for(const side of [-1,1])box(arch,(i+j)%2?ink:0xffffff,side*(5.6+i*.73),6.7+.78*j,.44,.74,.79,.06)
}
function build(){
 night=track===2;level=track;route=path(track)
 if(scene)scene.traverse(o=>{
 if(o.isInstancedMesh)o.dispose()
 if(o.isMesh&&![cube,ball,rock,pipe,cone,ring].includes(o.geometry)){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}
 })
 scene=new T.Scene();cam=new T.PerspectiveCamera(58,2,.12,330)
 scene.background=new T.Color(night?0x121836:0x70caff)
 const sky=new T.Mesh(new T.SphereGeometry(245,32,20),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,
 uniforms:{high:{value:new T.Color(night?0x090d2b:0x1576db)},low:{value:new T.Color(night?0x724467:0xfff2dc)}},
 vertexShader:'varying float elevation;void main(){elevation=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying float elevation;uniform vec3 high,low;void main(){
 gl_FragColor=vec4(mix(low,high,smoothstep(-.13,.42,elevation)),1.);
 #include <colorspace_fragment>
 }`
 }))
 sky.name='sky';scene.add(sky)
 scene.fog=new T.Fog(night?0x262444:0xc3edff,32,night?105:158)
 scene.add(new T.HemisphereLight(night?0x94b9ff:0xfffaf1,night?0x693250:0xabc8e3,night?1.65:2.05))
 const sun=new T.DirectionalLight(night?0xffba87:0xffefce,night?1.4:2.2);sun.position.set(-40,65,30);scene.add(sun)
 box(scene,0x78aa52,0,-15,0,580,1,580)
 road()
 const stat=group(scene)
 for(let i=0;i<L;i+=4)for(const side of [-1,1]){
 const p=place(group(stat),i,side*8.65)
 box(p,0xfff6dd,0,.6,0,.17,1.5,.19)
 const n=at(i+4,side*8.65).sub(p.position)
 for(let h of [.48,1.07]){
 let bar=box(stat,0xf8f5ea,p.position.x+n.x/2,p.position.y+h+n.y/2,p.position.z+n.z/2,.11,.19,n.length()+.1)
 bar.lookAt(at(i+4,side*8.65).add(new V(0,h,0)))
 }
 if(i%12===0){
 const g=place(group(stat),i,side*(15+2*sin(i))),v=sin(i*33+side)
 if(i%84===0||track===1&&i%36===0){
 box(g,0xeed6a5,0,2,0,7,5,10)
 for(let k=-1;k<=1;k++){
 box(g,0x37261c,-side*3.51,1.8,k*3,.16,3.6,2.5)
 for(let j of [-1,1])box(g,0xe4b777,-side*3.79,1,k*3,.09,.12,2.8).rotation.x=j*.65
 box(g,0xa35232,-side*3.65,1,k*3,.2,2,2.35)
 }
 for(let j of [-1,1])box(g,0xb03923,j*2,5.2,0,4.9,.45,11).rotation.z=-j*.32
 }else{
 orb(g,0x416732,-side*1.4,.036,1,9,.06,6)
 obj(g,pipe,0x6d4023,0,2,0,.85,6,.85)
 for(let j=0;j<3;j++)obj(g,rock,[0x237139,0x3e9e45,0x79bc39][j],j*1.4-1.5,5+j+v,0,5,5,5)
 }
 }
 if(i%16===0&&Math.abs(bend(i))>.41&&side*bend(i)<0){
 box(p,ink,0,2.1,0,2.6,1.4,.13)
 for(let j of [-1,1])for(let k of [-1,1])box(p,amber,k*.55,2.1+j*.24,.1,.85,.24,.08).rotation.z=side*j*.65
 }
 }
 batch(stat)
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
function driver(i){
 const g=group(scene),kart=group(g),car=group(kart),helmet=group(kart),color=colors[i],skin=0xb56b43
 const shade=orb(g,0x252432,0,.055,0,2.85,.03,3.2)
 box(car,ink,0,.32,0,1.96,.28,2.56)
 box(car,color,0,.6,0,1.76,.48,2.55)
 box(car,color,0,.55,-1.42,2,.29,.4)
 box(car,ink,0,.81,.28,1.2,.66,.58)
 const wheels=[]
 for(const x of [-1,1]){
 for(const z of [-.93,.91]){
 const axle=group(kart);axle.position.set(x*1.05,.44,z)
 obj(axle,pipe,0x10121b,0,0,0,.88,.55,.88).rotation.z=pi/2
 obj(axle,pipe,chrome,x*.275,0,0,.56,.04,.56).rotation.z=pi/2
 box(axle,color,x*.305,0,0,.03,.47,.1)
 wheels.push(axle)
 }
 box(car,color,x*.84,.71,.07,.38,.22,1.12)
 box(car,0xff2710,x*.65,.7,1.29,.31,.16,.12)
 box(car,ink,x*.58,.98,1.17,.12,.42,.12)
 for(const [z,r,col] of [[1.38,.34,chrome],[1.52,.245,ink]])obj(car,pipe,col,x*.21,.44,z,r,.28,r).rotation.x=pi/2
 orb(car,i===2?0xffffff:ink,x*.5,1,-.16,.38,.49,.78).rotation.x=-.35
 }
 box(car,color,0,1.22,1.24,2.16,.18,.54)
 for(const x of [-1,1])box(car,ink,x*1.06,1.24,1.24,.09,.32,.62)
 orb(car,i===2?0xfff9ea:ink,0,1.09,0,1.17,1.06,1)
 helmet.position.y=1.93
 orb(helmet,skin,0,0,0,1.33,1.38,1.26)
 for(const x of [-1,1]){
 orb(helmet,skin,x*.64,-.04,0,.24,.4,.23)
 orb(helmet,ink,x*.24,0,-.582,.114,.19,.072)
 box(helmet,ink,x*.235,.14,-.58,.29,.068,.09).rotation.z=-x*.23
 }
 orb(helmet,skin,0,-.13,-.64,.18,.21,.18)
 box(helmet,0x632a20,0,-.32,-.552,.26,.04,.055)
 orb(helmet,0x291d1d,0,.17,.16,1.37,1.15,1.15)
 if(i===0){
 for(let j=0;j<9;j++)obj(helmet,rock,0x231c22,.46*sin(j*.7),.54,.43*Math.cos(j*.7),.56,.49,.54)
 }else if(i===2){
 orb(helmet,amber,0,.39,.02,1.58,1.13,1.6)
 orb(helmet,0xc71815,0,.86,.12,.31,.83,1.55)
 box(helmet,amber,0,.25,-.59,1.33,.11,.71)
 }else{
 orb(helmet,ink,0,.49,.01,1.66,.66,1.5).rotation.z=i===3?.21:-.19
 orb(helmet,amber,.36,.52,-.61,.19,.21,.09)
 }
 for(const side of [-1,1]){
 box(car,0xffffff,side*.76,1.22,1.24,.12,.19,.55)
 box(car,ink,side*.64,.69,1.32,.41,.23,.11)
 box(car,0xff6240,side*.64,.69,1.39,.32,.12,.05)
 box(car,chrome,side*.64,.72,1.42,.27,.019,.01)
 for(const offset of [-.10,.10])obj(car,pipe,0x08090e,side*1.05+offset,.44,.91,.891,.038,.891).rotation.z=pi/2
 }
 for(let n=-3;n<=3;n++)box(car,ink,n*.18,.24,1.31,.045,.18,.27)
 batch(car)
 car.children.forEach(m=>m.material=paint)
 badge(kart,'A K V A   •   R A C I N G','#101829','#ffffff',0,1.22,1.519,1.15,.155)
 badge(kart,['13','14','★','+'][i],'#111a2e','#ffffff',0,.89,1.32,.66,.45)
 const bubble=orb(kart,new T.MeshBasicMaterial({color:0x62eeff,transparent:true,opacity:.23}),0,1.1,0,3.6,3.7,3.8)
 return {g,kart,helmet,wheels,bubble,shade}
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
 renderer.setSize(960,480,false)
 }
 if(level!==track)build()
 const p=player,s=p.s,x=p.x*7
 for(const q of cars){
 const {g,kart,helmet,wheels,bubble}=drivers[q.i]
 place(g,q.s,q.x*7)
 kart.position.y=2.3*sin(q.jump/.87*pi)+(q.flip?1.65*Math.abs(sin(q.spin*pi)):0)
 kart.rotation.set(q.flip?q.spin*tau:0,-q.turn*(q.charge?.58:.2)+(q.flip?0:q.spin*8.85),-.07*q.turn)
 helmet.rotation.y=q.look?2.55*sin(pi*q.look/.68):-.22*q.turn
 bubble.visible=q.shield>0
 for(const wheel of wheels)wheel.rotation.x=-q.s*2.3
 }
 for(const {g,s:d,k} of props){
 const ahead=(d-s+L+10)%L-10
 g.visible=ahead<130
 if(k==='box'){g.position.y=at(d).y+1+.19*sin(now*.005+d);g.rotation.y=angle(d)+.52*sin(now*.003)}
 }
 const focus=at(s+6,x*.78);focus.y+=.93+drivers[p.i].kart.position.y*.23
 cam.position.copy(at(s-7.1,x*.93));cam.position.y+=4.55+drivers[p.i].kart.position.y*.34
 cam.lookAt(focus);cam.rotateZ(-.046*p.turn-.035*bend(s));cam.fov=55+Math.min(10,p.v*.17);cam.updateProjectionMatrix()
 scene.getObjectByName('sky').position.copy(cam.position);renderer.render(scene,cam)
 const draws=[]
 function add(pos,w,paint){const pt=project(pos,w);if(pt)draws.push([pt[2]/w,()=>paint(...pt)])}
 for(const t of signs){
 const dz=(t.s-s+L)%L;if(dz>98||dz<4)continue
 add(at(t.s,t.side*10.9),t.id===2?3.7:5,(u,v,r)=>decor(t.id,u,v,r,t.side>0))
 }
 if(night)for(let j=0;j<13;j++)for(const side of [-1,1]){
 const d=Math.ceil(s/8)*8+j*8
 add(at(d,side*7.9),1,(u,v,r)=>{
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
 effects(q,u,y,w/166)
 if(q!==p&&w>23){const yy=y-w*1.38;rect(u-46,yy-17,92,22,dark);label(pilots[q.i],u,yy,15,colors[q.i]);if(q.look)label(q.text,u,yy-21,16,gold,'center',195)}
 })
 }
 draws.sort((a,b)=>a[0]-b[0]).forEach(d=>d[1]())
 if(!stamp)stamp=now
 if(++count>=20||now-stamp>650){fps=Math.round(1000*count/(now-stamp));count=0;stamp=now
 const width=renderer.domElement.width
 const target=fps<24?768:fps<32?960:fps>53?1440:fps>43?1152:width
 if(target!==width)renderer.setSize(target,target/2,false)}
 label('3D  •  '+(fps||'—')+' FPS',944,467,13,'#fff','right')
}
return {render,bend,reset(){level=-1}}
})()
