// Both storeys of Huai'an, 1987 extension. Coordinates are shared by every chapter.
// In local wing drawings u is distance from the building centre. Rotations stay in world space.
const PI=Math.PI, E=PI*.5,W=-E,S=PI
const zones={
 east:[
  ['器械间','蒸汽房','泵站','水疗接待','更衣室','消毒室','浸浴厅','沉淀池'],
  ['听诊室','高位水箱','冷疗室','病员餐厅','理疗室','调压室','盐疗厅','检验室']
 ],
 west:[
  ['布景间','道具间','化妆间','售票处','衣帽间','演员休息室','礼堂','后台'],
  ['留声室','暗房','检片室','资料室','录音棚','放映室','排练厅','观摩间']
 ]
}
export function buildWings({wall,win,makeRoom,prop,item,hide,restraint,note}){
 const clue=(c,id,name,f,x,z,h=.84,ang=0)=>Object.assign(note(id,name,f,x,z,h,ang),{chapter:c})
 const device=(c,id,name,f,x,z,h=1.24,kind='device',extra={})=>item(id,kind,name,f,x,z,h,{chapter:c,reach:2.13,...extra})
 prop('wardrobe',0,2.17,12.38,S)
 item('needleChest','needle','旧木柜',0,2.17,11.97,1.26,{reach:2.05})
 // Same inconspicuous desk phone on every shift. Its incoming call changes with the case.
 for(const c of [2,3,4])device(c,'intro'+c,'值班电话',0,-3.75,8.14,1.27,'tape')
 for(let f=0;f<2;f++)for(const side of [-1,1]){
  const east=side>0, label=east?'水疗楼':'旧礼堂',prefix=(east?'e':'w')+f
  const names=zones[east?'east':'west'][f],x=u=>side*u,into=-side*E,out=side*E
  const across=(z,u,v,holes=[],type)=>wall(f,'x',z,...[x(u),x(v)].sort((a,b)=>a-b),holes,type)
  const along=(u,a,b,holes=[],type)=>wall(f,'z',x(u),a,b,holes,type)
  const room=(i,u,z,v,t,type='annex')=>makeRoom(f,prefix+i,names[i],...east?[u,z,v,t]:[-v,z,-u,t],type)
  const p=(k,u,z,rot=0,y=0,scale=1,solid=y<.4)=>prop(k,f,x(u),z,rot,y,scale,solid)
  const locker=(u,z,rot=0)=>hide(f,x(u),z,rot)
  const desk=(u,z,rot=0,light=true)=>{
    p('desk',u,z,rot)
    if(light)p('lamp',u+.54,z,.37+rot,.82)
    p('files',u-.51,z,rot-.14,.82)
  }
  const deskNote=(c,id,name,u,z,rot=0)=>{desk(u,z,rot);clue(c,id,name,f,x(u),z+(rot?-.11:.11),.842,.073*side)}
  const dev=(c,id,name,u,z,h,k,meta)=>device(c,id,name,f,x(u),z,h,k,meta)
  const table=(k,u,z,rot)=>{p('benchlab',u,z,rot);p(k,u+.52,z,.13+rot,.917)}
  const line=(k,start,n,step,z,rot=0)=>{for(let a=0;a<n;a++)p(k,start+a*step,z,rot)}
  // Two protected galleries in each wing form independent escape loops, even upstairs.
  along(21,-16.5,16.5,[[-10,2.88,label,-side],[10,2.88,label,-side]],'side')
  along(54,-16.5,16.5,[[f?-4.94:4.94,2.73,f?'下楼':'上楼',-side]],'side')
  along(57,-6.65,6.65,[],'stairs')
  win(f,'z',x(57),f?-3.9:3.9,3.12,-side,'sash',1.06,1.99)
  for(const k of [-1,1]){
    across(k*6.56,54,57,[],'stairEnd')
    across(k*16.5,21,54,[],'outer')
    for(const v of [22.75,28.6,37.5,46,52.3])win(f,'x',16.5*k,x(v),v<24||v>50?1.94:3.37,-k,east?'bars':'sash',1.06,1.91)
    for(const v of [21,54])win(f,'z',x(v),k*13.89,2.94,v===21?side:-side)
    win(f,'z',x(21),k*4.95,2.9,side)
    if(k!==(f?-1:1))win(f,'z',x(54),4.96*k,2.6,-side)
    for(const j of [-1,1]){
      const z=k*10+j*1.44
      across(z,15,21,[],'side')
      win(f,'x',z,x(18),4.99,-j,'sash',.79,2.32)
    }
    const a=k<0?-16.5:6.6,b=k<0?-6.6:16.5,ix=k<0?0:3
    const bounds=[24.4,33.1,41.9,50.6]
    for(const [i,u] of bounds.entries()){
      // Secondary exits at the ends and an interconnecting door prevent dead ends.
      const hol=i===0||i===3?[[k*12.61,1.52,names[ix+(i===0?0:2)],i===0?-side:side,true,i===0]]:
       (i===(f?2:1)?[[k*10.71,1.45,names[ix+1],i===1?-side:side,true,false]]:[])
      along(u,a,b,hol)
    }
    const entrances=[28.72,37.5,46.28]
    across(k*6.6,24.4,50.6,entrances.map((u,i)=>[x(u),1.56,names[ix+i],-k,true,(i+f+ix+(east?0:1))%3===0]))
    for(let i=0;i<3;i++){
      room(ix+i,bounds[i],a,bounds[i+1],b)
      win(f,'x',k*6.6,x(entrances[i]+2.36),2.02,-k,'inside',1.36,1.15)
    }
    p('radiator',22.81,k*16.21,k>0?S:0)
    p('bench',52.29,k*16,k>0?S:0)
    p(k>0?'cart':'chair',21.57,k*7.42,out+.08)
    p('bucket',53.54,k*8.71)
    if(k===(f?1:-1))p('gurney',52.92,k*11.91,out+.052)
    else p('wheel',53.29,k*8.05,into-.14)
  }
  // Central island. The west auditorium has a long nave, the hydrotherapy floor a second aisle.
  const far=east?39.5:42.2,near=east?42.9:44.48
  room(6,24.42,-3.74,far,3.74,east?'pool':'theater')
  room(7,near,-3.74,50.58,3.74,east?'plant':'stage')
  for(const k of [-1,1]){
   across(k*3.74,24.42,far,[[x(k<0?27.35:far-2.65),1.79,names[6],k,true,k>0]])
   across(k*3.74,near,50.58,[[x(k>0?near+1.46:49.08),1.47,names[7],k,true,false]])
   win(f,'x',k*3.74,x(32.44),3.11,k,'inside',1.22,1.32)
   locker(k>0?30.98:36.02,k*4.17,k<0?S:0)
  }
  along(24.42,-3.74,3.74,[[0,2.35,names[6],-side]])
  along(far,-3.74,3.74,east?[[0,1.65,names[6],side,true,true]]:[])
  along(near,-3.74,3.74)
  along(50.58,-3.74,3.74,[[0,1.55,names[7],side,true,true]])
  p('bench',21.44,-1.06,out)
  p('chair',21.51,1.23,out-.42)
  locker(53.47,1.49,into)
  p('radiator',53.74,-1.23,into)
  p('cart',33.96,5.99,-.12)
  p('bag',34.75,6.11)
  p('crutch',21.31,2.83,out)
  p('telephone',21.22,2.17,out,1.17,1,false)
  dev(0,'line'+prefix,'走廊分机',21.41,2.17,1.39,'lure')
  // Restraints are distributed by zone. A captive stays within rescuing distance of their team.
  restraint(f,x(32.1),15.16,S-.21*side)
  restraint(f,x(26.62),15.41,S+.16*side)
  locker(25.03,14.36,out)
  locker(49.79,-15.91)
  locker(34.04,7.15)
  locker(40.81,-7.15,S)
  locker(45.94,15.87,S)
  if(east&&!f){
    // Recovery of the three branch valves starts in the engineer's cage.
    line('rack',26.12,3,2.29,-15.85)
    p('trunk',31.97,-14.01,into);p('tools',31.91,-14.18,into,.85)
    table('gen',26.94,-10.23,0)
    dev(2,'hub','黄铜手轮',26.42,-10.13,1.036,'collect')
    p('shelf',32.62,-8.04,into);p('drum',25.01,-9.13)
    p('bucket',27.33,-9.49)
    for(const u of [34.47,37.51,40.54])p('tank',u,-14.61)
    p('pump',37.94,-10.78,0)
    p('drum',38.58,-11.98)
    p('valve',34.72,-7.03,S)
    dev(2,'lineA','甲 · 蒸汽阀',34.72,-7.37,1.31)
    p('gen',40.83,-9.44,into,0,1.44)
    p('pump',44.64,-12.38,E);p('pump',48.17,-12.41,E)
    p('control',49.51,-7.09,S);p('valve',43.16,-15.96)
    dev(2,'drain','底池排水泵',43.16,-15.62,1.31)
    p('drum',42.61,-9.17);p('drum',43.01,-8.48)
    deskNote(2,'witness2','水工的证词',46.74,-15.72)
    p('reception',28.99,11.1,S);p('phone',29.95,11.08,S,1.13)
    p('lamp',28.07,11.1,S,1.13);clue(2,'flow','水疗登记簿',0,28.97,10.91,1.153,-.08)
    p('wheelchair',31.19,10.56,3.38);line('cabinet',25.54,2,1.28,7.04)
    p('shelf',32.59,8.17,into)
    for(let i=0;i<4;i++)p('cabinet',35.14+i*1.29,16.02,S)
    p('bench',37.48,11.58,E);p('bench',39.08,11.61,W)
    p('bag',35.24,14.86);p('wash',40.08,7.12);p('bucket',41.17,7.95)
    p('benchlab',43.66,15.92,S);p('monitor',44.03,15.92,S,.91)
    p('washer',48.26,15.7,S);p('washer',49.62,15.7,S)
    p('gurney',46.42,11.23,.17);p('wash',43.81,7.08);p('cart',48.44,7.18)
    p('shroud',44.41,12.91,1.05)
    for(const u of [26.74,30.04,33.44,36.82]){
      p('tub',u,.08,0);p('partition',u-.94,-.12,E)
      p('stool',u+.67,1.67,.14)
    }
    p('wash',37.16,-3.13);p('bucket',35.43,-3.16)
    p('vat',46.91,.02);p('valve',43.41,1.41,out)
    p('trunk',46.92,3.12,S);dev(2,'seal','锈死的样本匣',46.92,2.89,.91)
    p('cart',49.76,2.4,.16)
  }
  if(east&&f){
    line('bed',27,3,2.02,-14.86);p('iv',29.99,-15.37);p('cart',28.28,-13.14)
    p('benchlab',25.09,-8.84,out);p('scope',25.06,-9.38,out,.91)
    deskNote(2,'xRay2','医嘱副联',31.79,-9.85)
    p('partition',30.59,-11.87,.18);p('chair',32.21,-10.84,2.86)
    for(const u of [35.42,39.09])p('vat',u,-13.23)
    p('valve',34.68,-7.05,S);dev(2,'lineB','乙 · 高位阀',34.68,-7.43,1.31)
    p('tank',40.64,-15.37);p('pump',38.81,-8.6)
    p('tub',43.86,-13.96,S);p('tub',47.27,-13.96,S)
    p('shroud',45.29,-13.96,E);p('drum',48.82,-15.81)
    p('valve',49.44,-7.04,S);dev(2,'lineC','丙 · 冷却阀',49.44,-7.41,1.31)
    p('bench',43.52,-7.21,S);p('wheel',45.02,-8.96,-.36)
    for(const u of [26.44,30.8]){p('desk',u,10.51);p('stool',u-.61,11.32);p('chair',u+.32,9.52,.17)}
    p('wash',31.12,7.14);p('bucket',32.3,8.21)
    p('reception',29.37,15.73,S);p('radio',29.09,15.71,S,1.13)
    clue(1,'tea','一张餐券',f,29.97,15.54,1.15,.17)
    line('bedframe',35.03,3,2.25,14.88,S)
    p('gen',35.18,9.08,E);p('gurney',37.61,11.03,-.27)
    deskNote(4,'radioNote','电台收报纸',40.48,8.41)
    p('radio',40.54,10.08,into,1.09);p('chest',40.69,10.04,into)
    p('patch',46.09,11.53,S);dev(2,'manifold','调压歧管',46.09,10.97,1.31)
    p('relay',43.38,15.9,S);p('relay',44.76,15.9,S)
    p('telephone',49.1,16.21,S,1.18,1,false);dev(4,'echoE','水疗副机',49.1,15.99,1.4)
    p('valve',49.27,7.02);p('shelf',42.46,10.71,out)
    for(const u of [28.4,32.25,35.97]){
     p('bench',u,-2.01);p('bench',u,2.11,S)
     p('shroud',u-1.36,1.97,1.36)
    }
    p('drum',37.73,2.96);p('tub',37.45,-1.41,.09)
    p('wash',45.19,-3.21);p('shelf',49.03,3.21,S)
    p('cabinet',43.37,-.95,out)
    table('kit',46.87,.02,0);p('scope',46.34,.01,.18,.922)
    p('cart',48.04,2.7)
  }
  if(!east&&!f){
    // West hall. The projection sheet, curtain flats and cinema benches face one another.
    line('trunk',26.37,3,2.46,-15.79)
    p('backdrop',29.53,-12.87,.18)
    p('rack',32.59,-9.38,into);p('tools',27.22,-15.73,.11,.85)
    p('chair',26.34,-8.81,-.45);p('partition',25.99,-7.2,S)
    p('filmRack',34.46,-15.99);p('filmRack',36.23,-15.99)
    p('rack',41.39,-13.36,into);p('rack',41.39,-15.27,into)
    p('trunk',38.91,-11.03);p('spool',38.47,-11.06,.05,.86)
    dev(3,'reelA','盐渍拷贝',39.25,-10.99,.933,'collect')
    p('chair',36.28,-10.24,-1.01);p('horn',35.77,-7.07,S)
    p('altar',39.45,-15.97);p('vase',39.95,-15.94,0,.84)
    for(const u of [43.74,46.16,48.58]){
      p('desk',u,-15.77);p('stool',u,-14.9);p('lamp',u-.58,-15.8,.51,.82)
    }
    p('sink',42.36,-11.38,out);p('cabinet',42.44,-8.58,out)
    p('shroud',45.6,-11.36,-.16);p('trunk',48.12,-7.28,S)
    clue(3,'voice3','没有署名的信',f,-46.16,-15.62,.843)
    p('reception',28.84,10.7,S);p('lamp',29.75,10.79,S-.4,1.13)
    p('phone',27.95,10.74,S,1.13);clue(3,'ticket','最后一张票',f,-28.91,10.51,1.152,.12)
    p('bench',25.01,9,out);p('bench',32.46,9,into);p('clock',28.81,16.29,S,2.39,1.56,false)
    p('chair',29.18,11.69,-.08)
    line('rack',35.01,3,2.42,15.93,S)
    p('reception',37.3,11.47,S);p('bag',37.84,11.46,S,1.143)
    p('crutch',38.53,7.2);p('shelf',41.42,9.31,into)
    p('telephone',40.02,7.01,0,1.18,1,false);dev(4,'echoW','礼堂副机',40.02,7.25,1.39)
    p('bench',43.31,15.89,S);p('bench',49.01,7.14)
    p('trunk',46.4,11.82,S);p('tv',46.69,12.01,S,.85)
    p('chair',47.46,10.14,-.49);p('chair',45.71,10.29,.47)
    deskNote(1,'raincheck','没寄出的明信片',48.92,15.67,S)
    p('shelf',42.47,10.91,out)
    for(const u of [29.51,31.05,32.59,34.13,35.67,37.21])for(const s of [-1,1])
       p('audience',u,1.97*s,out)
    p('projection',26.92,0,out)
    dev(3,'premiere','礼堂放映机',26.44,0,1.4)
    p('horn',41.1,2.64,into);p('horn',41.1,-2.64,into)
    p('rostrum',40.13,1.28,into)
    p('backdrop',41.8,0,into)
    p('shelf',46.16,-3.16);p('trunk',45.09,.29,out)
    p('filmRack',49.32,3.18,S);p('vase',45.07,-.21,.02,.85)
    dev(3,'tin','胶片铁盒',45.32,.51,.98)
    p('partition',47.51,1.27,.26)
  }
  if(!east&&f){
    p('horn',25.37,-15.33,.62);p('horn',32.04,-15.47,-.59)
    p('bench',28.67,-15.92);p('radio',29.94,-11.8,.31,.83)
    p('desk',29.93,-11.8);p('chair',29.82,-10.81,S)
    p('cabinet',26.03,-7.09,S);p('cabinet',27.29,-7.09,S)
    p('filmRack',32.61,-8.39,into);p('trunk',25.88,-9.34)
    p('wash',37.4,-15.91)
    p('benchlab',34.77,-15.97);p('spool',35.37,-15.93,.11,.928)
    dev(3,'reelB','烧焦拷贝',34.48,-15.89,.99,'collect')
    p('gurney',36.9,-10.97,1.19);p('bucket',37.03,-15.17)
    p('shroud',38.31,-12.29,E)
    p('lamp',40.13,-15.73,.32,.82);p('desk',40.68,-15.74)
    clue(3,'retouch','修片费收据',f,-40.81,-15.62,.841)
    p('shelf',33.59,-9.39,out)
    p('filmRack',43.54,-15.93);p('filmRack',45.51,-15.93)
    p('trunk',48.14,-15.73);p('benchlab',46.42,-11.02);p('lamp',45.64,-11,.29,.91)
    p('spool',47.24,-11.04,0,.94);dev(3,'splice','检片台',46.42,-10.89,1.03)
    p('shelf',42.46,-8.67,out);p('desk',49.26,-7.24,S)
    p('tv',49.25,-7.24,S,.824);p('stool',48.64,-8.11)
    for(const u of [25.85,28.74,31.57])for(const z of [11.32,9.83])p('shelf',u,z,E)
    p('desk',29.54,15.61,S);p('radio',28.94,15.74,S,.824)
    clue(4,'log4','总机交费单',f,-29.67,15.53,.843)
    p('bag',27.54,7.14)
    p('horn',34.04,15.73,S-.54);p('horn',41.04,15.65,S+.58)
    p('partition',38.09,12.7,E);p('rostrum',36.65,13.1,S)
    p('desk',40.63,10.33,S);p('recorder',40.12,10.31,S,.822)
    dev(3,'reelC','静音拷贝',41.04,10.25,.907,'collect')
    p('chair',40.03,11.29);p('trunk',35.04,9.88)
    p('filmRack',49.1,15.98,S);p('filmRack',43.75,15.98,S)
    p('projection',46.31,11,S);p('chair',47.44,11.89,-.38)
    deskNote(3,'edit','放映员手记',43.71,9.22)
    p('trunk',49.16,7.24);p('box',49.42,7.28,0,.856)
    p('shelf',42.41,12.79,out)
    for(const u of [27.85,32.04,36.23]){
      p('bench',u,3.24,S);p('chair',u-.79,-3.08,.32)
      p('chair',u+.17,-3.09,-.43);p('stool',u+1.04,-3.11)
    }
    p('backdrop',41.8,0,into);p('horn',40.91,-2.56,into)
    p('rostrum',39.51,-.86,into+.14);p('crutch',39.31,2.88,.28)
    p('desk',47.81,.01);p('tv',48.35,0,.27,.823)
    p('chair',47.68,1.13,S);p('bench',46.52,-3.14)
    p('rack',45.04,-1.66,out);p('bag',49.87,2.52,.3)
    clue(4,'wire4','黑匣子底稿',f,-47.57,.11,.842)
  }
 }
 // The switchboard was moved to Records after the operator died. This machinery persists between cases.
 prop('patch',0,9.95,2.54,S)
 device(4,'pbx','零号总机',0,9.95,1.94,1.35)
 device(4,'wireLog','长途账簿',0,6.52,.55,.842,'document',{ang:-.12})
 device(4,'chron','停电挂钟',0,0,12.39,3.068,'device',{reach:2.55})
 device(4,'file4','未封存的录音',1,6.08,-2.58,1.09,'tape')
 device(4,'echoC','病区副机',0,-1.36,2.18,1.41)
 device(4,'headset','话务员耳机',1,-.48,-9.18,.86,'collect')
 device(4,'finish','值班电话',0,-3.75,8.14,1.27,'last')
}
