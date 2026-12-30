// Hardware mounted on the two side rails, in the same coordinates as the driver.
function hardware(c,id,view){
 const turn=view===2?1:view===3?-1:0
 for(const side of [-1,1]){
  c.save()
  const near=side===turn
  c.translate(164+side*(view===0?110:near?109:turn?93:105),view===0?162:near?174:turn?141:177)
  const scale=view===0?.82:turn&&!near?.74:.96
  c.scale(-side*scale,scale)
  c.lineJoin=c.lineCap='round'
  const black='#100f1d',white='#fff8d9'
  function metal(a,b){
   const g=c.createLinearGradient(-32,0,30,0)
   ;[b,a,white,a,b].forEach((v,j)=>g.addColorStop([0,.25,.39,.57,1][j],v))
   return g
  }
  const brass=metal('#ffbb21','#702703'),steel=metal('#a7bacb','#293145'),red=metal('#ff3934','#770321')
  function shape(d,f,w=3){
   const p=new Path2D(d);c.fillStyle=f;c.fill(p)
   if(w){c.lineWidth=w;c.strokeStyle=black;c.stroke(p)}
  }
  function line(d,color,w){
   c.strokeStyle=color;c.lineWidth=w;c.stroke(new Path2D(d))
  }
  function oval(x,y,a,b,f,w=3){
   c.beginPath();c.ellipse(x,y,a,b,0,0,7);c.fillStyle=f;c.fill()
   if(w){c.lineWidth=w;c.strokeStyle=black;c.stroke()}
  }
  function print(t,x,y,size,color){
   c.save();c.scale(-side,1);c.textAlign='center';c.textBaseline='middle'
   c.font='italic 1000 '+size+'px Arial';c.fillStyle=color;c.fillText(t,-side*x,y,58);c.restore()
  }
  function pipe(d,m,w){line(d,black,w+6);line(d,m,w)}
  pipe('M26 8L0 1 -5 -34',steel,12)
  switch(id){
   case 0: // winged horses
    for(let j=0;j<4;j++){
     c.save();c.translate(0,j*15);c.scale(1,1-j*.09)
     shape('M20 -45Q-20 -58 -48 -129Q-55 -58 7 -27Z',j%2?'#ffbd57':'#fff2cb')
     line('M7 -44Q-22 -62 -38 -98','#b84d1c',3);c.restore()
    }
    oval(5,-14,16,16,red);oval(5,-14,8,8,brass)
    break
   case 1:
    pipe('M-23 -103C-55 -2 43 -2 20 -103',brass,20)
    for(const x of [-25,20])for(let y=-95;y<-53;y+=16)oval(x,y,4,4,black,0)
    shape('M-27 -43L17 -43 27 -8 -18 1Z','#8d421b')
    line('M-20 -37L10 -37 17 -15 -13 -8Z','#ffcc71',2)
    break
   case 2:
    shape('M-8 -35Q-58 -128 8 -146Q38 -143 16 -115Q-14 -109 6 -37Z',red)
    line('M-15 -79Q-25 -130 7 -136','#ff8461',5)
    shape('M-35 -23Q-37 -85 0 -83Q32 -80 31 -23Z',brass)
    for(let x=-26;x<30;x+=11)pipe('M'+x+' -25l-3 28',brass,6)
    shape('M-38 -36H34V-19H-38Z',red)
    break
   case 3:
    c.rotate(-.32)
    shape('M-28 -55V-97A28 28 0 0 1 28 -97V-55Z',red)
    shape('M-28 -55H28V-26A28 28 0 0 1 -28 -26Z',steel)
    line('M-15 -98V-70M-15 -45V-29',white,5)
    shape('M-15 -63H15V-48H-15Z','#16362a')
    break
   case 4:
   case 8:
    pipe('M8 0V-137',steel,6);oval(8,-137,7,7,brass)
    shape('M6 -130Q-26 -145 -51 -116L-42 -62Q-25 -77 6 -65Z',id===8?'#ffd323':'#00ac9a')
    if(id===8)print('14',-20,-99,35,'#072756')
    else shape('M5 -122L-49 -89 -46 -71 6 -102Z',white)
    if(id===4){
     for(let j=0;j<3;j++)oval(-9+12*j,-30,13,25,['#00d6ff','#fb226b','#ffcd00'][j])
     break
    }
    shape('M20 -18L-37 -56V2L20 -4Z',steel)
    oval(-34,-27,16,31,white);oval(-34,-27,11,25,'#1b2940');oval(-30,-27,6,12,steel)
    break
   case 5:
    pipe('M13 -118L16 -36Q16 -1 -13 -17Q-26 -23 -24 -67',brass,17)
    shape('M-31 -41L-49 -93 9 -94 -15 -40Z',brass)
    oval(-20,-92,32,22,brass);oval(-20,-92,24,15,'#7b3708');oval(-17,-89,15,10,black,0)
    for(let j=0;j<4;j++)oval(12,-81+j*14,6,5,brass,2)
    pipe('M13 -117Q13 -136 33 -128',brass,7)
    break
   case 6:
    pipe('M0 -100L-12 -139H-35',white,8)
    shape('M-38 -110H32L24 -9H-29Z',red)
    oval(-3,-110,35,9,steel);oval(-3,-9,27,6,steel)
    shape('M0 -95H23L0 -65H19L-22 -23 -8 -55H-25Z','#ffed25')
    break
   case 7:
    c.rotate(-.16)
    shape('M-37 -108H30V-4H-37Z','#744424')
    shape('M-31 -100H24V-11H-31Z',white)
    shape('M-20 -114H12V-94H-20Z',steel)
    print('P1',-3,-71,27,black)
    for(let y=-52;y<-15;y+=12)line('M-21 '+y+'h34','#605551',3)
    line('M-14 -35L-4 -22 21 -51','#da1230',6)
    break
   case 9:
    pipe('M14 0L-18 -107','#b26633',13)
    c.translate(-10,-95);c.rotate(-.32)
    shape('M-40 -23H36V22H-40Z',steel)
    for(const x of [-36,24])shape('M'+x+' -27h11v53h-11Z',brass)
    print('IV',0,0,25,black)
    break
   case 10:
    for(let j=0;j<7;j++){
     const t=j*.42
     oval(-35*Math.sin(t),-15-51*(1-Math.cos(t)),14,16,steel)
    }
    shape('M-26 -126Q26 -146 29 -79L-3 -105Z','#95e91c')
    break
   case 11:
    shape('M-35 -7L-30 -90 0 -110 30 -90 35 -7Z','#343746')
    shape('M-25 -14V-79L0 -94 24 -79V-14Z','#121724')
    for(let j=0;j<3;j++)shape('M-22 '+(-76+j*18)+'l22 11 21 -11v10l-21 11 -22 -11Z','#ff822a')
    print('COTE',0,-21,13,white)
    break
   case 12:
    shape('M15 -107Q-46 -111 -52 -20L-31 -32 -44 1Q-16 -9 17 -50Z',red)
    line('M8 -92Q-20 -82 -33 -45','#ff9562',5)
    shape('M-36 -88H27V-61Q8 -62 5 -45H-13Q-18 -62 -36 -61Z',white)
    line('M-34 -78H25','#712094',5)
    break
   case 13:
    for(let j=0;j<3;j++){
     c.save();c.translate(-4,-18-j*21);c.rotate(j%2?.12:-.08)
     shape('M-33 -12H33V10H-33Z',white)
     line('M28 -10H-30V8H28',['#be2424','#1940a0','#00966b'][j],6);c.restore()
    }
    shape('M-29 -103H23V-75Q0 -61 -29 -75Z','#16162b')
    shape('M-49 -106L-5 -128 41 -106 -5 -86Z','#303450')
    line('M-5 -105L-40 -99V-73','#ffcd26',4);oval(-40,-71,5,10,brass)
    break
   case 14:
    shape('M-35 -113H29V-8H-35Z','#28213c')
    for(const [y,r] of [[-88,17],[-42,25]]){
     oval(-3,y,r,r,steel);oval(-3,y,r-5,r-5,'#172039')
     oval(-3,y,r*.42,r*.42,'#38d9ff')
    }
    line('M-28 -122V-132M-12 -122V-145M4 -122V-136M20 -122V-129','#49ebff',6)
    break
   case 15:
    shape('M-41 -34Q-47 -112 5 -110Q44 -107 34 -50L16 -21Z','#ffbe00')
    shape('M-39 -80Q-4 -92 31 -76L22 -49 -39 -55Z','#202a41')
    line('M-29 -74L-15 -76M-35 -44L6 -38',white,5)
    pipe('M-12 -3L-35 -25',steel,6);oval(-34,-20,15,11,steel)
  }
  c.restore()
 }
}
