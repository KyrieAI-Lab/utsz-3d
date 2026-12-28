export function campusClock(){
 let first=true,d1=0,d2=0,d3=0,d4=0
 function seconds(elapsed){
   if(!Number.isFinite(elapsed)||elapsed<=0){
     first=true
     return .016
   }
   const dt=Math.min(85,elapsed)*.001
   if(first){
     d1=d2=d3=d4=1/30
     first=false
   }
   const out=(dt+4*d1+6*d2+4*d3+d4)*.0625
   d4=d3;d3=d2;d2=d1;d1=dt
   return out
 }
 seconds.preview=()=>first?1/30:(.0333333333333333+4*d1+6*d2+4*d3+d4)*.0625
 return seconds
}
