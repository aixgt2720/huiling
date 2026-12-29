"""Original procedural surface atlas, The Last Bell. No source images.
Run with Python 3 + numpy, scipy and pillow."""
from pathlib import Path
import numpy as np, math, random
from PIL import Image, ImageDraw
from scipy.ndimage import map_coordinates, gaussian_filter

out = Path(__file__).resolve().parents[2] / 'public' / 'textures'
out.mkdir(parents=True, exist_ok=True)
np.random.seed(170621)
random.seed(171007)
size=2048
albedo = np.full((size,size,3),125, dtype=np.uint8)
pack = np.full((size,size,3), (127,185,0), dtype=np.uint8)
def start(x0,y0,W,H):
    global wa,ha,xx,yy,u,v,x,y,c,r,b,m,p,q,h
    wa,ha=W,H
    xx,yy=x0,y0
    v,u=np.mgrid[1:0:H*1j,0:1:W*1j].astype('f')
    u,v=(u*W-4)/(W-8), (v*H-4)/(H-8)
    x,y=(u-.5)*.26,(v-.5)*.32
    p,q,h=n(20),n(80),n(300)
    c=np.zeros((H,W,3),dtype='f')
    r=np.zeros_like(x)+.77
    b=np.zeros_like(x)+.5
    m=np.zeros_like(x)
def n(w,t=None):
    if t is None: t=int(w*ha/wa)
    if w>=wa and t>=ha:return np.random.randn(ha,wa).astype('f')
    xi=np.random.randn(max(t,1),max(w,1)).astype('f')
    return map_coordinates(xi,[v*t, u*w],order=3, mode='grid-wrap')
def clip(a):return np.clip(a,0,1)
def finish():
    albedo[yy:yy+ha,xx:xx+wa] = np.clip(c,0,255).astype('uint8')
    pack[yy:yy+ha,xx:xx+wa] = (clip(np.stack([b,r,m],axis=-1))*255).astype('uint8')
def dye(col,a=1):
    global c
    f=clip(np.asarray(a,dtype='f'))[...,None]
    c*=1-f
    c+=np.asarray(col,dtype='f')*f
def add(amount,channel=(1,1,1)):
    global c
    c+=np.asarray(amount,dtype='f')[...,None]*np.asarray(channel,dtype='f')
def G(x0,y0,sx,sy):
    return np.exp(-((x-x0)/sx)**2-((y-y0)/sy)**2)
def rad(x0,y0,sx,sy):
    return np.hypot((x-x0)/sx,(y-y0)/sy)
def wisps(amount,drift=1.,width=.7,warp=1.,area=(0,0,1,1),branch=.04):
    # Directional vein field with meandering forks in normalized UV.
    img=Image.new('L',(wa*2,ha*2),0)
    draw=ImageDraw.Draw(img)
    rand=random.uniform
    def drawline(x0,y0,angle,limit,w,a):
        line=[]
        d=angle
        for i in range(limit):
            d+=rand(-.33,.33)*warp
            d=.92*d+.08*angle
            l=rand(.005,.013)
            x0+=l*math.cos(d)
            y0+=l*math.sin(d)
            line.append((round(x0*2*wa),round(y0*2*ha)))
            if w>.7 and rand(0,1)<branch: drawline(x0,y0,d+rand(-1.,1.),round((limit-i)*.75),w*.51,a*.7)
        if len(line)>1: draw.line(line,fill=int(255*a),width=max(1,round(w*2)))
    for i in range(amount):
        drawline(rand(area[0],area[2]),rand(area[1],area[3]),math.pi*.5+rand(-drift,drift),random.randint(9,58),rand(.45,1.4)*width,rand(.36,.92))
    return np.asarray(img.resize((wa,ha),Image.Resampling.LANCZOS),dtype='f')/255

