process.chdir(require('path').resolve(__dirname,'../..'))
const {createCanvas}=require('@napi-rs/canvas');
const sharp=require('sharp'),fs=require('fs');
const L=512,D=L*4;
const atlas=createCanvas(D,D),ct=atlas.getContext('2d');
const heights=new Float32Array(D*D);
let xx=1242;
const random=()=>{xx=(Math.imul(xx,1664525)+1013904223)>>>0;return xx/4294967296;};
const clamp=(x,l=0,h=1)=>x<l?l:x>h?h:x;
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>x*x*(3-2*x);
const sat=(x,y,z)=>smooth(clamp((x-y)/(z-y)));
const table=new Float32Array(512*512);for(let i=0;i<table.length;i++)table[i]=random()*2-1;
const n=(x,y)=>{
  x+=4096;y+=4096;
  let u=x|0,v=y|0;
  const a=smooth(x-u),b=smooth(y-v);
  const U=(u+1)&511,V=((v+1)&511)*512;u&=511;v=(v&511)*512;
  return mix(mix(table[u+v],table[U+v],a),mix(table[u+V],table[U+V],a),b)
}
const noise=(x,y,sx=1,sy=sx)=>n(x*sx+661.91,y*sy+322.17);
function grain(x,y,sx=1,sy=sx){
  let a=x*sx,b=y*sy;
  return .56*n(a,b)+.32*n(2.01*a+701,2.01*b-3)+.205*n(4.49*a+62,4.49*b+9)+.167*n(8.0*a,8.0*b)+.104*n(15.76*a,15.76*b)+.07*n(30.05*a,30.05*b);
}
const {sin,cos,pow,exp,abs,sqrt,min,max}=Math;
const sq=x=>x*x;
const base=[
 [224,222,205],[180,180,167],[96,95,90],[202,166,122],
 [212,206,188],[224,220,202],[198,189,168],[214,207,185],
 [169,190,172],[178,146,101],[212,188,144],[238,235,215],
 [211,198,159],[211,174,136],[189,182,157],[211,198,159]
];
for(let t=0;t<16;t++){
    let sx=(t%4)*L,sy=~~(t/4)*L;
    let [R,G,B]=base[t];let image=ct.createImageData(L,L),pixels=image.data;
    for(let row=0;row<L;row++)for(let x0=0;x0<L;x0++){
       let x=x0+t*311,y=row+t*88,
           u=x0/L,v=row/L;
       let wave=grain(x,y,.0123),m=grain(x-69,y+412,.048),tiny=noise(x,y,.53),dust=random()-.5;
       let mottled=.26*wave+.16*m+.07*tiny+.095*dust;
       let edge=min(min(u,1-u),min(v,1-v)),edge1=1-sat(edge,.003,.188),edge2=1-sat(edge,.004,.038);
       let wet=grain(100+x,y,.05,.012),streak=grain(x-101,y,.23,.017);
       let m2=grain(100-x,y,.173);
       let r=R,g=G,b=B,k=1+mottled,h=.5+mottled*.123;
       function color(rd,gr,bl,a){r=mix(r,rd,a);g=mix(g,gr,a);b=mix(b,bl,a)}
       if(t===0||t===8){ // enamel
         let chip=.38*wave+.64*m+.21*m2+.18*dust+.05*streak+.3*edge1+.12*edge2;
         let patina=sat(chip,.34,.64),rust=sat(chip,.565,.649),iron=sat(chip,.7,.83);
         color(157,109,68,patina*.88);
         color(84+42*m2,57+39*m2,36+33*m2,rust);
         color(52,45,37,iron);
         k=.91+.53*mottled+.06*wet+.048*streak+.12*dust*patina;
         k+=.138*sat(chip,.46,.52)*(1-rust);
         k-=.145*edge1+.14*edge2+.075*sat(-streak,.2,.6);
         h=.72+.062*mottled+.023*streak-.49*rust+.09*patina*dust+.08*iron*m2;
       }else if(t===1||t===2){
         let dir=noise(x,y,.015,.66)+.25*noise(x,y,.05,.3);
         let chip=.43*wave+.5*m+.41*m2+.16*dust+.08*dir;
         let rust=sat(chip,.45,.75);
         color(114,77,49,rust*.8);
         if(t===2)color(172,158,126,sat(-chip,.45,.68)*.7);
         k=1+.7*mottled+.10*dir+.042*wet-.2*edge2-.04*edge1;
         h=.53+.29*mottled+.024*dir-.14*rust+.06*dust*rust;
       }else if(t===3||t===13){
          let knot=.5*sin(.008*x0)*.7+grain(x,y,.005)*.6;
          let Y=y+knot*22+5*noise(x,y,.008,.02)+.6*noise(x,y,.012,.19);
          let fibre=grain(x+25,Y,.016,.22),soft=grain(x-9,Y,.0032,.042);
          let thin=r=>cos(r)*.5+.5;
          let line=thin(Y*.86+soft*14);
          let wood=pow(line,5);
          let scratch=sat(m2*.43+.52*wave+.37*soft+dust*.09,.364,.584);
          let dry=sat(.8*m+.5*m2+.3*streak+.2*dust+.16*edge1,.46,.73);
          color(151,117,87,scratch*.74);color(242,217,175,dry*.75);
          k=.93+.21*fibre+.135*soft-.12*wood+.048*line+.055*m+.153*dust-.37*scratch+.12*dry-.12*edge1+.09*edge2;
          h=.66+.11*fibre-.06*wood-.16*scratch-.04*dry+.06*dust;
          if(t===3){
            const rr=Math.hypot((u-.231)*1.09,v-.331)+.0023*tiny+.003*m;
            const rr2=Math.hypot((u-.263)*1.09,v-.342)+.0023*tiny+.003*m;
            const stain=exp(-sq((rr-.08)/.0036))*.37+exp(-sq((rr2-.079)/.004))*.15;
            k*=1-stain*clamp(.77-.46*wave-.64*m-.23*m2);
            const ink=sqrt(sq((u-.724)/.032)+sq((v-.811)/.039))+.23*m+.18*wave+.06*tiny;
            color(32,26,29,.38*(1-sat(ink,.75,1.1)));
          }
          if(t===13){
            const joint=min(abs(v-.184),abs(v-.536),abs(v-.824));
            k*=1-.62*(1-sat(joint,.001,.005))+.075*sat(joint,.004,.008)*(1-sat(joint,.009,.021));
            h-=.25*(1-sat(joint,.001,.007));
          }
       }else if(t===4||t===5||t===6||t===14){
          let fibre=sin(.87*Math.PI*x)*.73+sin(.97*Math.PI*(y+sin(x*.18)))*.61;
          let crinkle=grain(x-91,y,.09,.02);
          let crease=.028*sin(y*.062+x*.089+5*wave)+.04*sin(x*.103-y*.036+1.2*crinkle);
          let dried=pow(max(0,cos(x*.028+y*.011+3*wave)),6)*.059;
          fibre+=crease*3+dried*.81;
          let aging=.39*wave+.28*m+.16*m2+.09*dust+.12*crinkle;
          let stain=sat(aging,.12,.43),spot=sat(aging,.38,.53),speck=sat(m2+.1*dust,.55,.85);
          let bend=.7*wave+.1*m+1.8;
          if(t===5){
             let stripe=(x0+bend)%70;if(stripe<1.5||stripe>67)color(62,92,108,.5)
          }
          if(t===6){
             let stripe=(x0+bend+.1*noise(x,y,.15))%29;
             if(stripe<11||(stripe>14&&stripe<17))color(68,87,91,.74+.16*wave);
          }
          color(161,133,97,stain*.77);
          color(124,89,62,spot*.67);
          color(58,40,28,speck*.57);
          if(t===14||t===4){
             let ctr=t===14?[.47,.372,.166,.155]:[.71,.665,.098,.071];
             let dist=sqrt(sq((u-ctr[0])/ctr[2])+sq((v-ctr[1])/ctr[3]));
             let dist2=sqrt(sq((u-ctr[0]-.19)/.043)+sq((v-ctr[1]+.095)/.041));
             let s=(min(dist,dist2)+.81*wave+m*.38+streak*.07+.11*tiny+.046*dust);
             let dried=1-sat(s,.73,1.08),rose=1-sat(s,1,1.26);
             color(152,93,55,rose*.55);color(87+wave*24,39+wave*37,25+wave*42,dried*.93);
             color(51,26,22,(1-sat(s,.1,.81))*.73);
             k-=.1*rose+.1*dried;
          }
          k*=.95+.07*crinkle+.054*fibre-.19*edge2-.083*edge1-.23*stain-.09*spot;
          h=.5+.10*mottled+.074*fibre+.05*crinkle+.02*dust;
       }else if(t===7){
          let crack=1-sat(abs(grain(x+83,y,.078)+m2*.23),.014,.054);
          let wear=sat(.52*wave+.22*m+.19*streak+.1*dust+.4*edge1+.13*edge2+crack*.085,.467,.61);
          color(246,215,170,wear*.93);
          k=.74+.64*mottled-.11*crack+.21*wear+.064*streak-.06*edge1;
          h=.48+.39*mottled-.18*crack-.16*wear+.065*dust;
          const tear=Math.abs(v-.824+.15*(u-.25)+.022*m+.007*tiny+.014*wave)/.026+sq((u-.261)/.167);
          color(214,176,114,.88*(1-sat(tear,.68,1.14)));
          k*=1+.46*exp(-sq((tear-.69)/.28))-.57*exp(-sq((tear-.31)/.17));
          h-=.22*(1-sat(tear,.52,.78));
       }else if(t===11){
          let crack=1-sat(abs(grain(x+515,y,.0119)+.023*m2),.003,.014);
          let age=.5*wave+.31*m+.29*wet+.082*dust+.23*edge1;
          let stain=sat(age,.31,.67),chip=sat(age,.59,.71);
          color(134,112,69,stain*.65);color(54,45,34,chip);
          color(80,62,45,crack*.49);
          k=.94+.33*mottled-.09*edge2-.12*chip;
          h=.61+.039*mottled-.36*chip-.12*crack;
       }else{
          let fold=t===9?noise(x,y,.21,.01):noise(y,x,.3,.013);
          let flaw=0.45*wave+.25*m+.22*m2+.13*wet+.04*fold+.21*edge1+.115*edge2;
          let stain=sat(flaw,.26,.58),spot=sat(flaw,.54,.71);
          color(124,84,48,stain*.61);color(69,54,36,spot*.76);
          k=.96+.64*mottled+.028*fold-.169*stain-.104*spot-.1*edge2;
          h=.5+.13*mottled+.035*fold-.07*spot;
       }
       const i=(x0+row*L)*4;
       pixels[i]=clamp(Math.round(r*k),0,255);pixels[i+1]=clamp(Math.round(g*k),0,255);pixels[i+2]=clamp(Math.round(b*k),0,255);pixels[i+3]=255;
       heights[(sx+x0)+(sy+row)*D]=h;
    }
    ct.putImageData(image,sx,sy);ct.save();ct.translate(sx,sy);ct.beginPath();ct.rect(0,0,L,L);ct.clip();
    // Irregular wear and scuffing.
    function line(x0,y0,x1,y1,c='#262217',w=1){
       ct.strokeStyle=c;ct.lineWidth=w;ct.beginPath();ct.moveTo(x0,y0);ct.lineTo(x1,y1);ct.stroke();
    }
    function rect(x,y,w,h,c='#453f34',l=1){
       ct.strokeStyle=c;ct.lineWidth=l;ct.strokeRect(x,y,w,h)
    }
    function fill(x,y,w,h,c){ct.fillStyle=c;ct.fillRect(x,y,w,h)}
    function label(text,x,y,size,width=500,c='#362e24',face='Heiti SC'){
       ct.fillStyle=c;ct.font=size+'px "'+face+'"';ct.textAlign='center';ct.textBaseline='middle';ct.fillText(text,x,y,width)
    }
    function circle(x,y,r,col,l=2){ct.strokeStyle=col;ct.lineWidth=l;ct.beginPath();ct.arc(x,y,r,0,Math.PI*2);ct.stroke()}
    function stamp(x,y,angle=0,size=1,text='留 存'){
       ct.save();ct.translate(x,y);ct.rotate(angle);ct.scale(size,size);ct.globalAlpha*=.59;
       rect(-52,-23,104,46,'#861e13',3);rect(-48,-19,96,38,'#972e21',1);
       label(text,0,0,32,89,'#871e14','Songti SC');
       ct.restore()
    }
    for(let j=0;j<(t<4||t===8||t===13?590:95);j++){
       let x=random()*512,y=random()*512,w=5+random()**4*110,theta=random()*6.28;
       if(t===3||t===13)theta=random()*.15-.075;
       ct.globalAlpha=.027+random()**3*.18;
       line(x,y,x+cos(theta)*w,y+sin(theta)*w,random()<.5?'#372a22':'#fff4c3',.43+random()*1.7)
       if(j%6===2){
          ct.globalAlpha*=.74;line(x+1,y+2,x+cos(theta)*w+2,y+sin(theta)*w+2,'#271911',1.3)
       }
    }
    ct.globalAlpha=1;
    if(t===4||t===5||t===14){
       for(let j=0;j<(t===5?37:196);j++){
          ct.globalAlpha=.13+.56*random();
          let x=220+(random()-.5)*150,y=251+(random()-.5)*340;
          if(j%3===2){x=random()*512;y=random()*512}
          ct.fillStyle='#4b2419';ct.beginPath();let r=.25+random()**5*2.1;
          ct.ellipse(x,y,r,r*(.7+random()*1.1),random()*6.28,0,Math.PI*2);ct.fill()
       }
       if(t===4||t===5){
          ct.save();ct.translate(t===5?157:126,t===5?355:152);ct.rotate(-.08);
          ct.globalAlpha=.4;ct.fillStyle='#5c777d';
          ct.fillRect(-25,-8,50,16);ct.fillRect(-8,-25,16,50);circle(0,0,37,'#44676a',3);
          label('总务科',0,53,19,115,'#3b5b60');ct.restore()
       }
    }
    if(t===9){
       ct.globalAlpha=.59;
       rect(38,43,114,114,'#3b3427',4);line(48,119,142,119,'#3b3427',4);
       for(let i=0;i<2;i++){
          let x=76+i*39;line(x,111,x,63,'#3b3427',9);
          line(x,62,x-13,81,'#3b3427',6);line(x,62,x+13,81,'#3b3427',6)
       }
       label('向  上',94,138,22,103);
       label('医疗器械',391,414,29,130,'#2b2621','Songti SC');label('小心轻放',391,445,20,130);
       ct.globalAlpha=.27;
       fill(219,0,63,512,'#997841');line(251,0,251,511,'#664522',4);
       for(let i=0;i<7;i++)line(218+random()*62,0,218+random()*62,512,'#b89966',1.5);
       stamp(103,372,-.18,1.08,'已  验');
    }
    if(t===10){
       ct.globalAlpha=.85;label('住 院 病 案',256,82,39,348,'#44372a','Songti SC');
       line(64,118,448,118,'#704631',4);line(64,125,448,125,'#704631',1);
       for(let i=0;i<5;i++){
          let y=174+43*i;
          label(['登 记 号','科    别','病 区 栋','床 位 号','入院日期'][i],119,y,18,90);line(169,y+11,431,y+11,'#664b34',2)
       }
       label('病案室  留存',255,419,25,190,'#7b4331','Songti SC');
       stamp(342,314,-.18,1.13,'已  封');
       line(31,0,31,512,'#8f5134',1.5)
    }
    if(t===12){
       // top row of four horizontal medicine tags
       let ink=['#8e2a16','#385353','#2c392a','#a3381c'];
       for(let r=0;r<2;r++)for(let c=0;c<2;c++){
          let id=r*2+c;let col=ink[id];let x=c*256,y=r*128;
          ct.globalAlpha=.88;
          rect(x+8,y+7,240,114,col,3);fill(x+10,y+9,236,19,col);
          label(['药　用','外　用','静 脉 滴 注','剧　毒'][id],x+128,y+18,15,210,'#dbcdb1');
          label(['复方碘溶液','消 毒 液','葡 萄 糖','高锰酸钾'][id],x+128,y+54,35,213,col,'Songti SC');
          line(x+17,y+78,x+238,y+78,col,1);
          label('贮藏   遮光 密封保存',x+127,y+88,13,182,col);
          label(['100ml    批号 830108','500ml    批号 840604','250ml   批号 810713','500g    批号 850818'][id],x+128,y+106,14,210,col);
       }
       // Four vertical binder labels
       for(let i=0;i<4;i++){
          let x=i*64;let c=ink[i];ct.globalAlpha=.76;
          rect(x+5,261,54,245,c,1.9);fill(x+5,261,54,10,c);
          for(let j=0;j<4;j++)label(['住院病案','值班记录','病历存档','旧案封存'][i][j],x+32,307+j*35,28,47,c,'Songti SC');
          line(x+6,449,x+58,449,c,2);label(['甲','乙','卷','丙'][i],x+32,477,26,38,c);
       }
       ct.globalAlpha=.92;
       rect(265,264,238,113,'#913319',4);
       label('有 毒 药 品',384,306,32,211,'#913319','Heiti SC');
       label('专柜保管',384,350,21,129,'#913319');
       rect(265,394,238,108,'#3b3224',3);
       label('院 内 财 产',384,421,21,184);
       label('病 区 专 用',384,467,31,188,'#62412a','Songti SC');
    }
    if(t===15){
       // monitor CRT top left
       ct.globalAlpha=.94;fill(0,0,256,192,'#1b2824');ct.globalAlpha=.39;
       for(let x=8;x<256;x+=16)line(x,4,x,188,'#5c856e');
       for(let y=8;y<192;y+=16)line(4,y,251,y,'#5c856e');
       let prev=108;for(let x=14;x<242;x++){
          let f=(x-14)%89;
          let y=102-.5*sin(x*.77)-6*exp(-sq((f-12)/3))+5*exp(-sq((f-21)/1.9))-54*exp(-sq((f-25)/1.7))+18*exp(-sq((f-29)/2.5))-15*exp(-sq((f-45)/7))+4*sin(.09*x);
          ct.globalAlpha=.13;line(x-1,prev,x,y,'#5ff8aa',6.1);
          ct.globalAlpha=.85;line(x-1,prev,x,y,'#b8ffd4',1.65);prev=y;
       }
       label('ECG     ~     1 mV     II',91,21,14,205,'#b7d2b5','Arial');label('68',216,27,21,44,'#c6e9c7','Arial');
       label('25 mm/s',55,168,13,141,'#87b08f','Arial');
       // speaker
       ct.globalAlpha=1;fill(256,0,256,192,'#28281f');
       for(let r=0;r<32;r++)for(let c=0;c<47;c++){
         ct.globalAlpha=.48+random()*.52;
         let x=258+5.5*c+(r%2)*2.8,y=3+r*6;
         if(x<258||x>510)continue;
         circle(x,y,2.1,'#5e5a47',.8);circle(x,y,1.42,'#120f0c',1.1);
       }
       // phone dial
       ct.globalAlpha=.9;fill(0,192,256,256,'#241e18');circle(128,320,109,'#847355',5);
       circle(128,320,87,'#c2ab83',37);circle(128,320,58,'#9a8968',3);
       for(let i=0;i<10;i++){
         let a=(26+i*29)*Math.PI/180;let x=128+cos(a)*88,y=320-sin(a)*88;
         label(String((i+1)%10),x,y,22,28,'#19130f','Arial')
       }
       circle(128,320,28,'#d6c49b',36);
       label('院 内',128,303,15,69,'#6b4625');line(101,318,155,318,'#73532e',1.5);label('分 机',128,333,18,65,'#391e16');
       // VU meter
       ct.globalAlpha=.87;rect(265,201,238,110,'#362915',4);
       for(let i=0;i<=20;i++){let a=(i-10)*.065;line(384+sin(a)*146,378-cos(a)*146,384+sin(a)*((i%4)?139:131),378-cos(a)*((i%4)?139:131),i<15?'#2a2115':'#ad3826',2.4)}
       label('V U',384,281,18,160);line(403,308,332,247,'#9a2116',4)
       // switches, panel
       fill(264,328,240,114,'#302b21');rect(268,332,232,106,'#d5c095',1.5);
       label('诊 疗 仪 器 厂',384,355,21,200,'#e5d39c','Songti SC');
       label('DX–2 型　心电监护仪',384,383,17,201,'#d8be8f');
       label('出厂日期   一九八四年',384,414,16,211,'#d6bf8f');
       // tape spine, lamp logo
       fill(4,454,247,53,'#cab579');line(10,501,243,501,'#9d4529',4);
       label('夜 班 录 音',126,478,23,226,'#3b2815','Songti SC');
       fill(262,455,246,51,'#342f21');label('录 音   回 放   快 进   停 止',385,478,16,224,'#f6d4a1')
    }
    ct.restore();
 }
 // Frayed patches photographically scuff overly precise marks.
 let all=ct.getImageData(0,0,D,D);let p=all.data;
 for(let y=0;y<D;y++)for(let x=0;x<D;x++){
   let t=~~(y/512)*4+~~(x/512);let i=(y*D+x)*4;
   let q=.94+.1*random();
   if(t===12||t===15){
      let dirt=.63*grain(x,y,.025)+.51*noise(x,y,.44)+.19*(random()-.5);
      q*=1-.38*sat(dirt,.21,.71)+.075*dirt;
      let erode=(1-sat(dirt,-.75,-.46))*.32;
      for(let c=0;c<3;c++)p[i+c]=mix(p[i+c],c===0?156:c===1?137:97,erode)
   }
   p[i]*=q;p[i+1]*=q;p[i+2]*=q;
 }
 ct.putImageData(all,0,0);
 let normal=Buffer.alloc(D*D*3);
 for(let y=1;y<D-1;y++)for(let x=1;x<D-1;x++){
   let i=y*D+x;
   let dx=(heights[i-1]-heights[i+1])*.95,dy=(heights[i+D]-heights[i-D])*.95;
   let a=127.5/sqrt(1+sq(dx)+sq(dy));
   normal[i*3]=Math.round(127.5+dx*a);normal[i*3+1]=Math.round(127.5+dy*a);normal[i*3+2]=Math.round(127.5+a)
 }
 Promise.all([
   sharp(atlas.toBuffer('image/png')).webp({quality:90,effort:5}).toFile('public/textures/prop-surface.webp'),
   sharp(normal,{raw:{width:D,height:D,channels:3}}).webp({quality:86,effort:5}).toFile('public/textures/prop-normal.webp')
 ]).then(console.log)
