import {itinerary} from './itinerary.js'
export const schools=[
 ['哈尔滨工业大学（深圳）','哈工大 HIT',26],['北京大学深圳研究生院','北大 PKU',70],['清华大学深圳国际研究生院','清华 SIGS',236],
 ['深圳大学丽湖校区','深大 SZU',211],['南方科技大学','南科大 SUSTech',156],['大学城体育中心','体育中心',74]]
export const translations={
 65:'Yanyuan · Building 5',194:'Qiming Building',249:'Tsinghua SIGS · Block B',58:'Jinghu · Teaching Building',632:'University Town Library',26:'HIT · Main Building',236:'Ocean Building',70:'Peking University · PHBS',74:'University Town Stadium',
 14:'Liyuan Dining Hall',19:'Liyuan Residence',156:'Yidan Library',211:'Medical Library',42:'School of Design',247:'Tsinghua SIGS · Phase I',
 226:'Information Building',112:'Hanyong Library',182:'SUSTech Auditorium',200:'Wenhui Hall',60:'School of Transnational Law',
 71:'Badminton Hall',243:'Energy and Environment',17:'Student Activity Centre',197:'Zhikuai Gymnasium',175:'Lynn Library','-5':'Rainbow Bridge'
}
export const bends=[['全景',10],['俯瞰',23],['临水',22],['近观',24]]
export function framed(src,index=0){
 const [label,p]=itinerary[src.id].frames[index]
 const {id,name,sub,kind}=src
 return {id,name,sub,kind,eye:p.slice(0,3),aim:p.slice(3,6),fov:p[6],framing:index,detail:label}
}
export function extendScenes(s){
 Object.assign(s[10],{name:'深圳大学城',sub:'深圳 · 南山',fov:42,path:[
   [[-83,114,130],[-351,39,433]],[[-139,105,175],[-370,37,445]],[[-210,89,205],[-386,34,459]]
 ]})
 s[5].id=s[11].id=-5
 for(let j=1;j<=9;j++)s[j]=framed(s[j])
 s.push({id:632,name:'跨河书廊',sub:'大沙河',eye:[-551,24,449],aim:[-363,26,393],fov:40},
  {id:632,name:'大学城图书馆',sub:'大沙河',eye:[-108,164,141],aim:[-377,26,470],fov:41},
  {id:632,name:'银色桁架',sub:'大学城图书馆',eye:[-333,34,294],aim:[-427,31,418],fov:37})
 const names={175:'琳恩图书馆',182:'南科大会堂',200:'文汇礼堂',42:'国际设计学院',71:'羽毛球馆',60:'国际法学院',243:'能源环境大楼',226:'清华信息大楼',247:'清华国际一期',197:'至快体育馆',17:'学生活动中心',112:'涵泳图书馆',65:'燕园5号楼',194:'启明楼',249:'清华国际一期 B 座',58:'镜湖畔教学楼'}
 const campuses={175:4,182:4,200:3,42:0,71:5,60:1,243:2,226:2,247:2,197:3,17:0,112:4,65:1,194:3,249:2,58:1}
 for(const id of [175,182,200,42,71,60,243,226,247,197,17,112,65,194,249,58])s.push(framed({id,name:names[id],sub:schools[campuses[id]][0]}))
 s.push({name:'汇丰商学院',id:70,sub:'北大深圳 · 凤凰木前庭',eye:[-479.924,48.19,440.273],aim:[-426.029,42.19,503.711],fov:42,path:[
   [[-479.924,48.19,440.273],[-426.029,42.19,503.711]],
   [[-463.76,42.55,432.35],[-421.98,40.05,503.4]],
   [[-445.73,36.8,433.2],[-417.71,38.62,504.54]],
   [[-428.8,32.59,438.32],[-415.92,37.05,507.43]]
 ]})
 s.push({name:'彩虹桥',id:-5,sub:'大沙河 · 双拱映水',eye:[23,29,318],aim:[102,21,344],fov:45,path:[
   [[23,29,318],[102,21,344]],[[36,27.25,318],[100,24,343]],[[50,24,323],[96,24,341]]
 ]})
 s[22].path=[[s[22].eye,s[22].aim],[[-520,21,442],[-356,26,400]],[[-472,20,424],[-336,24,405]]]
 s[24].path=[[s[24].eye,s[24].aim],[[-360,32,300],[-423,33,423]],[[-395,31,317],[-416,33,436]]]
}