def skin(gh):
    global b,r
    dye([184,182,179] if gh else [173,120,92])
    add(p*4+q*4+h*2+n(8)*6+n(127)*1.7+(n(wa)+n(350,340))*2)
    add(p*6+q*3,(1,.2,.08))
    dye([45,74,79] if gh else [91,78,82], (p*.1+n(5)*.28)*.6)
    # Subtle broken capillaries, larger veins, tiny follicles.
    t=wisps(26,2,1.4,1.3)
    dye([44,68,74],(t*.46+gaussian_filter(t,3)*1.2)*(.8 if gh else .37))
    dye([116,36,39],wisps(80,math.pi,.58,1.9)*(.57 if gh else .21))
    scars=wisps(17,.7,.85,1.5)
    dye([104,49,41],scars*(.72 if gh else .29))
    b-=.15*scars
    pores=n(340)
    spot=clip(1.7*(pores-1.9))+clip(2*(n(170)-2.35))
    dye([60,39,28],spot*(.58 if gh else .47))
    b+=n(wa)*.024+pores*.019+q*.027+p*.012-scarp(scar=spot)*.035
    r+=q*.03+h*.016+p*.054
    if gh:
        discolor=n(8)*.12+p*.09+q*.06
        dye([61,54,57],discolor*.74)
        wash=clip(p*.24+n(11)*.26-.25+q*.18+h*.092)
        dye([64,53,51],wash*.57)
        crack=wisps(53,2,.54,2)
        dye([61,39,33],crack*.65)
        b-=.11*crack
        r-=wash*.12

def scarp(scar):return clip(scar)
def face(gh):
    global b,r
    skin(gh)
    a=np.abs(x)
    eye=.021 if gh else .023
    yc=y-eye-(a-.043)*.13
    side=1 if gh else .94
    xe=(a-.043)*side
    eyeD=np.hypot(xe/.032, yc/.024)
    dye([72,54,56] if gh else [91,46,40],(.28 if gh else .16)*G(0,-.039,.09,.075))
    dye([73,82,79] if gh else [107,74,57], (a/.13)**2*.42)
    dye([61,44,42], clip((-.10-y)*21)*.45)
    # Upper face, brows, cheekbone and hollow eye.
    e=eyeD+.042*p+.033*q
    dye([66,59,61] if gh else [93,53,43],np.exp(-(e/1.54)**2)*(.7 if gh else .58))
    dye([124,79,76] if gh else [120,76,58],np.exp(-((eyeD-1.23)/.38)**2)*.28)
    under=np.exp(-((yc+.021+.008*np.cos(xe/.032*3))/.012)**2-(xe/.03)**2)
    dye([48,55,65] if gh else [107,67,52],under*(.59 if gh else .24))
    dye([96,68,64] if gh else [124,66,53],np.exp(-((a-.06)/.026)**2-((y+.045-(a-.062)*.8)/.022)**2)*.41)
    add(np.exp(-((a-.059)/.025)**2-((y+.013)/.014)**2)*14)
    add(np.exp(-((a-.045)/.04)**2-((yc-.025)/.014)**2)*14)
    for i in range(4):
        crow=yc+.018+i*.003-.007*(xe/.03)**2-.00052*p-.0002*q
        f=clip(np.exp(-(crow/.0008)**2-(xe/.032)**2))*(.29 if gh else .068)
        b-=f*.17
        dye([47,26,24],f*1.05)
    if gh:
        # Soot, bruising and streaks under the eyes
        field=clip(1.5-e-.08*h-.15*q-.13*p)
        dye([38,28,29],field*.89)
        pigment=(clip(n(135,8)*.25+n(415,23)*.27+n(66,6)*.18+.2))
        streak=clip(1.1-np.abs(xe-.004*p+.005*yc)/.033)*clip(-yc*115)*clip(1.26+yc*14+.12*p+.049*h)
        dye([32,24,25],streak*(pigment*1.35+.46))
        for i in range(8):
            xc=.042+random.uniform(-.022,.022)
            yy=random.uniform(.025,.094)
            xx=(a-xc)+p*.00072+q*.00025+(.019*i-.086)*yc
            trail=clip((yy+yc+p*.004)*160)*clip(-yc*166)*np.exp(-(xx/random.uniform(.00045,.0024))**2)
            dye([28,21,24],trail*.96)
            r-=trail*.24
        f=clip((1.1-e)*3)
        dye([12,8,9],f*.98)
        dye([6,5,6],clip((.82-e)*7.8))
        r+=f*.15
        b-=f*.07
    else:
        brow=yc-.0225+.008*(xe/.032)**2
        thick=clip(.85-xe/.07)
        f=clip((.034-np.abs(xe))*181)*clip((.0047*thick-np.abs(brow))*470+h*.21)
        dye([35,26,21],f*.86)
        b+=f*.04
        stubble=clip((-.034-y-(.079-a)*.31)*46)*clip((.104-a)*82)
        dye([64,62,57],stubble*clip(.26+n(420)*.12))
        dye([73,38,32],np.exp(-(yc/.009)**2-(xe/.023)**2)*.49)
    # Nose, alae and philtrum
    bridge=np.exp(-(x/.010)**2-(y/.031)**2)
    add(bridge*17)
    nostril=np.exp(-((a-.0105)/.005)**2-((y+.0212-(a-.011)*.23)/.0025)**2)
    dye([43,24,23],nostril*.91)
    b-=nostril*.21
    dye([94,61,55],np.exp(-((a-.016)/.004)**2-((y+.013)/.008)**2)*.34)
    add(G(0,-.013,.012,.006)*9)
    r-=G(0,-.014,.025,.016)*.14
    dye([106,63,58],G(0,-.031,.0037,.008)*.34)
    curve=a-.020+(y+.012)*.76-.0016*p
    fold=np.exp(-(curve/(.002 if gh else .003))**2-((y+.037)/.018)**2)
    dye([69,36,32],fold*(.66 if gh else .24))
    b-=fold*.11
    if gh:
        # Vertical blue-black seams at the jaw, dried rust staining and lip tissue.
        ny=y+.062-.015*(x/.053)**2+.0016*np.sin(x*102)
        mouth=np.hypot((x/.055)**2,ny/.024)
        smear=clip((2.02-mouth)*.64+n(19)*.32+n(100)*.087+q*.09)*clip(-y*43-.64)
        dye([65,30,30],smear*.81)
        drop=clip(.62+n(228,13)*.28+n(38,5)*.32+n(462,16)*.15)*clip((-y-.049)*37)*clip(1.42-a/.039)
        dye([53,24,27],drop*.86)
        dye([105,55,46],np.exp(-((mouth+.03*p+.05*q-1.32)/.27)**2)*.7)
        lips=clip((1.19-mouth-.034*q-.045*p)*6)
        dye([43,16,21],lips*.94)
        r-=lips*.29
        b+=n(160,54)*.092*lips
        g=clip((1.05-mouth)*14.5)
        dye([7,4,5],g)
        r+=g*.44
        m[:]=clip(g*1.36 + clip((.91-e)*5)*.39)
        scuff=wisps(38,2,.78,1.57,area=(.24,.65,.76,.88))*clip(1.45-mouth*.45)
        dye([17,8,9],scuff*.9)
    else:
        ny=y+.048-.0024*(x/.034)**2+.0018*G(0,-.049,.006,.02)
        mouth=np.hypot(x/.033,ny/.010)
        dye([119,56,52],clip((1.12-mouth+.05*p)*5)*.8)
        dye([68,31,27],np.exp(-(ny/.0016)**2-(x/.028)**4))
        b+=np.exp(-((ny+.004)/.003)**2-(x/.024)**2)*.08
        r-=np.exp(-(mouth/.91)**2)*.13
    # Hairline and grain
    dye([37,29,26],clip((y-.103+.35*(a-.05)+.002*p)*62)*.82)
    add(h*1.9+n(wa)*1.55)
    finish()
