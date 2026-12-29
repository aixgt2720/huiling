import {caseTitles,caseDocs,extraLoot,chapters} from './chapters.js'
// Fragments are re-read from the same per-run manifest, even after reconnecting.
export const hospital='槐安疗养院'
export const difficulties=[
  {name:'听雨',tag:'叙事',description:'她走得慢，雨声盖得住脚步。',grace:100,sight:8.3,speed:2.27,walk:1.08,lost:2.55,ears:.73,ties:3},
  {name:'值夜',tag:'标准',description:'走廊很长。她听得见你奔跑。',grace:66,sight:11,speed:3.03,walk:1.27,lost:3.65,ears:1,ties:2},
  {name:'封院',tag:'困难',description:'没有多少时间。她已经在巡房了。',grace:17,sight:14,speed:3.59,walk:1.53,lost:5.7,ears:1.37,ties:1}
]
export const filmNames=['颅','手','胸']
export const evidence=['order','name','testimony']
export const storyIds=['handover','frontCall','repair','strap','calls','dose','safeNote','xnote','order','testimony','empty','name','music','bed0','bed1','bed2',...Object.keys(caseTitles)]
export const titles={...caseTitles,
 handover:'交班簿',frontCall:'总机 · 未挂断',repair:'电工手记',strap:'约束带登记',calls:'夜间呼叫记录',
 dose:'领药单',safeNote:'胶片袋背面',xnote:'借片条',order:'封门通知',testimony:'缺口磁带',empty:'空床清单',name:'被折起的照片',
 music:'点歌台',bed0:'一张欠条',bed1:'电报底稿',bed2:'家书',film:'显影记录',powerTag:'配电室 · 检修签',gate:'门禁铭牌'
}
export const pickupLabels={...extraLoot,fuse:'瓷芯保险管',films:'牛皮纸片袋',key:'铁闸铜匙'}
export const times=['02:07','02:09','02:12']
export function documentFor(id,r){
 const labels=r.order.map(n=>201+n)
 const entries={
  handover:['1987 年 7 月 16 日　夜班','小陶，\n今晚起，铁闸的钥匙仍归保卫科，电闸别拉。二楼的红灯但凡还有一盏亮着，底下那扇门就不会放行。\n\n病案室送来的那页呼叫记录给我留着。上回去晚了，有人等了一整夜。','沈棠　工号 017'],
  gate:['槐安疗养院　总务科','夜间联锁　试行\n\n一　市电回路闭合\n二　保卫科铜匙核验\n三　楼上呼叫全部应答\n\n以上三路均亮绿灯，方可提闸。','切勿用力撞击'],
  frontCall:['门厅总机　录音带','〔电流声〕\n\n“喂？还在楼下吗？我在二楼，门从外头……别跑。你听，她在听脚步。”\n\n“更衣柜的门，轻轻带上。”\n\n〔一阵铃声，听筒落地〕','1997 年 7 月 16 日　02:06'],
  repair:['配电室　7 月 12 日','保险管又熔了。洗衣房那帮人拆了我的备用件，用完就搁在机顶上。\n\n这排小闸只管分流。合上的几路加起来，一安都不能差。多了吵醒一楼，少了二楼那灯不亮。','老范'],
  powerTag:['检修签　未销号','瓷芯临借至一楼洗衣房。\n\n合闸前核对铭牌。\n额定负载　'+r.amps+' A','范　7 / 16'],
  strap:['留观室　未归档','昨晚她把守门的也绑上了。\n左腕，右腕，最后是腰。每拉开一道束扣，等红线压到扣眼就松手。用力过头，锁簧会弹回来。\n\n千万轻点。铃线藏在第一道扣里。\n\n一个人就难了。等扣眼对准红线，再挣。','字迹在这里被水洇透'],
  calls:['夜班总机　原始底联','床号　　　　　　首次呼叫\n'+[0,1,2].map(n=>' '+(201+n)+'　　　　　　 '+times[r.order.indexOf(n)]).join('\n')+'\n\n先响的，先回。每床的红钮就在枕边。\n弄乱了次序，只好让她们再叫一遍。','02:13　总机失电'],
  dose:['药房　退药回执','安神片，三份，原封退回。\n\n二〇一说，再睡一夜会误了火车。二〇二说，家里的电报还没到。二〇三把药吐在我手心。\n\n护士长让她们都睡着。我说好。','沈棠'],
  safeNote:['保卫科　钥匙柜','老范眼睛花了，把柜号抄在三张底片下面。一行三个，按柜门上的部位排。\n\n又不是什么稀罕宝贝，一把大门钥匙罢了。\n\n——隔壁放射科的灯修好了？','背面沾着显影液'],
  xnote:['放射科 · 借片登记','颅骨正侧位，手部正位，胸部正位。\n上列三片已装牛皮纸袋，由二楼手术室借阅，术后归还。\n\n没有电的时候，片上那些铅字一个都看不清。','借阅人　陶春'],
  order:['院办字　七一六号','上级明早来人，看完示范病房就走。\n\n为防有人溜出去告状，今夜锁好二楼病区。总机登记照抄昨日。三张床统一填“已转院”。\n\n不得再以任何理由开启铁闸。','槐安疗养院　院务办公室'],
  testimony:['护士长室　带面 B','“烟是从配电室上来的。保卫科拿了钥匙，叫我先走。沈棠把我推进楼梯间，自己又往回跑了。”\n\n“那份说她失职的证词……是我签的。”\n\n〔沉默十一秒〕\n\n“我姓陶。今天满十年了。”','1997 年 7 月 16 日　01:52'],
  empty:['复苏室　清点单','空床三张。\n\n床底有一只烧黑了的手提包，一沓没寄出去的信，还有半张合影。\n\n照片的另一半，随最后一位伤员送去了隔离室。','7 月 17 日　晨'],
  name:['照片背面　钢笔字','左起，顾小满，李素英，胡兰。\n\n穿白衣的那个叫沈棠。她总说这条裙子大了两号，站直了像一口钟。\n\n照片上有四个人。火灾公报上，只有一个名字。','槐安　1987 年春'],
  music:['活动室　台内留声','“顾小姐点的曲子今天就不播啦。你们再耐心等一会儿，等一会儿，等一会儿……”\n\n〔磁带卡住了。齿轮还在咔哒作响。〕','录制日期不明'],
  bed0:['201　顾小满','今欠沈护士火车票款一十六元整。\n\n车票在枕头底下，等明天开了门，我就回去。\n\n别忘了喊我。','小满'],
  bed1:['202　李素英','母病已愈　速来接站　勿告父\n\n沈护士说一个字七分钱。把“已”划掉吧，又省一个字。','未发出'],
  bed2:['203　胡兰','妈，\n她们说我昨晚就出院了。\n\n要是家里来人，说我已经走了，你别信。\n\n我还在这里。','兰'],
  film:['放射科　显影留底','铅字按部位记录。\n\n'+filmNames.map((n,i)=>n+'　　'+r.digits[i]).join('\n')+'\n\n柜门上的顺序也许不一样。','手抄']
 }
 const row=entries[id]||caseDocs(id,r)||['','','']
 return {id,title:titles[id],stamp:row[0],body:row[1],sign:row[2],proof:chapters.some(c=>c?.facts.includes(id))}
}
export const prologue=['十年前的今夜，槐安疗养院失火。','如今这栋楼只剩一部断线的电话。','凌晨两点零六分，它打到了你家。']
export function ending(complete,chapter=1){
 if(chapter>1)return chapters[chapter].end[+!!complete]
 return complete
  ? ['天亮时，铁闸外只剩雨声。','你把封门通知、照片和录音带交给了报社。','第二天，报上终于印出了四个名字。','沈棠再也没有值过夜班。']
  : ['雨停了。你走出铁闸，手腕上还留着红印。','身后，三张空床安静了下来。','回到家，电话里传来第四声铃。','“轮到我了。你怎么没回来？”']
}