def death_mask():
    global b,r,c,m
    # Ashen parchment, trapped blue-grey capillaries and hairline splits.
    skin(True)
    a=np.abs(x)
    base=np.mean(c,axis=-1)
    c=base[...,None]*np.array([1.057,1.023,1.012],dtype='f')
    add(p*5.6+q*3.2+n(14)*5.4)
    dye([71,60,65],clip(p*.26+n(10)*.26+q*.11-.06)*.5)
    dry=wisps(37,2,1.2,2)
    halo=gaussian_filter(dry,1.8)
    dye([83,60,60],dry*.54+halo*.65)
    b-=dry*.09
    # Angular cheekbone with the cheek itself almost entirely sunken.
    hollow=G(.06,-.039,.026,.024)+G(-.06,-.039,.026,.024)
    dye([40,36,39],hollow*.53)
    edge=np.exp(-((y+.024-(a-.059)*.8)/.009)**2-((a-.056)/.026)**2)
    dye([48,42,42],edge*.53)
    add(np.exp(-((a-.053)/.028)**2-((y+.006-(a-.063)*.47)/.012)**2)*16)
    temple=np.exp(-((a-.083)/.012)**2-((y-.028)/.037)**2)
    dye([64,56,52],temple*.49)
    dye([45,41,41],np.exp(-((y+.115)/.016)**2)*clip(.44+a*5.4))
    dye([45,44,46],clip((a-.069)*15)*.75)
    # Wrinkled, blackened sockets, and swept oblique forehead folds.
    dx=a-.042
    dy=y-.020-dx*.136
    wr=dx/.032
    e=np.hypot(dx/.0281,dy/.0187)
    irregular=e+.044*p+.023*q+.009*h
    dye([61,54,55],np.exp(-(irregular/1.81)**2)*.96)
    dye([32,27,28],np.exp(-(irregular/1.32)**2)*.96)
    brow=(y-.043)-dx*.163+.007*wr*wr
    brow2=(y-.051)-dx*.173+.009*wr*wr
    dye([91,76,72],np.exp(-(brow/.0087)**2-(dx/.027)**2)*.51)
    add(np.exp(-(brow2/.008)**2-(dx/.032)**2)*20)
    for i in range(4):
        line=y-.048-i*.006-.004*(x/.079)**2-.0025*np.sin(108*x+.97*i)-.00073*p-.00018*q
        fold=clip(np.exp(-(line/.00081)**2-(x/.052)**2))*.32
        b-=fold*.13
        dye([47,36,32],fold*.74)
    for s in [-1,1]:
        worry=x-s*(.009+.009*np.cos(53*y+.75))+.00075*p+.00021*q
        line=np.exp(-(worry/.00186)**2-((y-.046)/.021)**2)
        b-=.086*line
        dye([55,48,47],line*.41)
    for i in range(5):
        line=dy+.017+i*.0026+.003*np.cos(dx/.029*3)-.00052*p-.00015*q
        shade=clip(np.exp(-(line/.00093)**2-(dx/.03)**2))*.5
        b-=shade*.107
        dye([35,26,25],shade*.81)
    # Scabbed drainage and fine vessels leading away from each orbit.
    pigment=clip(n(198,19)*.21+n(483,53)*.19+n(81,12)*.19+.1)
    streak=clip(1.1-np.abs(dx-.004*p+.071*dy)/.031)*clip(-dy*93)*clip(1.15+dy*18+.12*p+.049*h)
    dye([32,24,28],streak*(pigment*.97+.17))
    for i in range(7):
        xc=.042+random.uniform(-.021,.022)
        sy=random.uniform(.023,.068)
        dd=(a-xc)+p*.00085+q*.00025+(.031*i-.104)*dy
        trail=clip((sy+dy+p*.004)*160)*clip(-dy*166)*np.exp(-(dd/random.uniform(.00038,.00167))**2)
        dye([30,21,23],trail*.83)
        r-=trail*.17
    veins=wisps(21,.72,.69,1.69,area=(.23,.437,.76,.506),branch=.137)
    dye([61,34,33],veins*.79)
    b-=veins*.049
    dark=clip((1.59-irregular-.05*h)*1.34)
    dye([20,15,16],dark*.86)
    core=clip((1.21-irregular)*2.93)
    dye([5,4,5],core)
    r+=core*.12
    b-=.094*core
    m[:]=core*.83
    # Narrow pinch at the root of the nose, dark nostrils and ridge.
    add(np.exp(-(x/.0083)**2-((y-.009)/.027)**2)*19)
    dye([79,67,67],np.exp(-((a-.014)/.006)**2-((y-.007)/.023)**2)*.34)
    dye([75,58,57],np.exp(-((a-.018)/.0025)**2-((y+.015)/.006)**2)*.49)
    dye([63,44,42],np.exp(-((a-.008)/.014)**2-((y+.024)/.0045)**2)*.56)
    nostril=np.exp(-((a-.0109)/.0045)**2-((y+.0206-(a-.011)*.23)/.0026)**2)
    dye([17,12,12],nostril)
    b-=nostril*.16
    r-=G(0,-.014,.021,.014)*.166
    add(G(0,-.011,.012,.006)*17)
    dye([72,56,52],G(0,-.031,.004,.009)*.29)
    # Deep oblique nasolabial furrows, several hairline wrinkles beneath.
    for i in range(4):
        curve=a-.023+(y+.018)*(.59+.029*i)-.0011*p-.00025*q-.003*i
        mask=np.exp(-(curve/(.00154-.00016*i))**2-((y+.04+.003*i)/.023)**2)
        dye([52,37,35],mask*(.57-.084*i))
        b-=mask*.11
    # Desiccated mouth, bruised rolled vermilion and dark throat.
    ny=y+.062-.004*(x/.043)**2+.00081*np.sin(108*x)
    oral=np.hypot(x/.043,ny/.0237)
    theta=np.arctan2(ny/.0237,x/.043)
    ridges=np.sin(87*theta+p*.9)+.51*np.sin(117*theta+q*.51)+.57*np.sin(151*theta)
    stain=clip((1.71-oral)*.91+p*.08+q*.039+h*.052)
    dye([79,69,74],stain*.84)
    pool=np.exp(-((oral-.984)/.21)**2)
    dye([58,44,47],pool*.97)
    add((ridges*11+q*6)*pool)
    b+=pool*(.061*ridges+.04*q)
    r-=pool*.318
    drop=clip(.34+n(173,17)*.24+n(43,4)*.26+n(247,16)*.17)*clip((-y-.069)*36)*clip(1.27-a/.034)
    dye([61,32,34],drop*.67)
    oralCore=clip((1.03-oral)*13)
    dye([4,3,4],oralCore)
    m[:]=np.maximum(m,oralCore)
    r+=oralCore*.48
    for i in range(7):
        line=a-.043+(y+.055)*.214-i*.0023-.00071*p-.00023*q
        fold=np.exp(-(line/.00074)**2-((y+.064)/.024)**2)
        dye([54,41,41],fold*.45)
        b-=fold*.059
    # Root shadows in the uneven hairline.
    dye([28,23,24],clip((y-.083+.31*(a-.05)+.0027*p)*68)*.92)
    dye([54,45,45],clip((y-.053+.24*(a-.047)+.006*p)*36)*.69)
    add(h*2.1+n(wa)*1.8)
    finish()

start(0,0,768,896)
death_mask()
start(768,0,512,896)
skin(True)
vein=wisps(45,.6,1.15,1.1)
dye([47,47,53],vein*.69)
bruise=clip((n(7,11)+p*.7+q*.36+n(122,14)*.25)*.43-.34)
dye([57,48,48],bruise*.72)
dye([62,52,51],clip(.31-v)*2.8)
finish()
start(1280,0,512,640)
face(False)
start(1280,640,512,256)
# Padded equipment cloth; four small cloth tags horizontally, one per investigator.
dye((200,192,168))
add(p*7+h*6+q*10)
b+=h*.035+.025*np.sin(u*wa*2.)+np.cos(v*ha*2.)*.024
r+=q*.08
f=clip((np.minimum(np.minimum(u,v),np.minimum(1-u,1-v))-.036)*84)
dye([42,29,22],(1-f)*.62)
# handmade numerals printed on painted tags
digits={'0':'abcedf','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','7':'abc'}
d=Image.new('L',(wa,ha),0)
draw=ImageDraw.Draw(d)
def number(x,y,k,scale):
    width,height=49*scale,88*scale
    seg=[(0,0,1,0),(1,0,1,.5),(1,.5,1,1),(0,1,1,1),(0,.5,0,1),(0,0,0,.5),(0,.5,1,.5)]
    for i,j in enumerate(seg):
        if 'abcdefg'[i] in digits[k]:
            draw.line((int(x+j[0]*width),int(y+j[1]*height),int(x+j[2]*width),int(y+j[3]*height)), fill=238,width=int(10*scale))
for i,j in enumerate('017'):
    number(29+i*67,24,j,1.1)
for i,j in enumerate('1234'):
    number(38+i*123,148,j,.92)
# Hatched accreditation mark.
for i in [0,1,4,6,8,9,13,14,16,18,21,22,24,25]:
    draw.rectangle((249+9*i,23,253+9*i,86),fill=202)
draw.rectangle((246,99,481,107),fill=178)
ink=np.asarray(d,dtype='f')/255
dye([37,28,26],ink*clip(.9+h*.19+q*.15))
b-=ink*.035
finish()
start(1792,0,256,896)
strand=n(222,4)*.43+n(135,4)*.47+n(74,6)*.48+n(36,2)*.27+n(253,20)*.3
dye([22,21,21])
add(strand*20+n(19,2)*7+n(110,5)*8+h*1.7)
c[:]=np.clip(c,6,85)
b+=strand*.34
r=clip(.711+strand*.093+n(22,2)*.122+n(128,6)*.049)
finish()

def cloth(ward):
    global b,r,m
    dye([149,148,146] if ward else [87,94,76])
    f1=n(6);f2=n(38);grain=n(wa)
    weave=np.sin(u*wa*2.18)*np.sin(v*ha*2.16)+np.sin((u*wa-v*ha)*1.72)*.58
    add(f1*7+p*7+q*6+h*5+grain*4+weave*5)
    b+=q*.025+grain*.046+weave*.052+p*.015
    r+=q*.05+f1*.05+grain*.034
    if ward:
        ob=n(47,11)*.12+n(17,7)*.086
        mold=clip(f1*.08+n(10)*.1+p*.22+q*.2+ob+h*.19+.15)
        dye([90,83,72],mold*.53)
        splatter=clip(n(6)*.21+p*.28+q*.14+h*.23+grain*.086-.14)
        dye([82,65,46],splatter*.51)
        b-=splatter*.091
        drips=n(200,9)*.22+n(32,5)*.28+n(520,12)*.087+q*.092+h*.083
        # Lower hem sludge, creases, pin pricks
        hem=clip(1-v*5+p*.085+drips*.48+f1*.17+q*.092)
        dye([46,38,34],hem*.87)
        r-=hem*.18
        b+=hem*(grain*.041+h*.087)
        chest=clip((v-.41)*1.52)*clip(1.28-np.abs(u-.5)*6)
        dye([62,42,37],chest*clip(1.04+drips*.94+n(10)*.32+p*.18+q*.14+h*.085)*.75)
        for u0,v0,wid,len0 in [( .45,.88,.039,.14 ),(.59,.71,.035,.09),(.53,.62,.016,.08),(.34,.25,.045,.14),(.61,.09,.09,.085),(.9,.48,.13,.05)]:
            stain=np.hypot((u-u0+.003*p+.003*q)/wid,(v-v0+.008*h)/len0)
            f=clip(1.3-stain+p*.27+drips*.68+q*.19+h*.14)
            dye([64,41,34],f*.78)
            r-=f*.21
        # Bronze oxidized rust spots and faded stitching.
        spice=clip((h+q*.58+p*.44+n(wa)*.2-2.1)*1.72)
        dye([50,34,30],spice*.91)
        b-=spice*.12
        tear=wisps(34,.22,1.4,.89)
        dye([38,34,28],tear*.66)
        b-=tear*.15
    else:
        dye([45,44,38],clip(q*.15+p*.25+f1*.11+.06+grain*.09))
        dye([148,136,103],clip(n(29)*.22+h*.093+n(301,12)*.056+p*.09-.1)*.63)
        hem=clip(1-v*6+p*.16+q*.09+h*.08)
        dye([33,31,26],hem*.63)
        fade=wisps(82,2.94,.73,1.)
        dye([213,199,163],fade*.42)
        b-=fade*.087
    finish()
start(0,896,1024,1152)
cloth(True)
start(1024,896,768,1152)
cloth(False)
start(1792,896,256,384)
dye([193,143,71])
add(p*12+q*12+h*5+n(13)*14)
pit=clip(q*.23+p*.4+n(8)*.27-.48)
dye([40,59,42],pit*.92)
scratch=wisps(180,3,.42,.28)
dye([230,212,174],scratch*.7)
r=.36+pit*.41+q*.06+p*.08-scratch*.21
m=(.85-pit*.53+scratch*.13)*.72
b+=q*.03+scratch*.14-pit*.13
finish()
start(1792,1280,256,384)
dye([85,55,38])
add(p*7+q*7+h*5+n(9)*9)
scar=wisps(26,2.7,.8,.85)
dye([159,129,87],scar*.74)
r=.55+q*.043+p*.05+scar*.18
b+=q*.048+h*.072+p*.035-scar*.16
finish()
start(1792,1664,256,256)
dye([218,214,196])
add(p*7+q*8+h*4+n(9)*11)
b+=q*.034+h*.034+.05*np.sin(u*wa*1.86)*np.sin(v*ha*1.85)
r+=q*.05
finish()
start(1792,1920,256,128)
dye([243,241,238])
add(p*3+q*4+h*3)
b+=q*.019+h*.012
r=.49+q*.046+p*.068
finish()
start(1984,1920,64,128)
# Near-black light-absorbing region for the inside of the throat.
edge=clip((np.hypot((u-.5)*1.41,(v-.53)*1.56)-.341)*2.31)
ring=np.arctan2((u-.5)*1.33,v-.54)
dye([2,1,2])
dye([48,22,24],edge*.89)
add((4.1*np.sin(ring*31+p*.91)+q*4.31+h*2.1)*edge)
b+=edge*(.19*np.sin(ring*13+2*p)+.068*q)
r[:]=clip(.93-.42*edge+p*.052)
m[:]=clip(1-edge*.24)
finish()
Image.fromarray(albedo).save(out/'char-fabric.webp',quality=89,method=6)
Image.fromarray(pack).save(out/'char-surface.webp',quality=78,method=6)
