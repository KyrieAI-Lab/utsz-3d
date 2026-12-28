import {carMotion,trafficHistory,walkingTracks} from '../life/motion.js'
import * as T from 'three'
const vert=`
varying vec2 uv0;
void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
`
const resolve=`
varying vec2 uv0;
uniform sampler2D raster;
uniform sampler2D depth;
#ifdef SUBPIXEL
uniform sampler2D phaseRef,staticRef;
uniform vec3 k1,k2;
#endif
uniform sampler2D saved,carMotion;
uniform mat4 worldShift;
uniform vec2 px;
uniform float weight,travelPixels;
uniform vec2 planes;
uniform float hold;
uniform vec2 correction;
uniform vec4 mirrorPlane;
uniform float mirrorGain;
uniform float roomDepth;
float sampleDepth(vec2 at){
 float d=texture2D(depth,at).r;
 if(roomDepth>0.&&d<=1./65536.)d=min(roomDepth,d*65536.);
 return d;
}
float station(float z){
 #ifdef USE_REVERSEDEPTHBUF
  return planes.x*planes.y/(planes.x+z*(planes.y-planes.x));
 #else
  return planes.x*planes.y/(planes.x*z+(1.-z)*planes.y);
 #endif
}
float blocked(float z,float s,float thickness){
 float v=z-s;
 return smoothstep(.0012,thickness*.69,v)*(1.-smoothstep(thickness*2.,thickness*8.,v));
}
float nearby(vec2 offset,float z,float width){
 float a=station(sampleDepth(uv0+offset*px));
 float b=station(sampleDepth(uv0-offset*px));
 float mask=smoothstep(.043,.979,(2.*z-a-b)/width);
 return (blocked(z,a,width)+blocked(z,b,width))*mask;
}
float recess(float z){
 if(z>690.)return 1.;
 float r=clamp(21.16/(1.+z*.052),2.1,18.);
 float width=max(.041,1.24*z*r*px.y);
 float o=.328*nearby(vec2(.747,.283)*r,z,width*.822);
 o+=.472*nearby(vec2(-.226,.514)*r,z,width*.562);
 o+=.592*nearby(vec2(.302,-.116)*r,z,width*.356);
 o+=.856*nearby(vec2(.057,.159)*r,z,width*.193);
 o+=.672*nearby(vec2(.106,.037)*r,z,width*.146);
 return 1.-min(.26,o*.087)*(1.-smoothstep(296.,690.,z));
}
float luma(vec3 a){return dot(a,vec3(.221,.698,.081));}
vec4 filterHistory(vec2 p){
 vec2 k=p/px,cen=floor(k-.5)+.5;
 vec2 f=k-cen;
 float speed=length((p-uv0)/px);
 #ifdef SUBPIXEL
 float coeff=mix(.555,0.508000,smoothstep(.21,1.42,speed))+.019*smoothstep(4.,16.,speed);
 #else
 float coeff=mix(.596,.55,smoothstep(.21,1.42,speed))+.019*smoothstep(4.,16.,speed);
 #endif
 vec2 a=f*(-coeff+f*(2.*coeff-coeff*f));
 vec2 b=1.+f*f*(coeff-3.+(2.-coeff)*f);
 vec2 c=f*(coeff+f*(3.-2.*coeff-(2.-coeff)*f));
 vec2 d=f*f*(-coeff+f*coeff);
 vec2 m=b+c;
 vec2 center=(cen+c/m)*px;
 vec4 value=texture2D(saved,center)*m.x*m.y;
 value+=texture2D(saved,vec2((cen.x-1.)*px.x,center.y))*a.x*m.y;
 value+=texture2D(saved,vec2((cen.x+2.)*px.x,center.y))*d.x*m.y;
 value+=texture2D(saved,vec2(center.x,(cen.y-1.)*px.y))*a.y*m.x;
 value+=texture2D(saved,vec2(center.x,(cen.y+2.)*px.y))*d.y*m.x;
 return value/(m.x+m.y-m.x*m.y);
}
void main(){
 vec4 rawTexel=texelFetch(raster,ivec2(gl_FragCoord.xy),0);
 vec3 c=rawTexel.rgb;
 float z=sampleDepth(uv0);
 #ifdef SUBPIXEL
 if(roomDepth>0. && rawTexel.a<212.5/255.){
   float encoded=texelFetch(depth,ivec2(gl_FragCoord.xy),0).r;
   if(encoded<=1./65536.)z=encoded*65536.;
 }
 #endif
 float distance=station(z);
 #ifdef SUBPIXEL
 if(hold>.5&&rawTexel.a>.997){
    ivec2 pos=ivec2(gl_FragCoord.xy);
    vec4 base=texelFetch(staticRef,pos,0),singleRay=texelFetch(phaseRef,pos,0);
    float savedZ=clamp((log2(max(distance,.2))+3.)/22.,0.,1.);
    if(base.a>0.&&singleRay.a>.997&&all(lessThan(abs(rawTexel.rgb-singleRay.rgb),vec3(.0009)))&&abs(base.a-savedZ)<.038){
      gl_FragColor=vec4(base.rgb,savedZ);
      return;
    }
 }
 #endif
 float ao=1.;
 ao=recess(distance);
 bool traffic=rawTexel.a<.997;
 if(mirrorGain>0.&&rawTexel.a<.997&&rawTexel.a>=.886){
  #ifdef USE_REVERSEDEPTHBUF
  vec4 viewClip=vec4(uv0*2.-1.,z,1.);
  #else
  vec4 viewClip=vec4(uv0*2.-1.,2.*z-1.,1.);
  #endif
  float elevation=dot(mirrorPlane,viewClip)*distance;
  float correctionGain=mirrorGain*(1.-smoothstep(.028,.16,abs(elevation)));
  traffic=false;
  float reflectedRatio=exp2((rawTexel.a-1.)*48.);
  distance=min(planes.y,distance/max(.006,mix(1.,reflectedRatio,correctionGain)));
  float reversed=planes.x*(planes.y/distance-1.)/(planes.y-planes.x);
  #ifdef USE_REVERSEDEPTHBUF
  z=reversed;
  #else
  z=1.-reversed;
  #endif
 }
 float stored=clamp((log2(max(distance,.2))+3.)/22.,0.,1.);
 #ifdef USE_REVERSEDEPTHBUF
 vec4 prev=worldShift*vec4(uv0*2.-1.,z,1.);
 #else
 vec4 prev=worldShift*vec4(uv0*2.-1.,2.*z-1.,1.);
 #endif
 vec2 lookup=prev.xy/max(.001,prev.w)*.5+.5;
 vec2 offset=(uv0-lookup)/px;
 float delta=length(offset);
 if(weight<.001||prev.w<=0.||any(greaterThan(abs(lookup-.5),vec2(.5)))){
   gl_FragColor=vec4(c*ao,traffic?-stored:stored);
   return;
 }
 vec2 U=vec2(px.x,0.),V=vec2(0.,px.y);
 vec4 aa=texelFetch(raster,clamp(ivec2(gl_FragCoord.xy)+ivec2(-1,0),ivec2(0),textureSize(raster,0)-1),0),bb=texelFetch(raster,clamp(ivec2(gl_FragCoord.xy)+ivec2(1,0),ivec2(0),textureSize(raster,0)-1),0);
 vec4 dd=texelFetch(raster,clamp(ivec2(gl_FragCoord.xy)+ivec2(0,-1),ivec2(0),textureSize(raster,0)-1),0),ee=texelFetch(raster,clamp(ivec2(gl_FragCoord.xy)+ivec2(0,1),ivec2(0),textureSize(raster,0)-1),0);
 vec3 a=aa.rgb,b=bb.rgb,d=dd.rgb,e=ee.rgb;
 float borderKey=min(min(aa.a,bb.a),min(dd.a,ee.a));
 bool mobile=traffic||(mirrorGain<.001&&borderKey<.997);
 #ifdef SUBPIXEL
 mobile=mobile||borderKey<212.5/255.;
 #endif
 #ifdef SUBPIXEL
 if(traffic)stored=-stored;
 #else
 if(mobile)stored=-stored;
 #endif
 vec3 f=texelFetch(raster,clamp(ivec2(gl_FragCoord.xy)+ivec2(-1,-1),ivec2(0),textureSize(raster,0)-1),0).rgb;
 vec3 g=texelFetch(raster,clamp(ivec2(gl_FragCoord.xy)+ivec2(1,-1),ivec2(0),textureSize(raster,0)-1),0).rgb;
 vec3 h=texelFetch(raster,clamp(ivec2(gl_FragCoord.xy)+ivec2(-1,1),ivec2(0),textureSize(raster,0)-1),0).rgb;
 vec3 i=texelFetch(raster,clamp(ivec2(gl_FragCoord.xy)+ivec2(1,1),ivec2(0),textureSize(raster,0)-1),0).rgb;
 vec3 side=(a+b+d+e)*.25;
 vec3 corners=(f+g+h+i)*.25;
 vec3 mn=min(c,min(min(a,b),min(d,e))),mx=max(c,max(max(a,b),max(d,e)));
 vec3 lo=mix(mn,min(mn,min(min(f,g),min(h,i))),.689)*ao;
 vec3 hi=mix(mx,max(mx,max(max(f,g),max(h,i))),.689)*ao;
 vec3 average=.5*(lo+hi);
 float edge=luma(hi-lo);
 float busy=smoothstep(.03,.168,edge);
 float motion=smoothstep(.025,1.22,delta);
 float travel=smoothstep(1.,34.,delta);
 vec3 unshifted=c-((b-a)*correction.x+(e-d)*correction.y)*.337;
 float axisX=abs(luma(c-.5*(a+b))),axisY=abs(luma(c-.5*(d+e)));
 vec2 curvature=vec2(axisX,axisY);
 vec2 gradients=vec2(abs(luma(a-b)),abs(luma(d-e)));
 vec2 narrow=smoothstep(vec2(.017),vec2(.168),curvature-gradients*.39);
 float fineLine=max(narrow.x,narrow.y)*motion;
 vec3 current=mix(unshifted,.70*side+.30*corners,.033+.112*busy+.015*travel+.116*fineLine)*ao;
 #ifdef SUBPIXEL
 if(hold>=0.){
   vec2 wm=vec2(k1.x,k2.x),wmid=vec2(k1.y,k2.y),wp=vec2(k1.z,k2.z);
   vec3 row0=f*wm.x+d*wmid.x+g*wp.x;
   vec3 row1=a*wm.x+c*wmid.x+b*wp.x;
   vec3 row2=h*wm.x+e*wmid.x+i*wp.x;
   vec3 gather=(row0*wm.y+row1*wmid.y+row2*wp.y);
   current=mix(current,gather*ao,.788+.15*motion);
 }
 #endif
 current=clamp(current,lo,hi);
 if(mobile){
   vec2 coverage=smoothstep(vec2(.021),vec2(.147),curvature+gradients*.166);
   float adaptAA=busy*mix(.108,.294,motion);
   vec3 resolve=.5*((2.*c-a-b)*coverage.x+(2.*c-d-e)*coverage.y);
   vec3 filtered=unshifted-adaptAA*resolve+.56*adaptAA*(c-side*2.+corners)*coverage.x*coverage.y;
   #ifdef SUBPIXEL
   vec3 integrate=(.37*c+.46*side+.17*corners);
   current=clamp(mix(current,integrate*ao,.53),lo,hi);
   #else
   current=clamp(filtered*ao,lo,hi);
   #endif
 }
 if(mobile&&rawTexel.a<.91
   #ifdef SUBPIXEL
     ||mobile&&(mirrorGain<.001||borderKey<212.5/255.)
   #endif
   ){
   #ifdef SUBPIXEL
   const float maxRow=212.5;
   #else
   const float maxRow=56.5;
   #endif
   float id=rawTexel.a;
   bool edgeCar=id>(maxRow/255.);
   if(edgeCar)id=borderKey;
   if(id>.001&&id<(maxRow/255.)){
    int row=int(floor(id*255.+.5));
    mat4 drive=mat4(texelFetch(carMotion,ivec2(0,row),0),texelFetch(carMotion,ivec2(1,row),0),
                    texelFetch(carMotion,ivec2(2,row),0),texelFetch(carMotion,ivec2(3,row),0));
    #ifdef USE_REVERSEDEPTHBUF
    vec4 stepBack=drive*vec4(uv0*2.-1.,z,1.);
    #else
    vec4 stepBack=drive*vec4(uv0*2.-1.,2.*z-1.,1.);
    #endif
    vec3 ndc=stepBack.xyz/max(stepBack.w,.0001);
    vec2 where=ndc.xy*.5+.5;
    if(stepBack.w>.1&&all(lessThan(abs(ndc.xy),vec2(.9999)))){
      float oldZ=ndc.z;
      #ifndef USE_REVERSEDEPTHBUF
      oldZ=(oldZ+1.)*.5;
      #endif
      float expected=station(oldZ);
      vec4 prior=filterHistory(where);
      float src=texelFetch(saved,min(ivec2(where/px),textureSize(saved,0)-1),0).a;
      float error=abs(exp2(22.*abs(src)-3.)-expected);
       #ifdef SUBPIXEL
        float motionSlip=length((where-lookup)/px);
        float exactFlow=1.-smoothstep(.125,1.25,motionSlip+.093*travelPixels/expected);
        float matching=1.-smoothstep(.023,.134,error/expected);
        float type=(src<0.&&prior.a<0.)?1.:0.;
        float permit=max(exactFlow,type*matching);
        float outside=length(prior.rgb-clamp(prior.rgb,lo,hi));
        float room=mix(.049,.134,permit);
        float rejection=1.-smoothstep(.074,.309,outside);
        vec3 restore=clamp(prior.rgb,lo-room,hi+room);
        float flow=1.-smoothstep(.15,2.5,error);
        float blend=mix(.49,.861,flow)*type*mix(.1,1.,matching);
        blend*=mix(.90,1.,smoothstep(.1,.42,length(current-prior.rgb)));
        blend=mix(blend,.956,exactFlow);
        current=mix(current,restore,min(weight,blend*mix(rejection,1.,exactFlow*.83)));
       #else
      float limit=.054+.014*expected;
      if(src<0.&&prior.a<0.&&error<limit){
        float precision1=1.-smoothstep(.31,1.,error/limit);
        float outside=length(prior.rgb-clamp(prior.rgb,lo,hi));
        float match=1.-smoothstep(.056,.31,outside);
        vec3 sampleBefore=clamp(prior.rgb,lo-.011,hi+.011);
        float guard=1.-smoothstep(.22,.74,length(prior.rgb-current));
        float keep=min(weight,edgeCar?.59:.80)*match*precision1*guard;
        current=mix(current,sampleBefore,keep);
      }
      #endif
    }
   }
 }

 #ifdef SUBPIXEL
 if(hold<0. && !mobile){
   vec4 old=texelFetch(saved,ivec2(gl_FragCoord.xy),0);
   float take=clamp((-hold+.42)/(-hold+1.42),.0,.944);
   vec3 aac=mix(c,side,.029+.028*busy)*ao;
   gl_FragColor=vec4(old.a>0.?mix(aac,old.rgb,take):aac,stored);
   return;
 }
 if(hold>.5 && !mobile){
   ivec2 t=ivec2(gl_FragCoord.xy);
   vec4 old=texelFetch(staticRef,t,0);
   vec4 test=texelFetch(phaseRef,t,0);
   vec3 delta=rawTexel.rgb-test.rgb;
   float span=max(abs(delta.x),max(abs(delta.y),abs(delta.z)));
   float force=smoothstep(.002,.045,span);
   float keep=old.a>0.&&test.a>.997&&abs(stored-old.a)<.038?1.-force:0.;
   vec3 base=clamp(old.rgb,lo-.118,hi+.118);
   gl_FragColor=vec4(mix(current,base,keep),stored);
   return;
 }
 #else
 if(hold>.5){
    vec4 last=texture2D(saved,uv0);
    float change=smoothstep(.009,.056,length(current-last.rgb));
    float takeLast=(mobile||last.a<=0.)?0.:mix(.752,.049,change);
    gl_FragColor=vec4(mix(current,clamp(last.rgb,lo-.005,hi+.005),takeLast),stored);
    return;
 }
 #endif
 if(mobile){gl_FragColor=vec4(current,stored);return;}
 float centre=texelFetch(saved,min(ivec2(lookup/px),textureSize(saved,0)-1),0).a;
 if(centre<=0.){gl_FragColor=vec4(current,stored);return;}
 vec4 history=filterHistory(lookup);
 #ifdef SUBPIXEL
 float projected=clamp((log2(max(distance*max(prev.w,.001),.2))+3.)/22.,0.,1.);
 float parallax=travelPixels/max(.25,distance*max(.003,prev.w));
 float diffZ=22.*(centre-projected);
 float errorPx=parallax*abs(1.-exp2(-diffZ));
 float supported=1.-smoothstep(.097,.833,errorPx);
 float matchZ=min(abs(centre-projected),abs(history.a-projected));
 float same=1.-smoothstep(.00067,.0062,matchZ);
 float lock=max(supported,same*.86);
 vec3 colour=history.rgb;
 float outlier=abs(luma(colour-clamp(colour,lo,hi)));
 float contrast=abs(luma(current-colour));
 float err=max(0.,contrast-.72*edge);
 float crossing=smoothstep(.041,.211,err);
 float spin=1.-smoothstep(.002,.31,parallax);
 float steady=mix(.952,.965,spin);
 float surface=mix(.54,.92,1.-smoothstep(.013,.123,outlier));
 float reject=max(smoothstep(.011,.174,outlier),crossing);
 float speed=smoothstep(4.,35.,parallax);
 float cushion=max(spin,lock*(1.-.835*smoothstep(.078,.317,outlier)));
 cushion*=1.-.32*speed*(1.-same);

 float closeMotion=1.-smoothstep(.029,0.2280,errorPx);
 float ribbon=closeMotion*(1.-spin)*(1.-smoothstep(7.,23.,parallax));
 cushion=max(cushion,ribbon*0.94400);
 float support=mix(surface*(1.-.937*reject),steady,cushion);
 float margin=mix(.009,.146,cushion)+ribbon*0.14300;
 vec3 safe=clamp(colour,lo-margin,hi+margin);
 vec3 result=mix(current,safe,min(weight,support));
 #else
 vec3 guard=vec3(.014+.008*busy)+(hi-lo)*(.56+.046*busy);
 vec3 old=clamp(history.rgb,average-guard,average+guard);
 float outlier=abs(luma(history.rgb-old));
 float projected=clamp((log2(max(distance*max(prev.w,.001),.2))+3.)/22.,0.,1.);
 float dz=abs(history.a-projected);
 float diff=abs(luma(current-old));
 float miss=smoothstep(.006,.064,dz);
 float reject=smoothstep(.022,.177,outlier)+smoothstep(.077,.24,diff-edge*.49)*.64;
 float adapt=(1.-clamp(reject,0.,.931))*(1.-miss*(.117+.366*motion)*(1.-.45*busy));
 float translating=smoothstep(.32,2.1,travelPixels/distance);
 float limit=weight-mix(.015*travel+.009*motion+.008,.007*travel+.004*motion,translating);
 float w=limit*mix(adapt,1.,(1.-motion)*(.786-.78*smoothstep(.019,.172,outlier)));
 vec3 result=mix(current,old,w);
 float matchZ=min(abs(centre-projected),dz);
 float same=1.-smoothstep(.00052,.0043,matchZ);
 float mismatch=abs(luma(history.rgb-current));
 float moving=max(smoothstep(.3,2.5,travelPixels/distance),.76*motion);
 float continuity=same*moving*(1.-smoothstep(.144,.313,mismatch));
 float turning=smoothstep(4.,16.,delta)*(1.-smoothstep(.06,1.5,travelPixels/distance));
 float response=max(smoothstep(.0,.019,outlier),1.-adapt);
 response=max(response,turning*busy*.34);
 vec3 candidate=mix(current,clamp(history.rgb,lo-.112,hi+.112),min(.924+.014*turning,weight));
 result=mix(result,candidate,continuity*response);
 float axisLock=smoothstep(1.,7.,delta)*(1.-smoothstep(.012,.41,travelPixels/distance));
 float trust=max(axisLock,smoothstep(.025,.34,delta)*(1.-smoothstep(.011,.174,travelPixels/distance)))*busy*(1.-smoothstep(.123,.267,outlier))*(1.-smoothstep(.192,.43,diff));
 vec3 settled=mix(current,clamp(history.rgb,lo-.08,hi+.08),min(.944,weight));
 result=mix(result,settled,trust*.964);
 float plane=same*(1.-smoothstep(.052,.176,outlier))*(1.-smoothstep(.08,.241,diff));
 result=mix(result,candidate,.404*plane*fineLine);
 #endif
 gl_FragColor=vec4(result,stored);
}
`
const screen=`
varying vec2 uv0;
uniform float duskMix;
uniform float translated;
uniform sampler2D inputImage;
uniform vec2 px,planes;
uniform float travelPixels;
uniform mat4 worldShift;

void main(){
 vec4 pixel=texelFetch(inputImage,ivec2(gl_FragCoord.xy),0);
 vec3 c=pixel.rgb;
 vec2 u=vec2(px.x,0.),v=vec2(0.,px.y);
 vec3 a=texelFetch(inputImage,clamp(ivec2(gl_FragCoord.xy)+ivec2(1,0),ivec2(0),textureSize(inputImage,0)-1),0).rgb;
 vec3 b=texelFetch(inputImage,clamp(ivec2(gl_FragCoord.xy)+ivec2(-1,0),ivec2(0),textureSize(inputImage,0)-1),0).rgb;
 vec3 d=texelFetch(inputImage,clamp(ivec2(gl_FragCoord.xy)+ivec2(0,1),ivec2(0),textureSize(inputImage,0)-1),0).rgb;
 vec3 e=texelFetch(inputImage,clamp(ivec2(gl_FragCoord.xy)+ivec2(0,-1),ivec2(0),textureSize(inputImage,0)-1),0).rgb;
 vec3 x=c-.5*(a+b),y1=c-.5*(d+e);

 vec3 diagonal=(texelFetch(inputImage,clamp(ivec2(gl_FragCoord.xy)+ivec2(1,1),ivec2(0),textureSize(inputImage,0)-1),0).rgb+texelFetch(inputImage,clamp(ivec2(gl_FragCoord.xy)+ivec2(-1,1),ivec2(0),textureSize(inputImage,0)-1),0).rgb
              +texelFetch(inputImage,clamp(ivec2(gl_FragCoord.xy)+ivec2(1,-1),ivec2(0),textureSize(inputImage,0)-1),0).rgb+texelFetch(inputImage,clamp(ivec2(gl_FragCoord.xy)+ivec2(-1,-1),ivec2(0),textureSize(inputImage,0)-1),0).rgb)*.25;
 vec3 crossTerm=x+y1+diagonal-c;


 float depth=exp2(abs(pixel.a)*22.-3.);
 float z=planes.x*(planes.y/depth-1.)/(planes.y-planes.x);
 #ifndef USE_REVERSEDEPTHBUF
 z=1.-2.*z;
 #endif
 vec4 phase=worldShift*vec4(uv0*2.-1.,z,1.);
 vec2 velocity=abs((uv0-.5-.5*phase.xy/max(.00001,phase.w))/px);
 vec2 gate=smoothstep(vec2(.12),vec2(1.45),velocity);
 float sweep=smoothstep(.24,1.4,length(velocity));
 gate=mix(gate,vec2(sweep),.72);
 float spin=smoothstep(2.1,12.,length(velocity))*(1.-smoothstep(.12,1.9,travelPixels/depth));
 float energy=dot(max(max(a,b),max(d,e))-min(min(a,b),min(d,e)),vec3(.216,.712,.072));
 spin*=smoothstep(0.035,0.265,energy);
 float outerWeight=spin*0.2200;
 float reach=2.+outerWeight;
 vec3 X=c-.5*(texture2D(inputImage,uv0+reach*u).rgb+texture2D(inputImage,uv0-reach*u).rgb);
 vec3 Y=c-.5*(texture2D(inputImage,uv0+reach*v).rgb+texture2D(inputImage,uv0-reach*v).rgb);
 float edge=dot(max(max(a,b),max(d,e))-min(min(a,b),min(d,e)),vec3(.23,.64,.13));
 float recovery=mix(.258,.083,smoothstep(.11,.336,edge));
 float contrast=dot(abs(x)+abs(y1)+.25*(abs(X)+abs(Y)),vec3(.216,.712,.072));
 float fine=smoothstep(.018,.117,contrast);
 float mid=mix(.233,.153,fine)+sweep*(.003+.023*smoothstep(.35,2.6,travelPixels/depth)),cut=mix(.388,.496,fine);
 vec3 sharp=clamp(((1.-gate.x)*x+(1.-gate.y)*y1)*recovery,-.057,.057);
 vec2 rate=smoothstep(vec2(3.),vec2(14.),velocity)*smoothstep(3.,14.,travelPixels/depth);

 float lateral=smoothstep(.55,3.6,travelPixels/depth);
 float spanPx=travelPixels/depth;
 float local=translated*smoothstep(0.190000,0.820000,spanPx)*(1.-smoothstep(3.9,16.,spanPx));
 float intense=smoothstep(0.145000,0.340000,energy);
 float lowBand=mix(1.640000,1.520000,intense);
 float highCut=mix(1.260000,1.510000,intense);
 cut*=mix(1.,highCut,local);
 lateral*=mix(1.,0.400000,local);

 vec2 band=vec2(mid)-max(rate*vec2(.146),vec2(lateral*(.022+.053*fine)));
 sharp*=1.-.52*lateral;
 vec2 raised=(band*mix(1.,lowBand,local)+.018+spin*(0.0250+0.0420*fine))/(1.+outerWeight);
 vec2 rolloff=raised*outerWeight;
 band=raised-.018;
 vec3 diff=gate.x*(X*band.x-x*(cut+rolloff.x))+gate.y*(Y*band.y-y1*(cut+rolloff.y))+crossTerm*gate.x*gate.y*(mix(.154,.237,fine)-0.0360*spin);
 float turn=smoothstep(.94,8.,length(velocity));
 vec3 rate2=x+y1;
 vec3 axis=X+Y;
 diff+=turn*(.018*axis-.064*rate2+crossTerm*.052);
 c+=sharp+clamp(diff,-.217,.217);
 float y=dot(c,vec3(.216,.712,.072));
 vec3 tone=c+(vec3(1.)-c)*c*.133+vec3(.007,.011,.018)*(1.-smoothstep(.08,.47,y));
 float daylight=1.-.57*duskMix;
 float kY=dot(tone,vec3(.221,.707,.072));
 tone+=daylight*(kY-.47)*(.092-.047*smoothstep(.5,.86,kY));
 tone=mix(vec3(dot(tone,vec3(.221,.707,.072))),tone,1.062);
 tone+=daylight*vec3(-.019,.005,.014)*(1.-smoothstep(.087,.48,kY));
 tone+=daylight*vec3(.025,.014,-.011)*smoothstep(.43,.87,kY);
 tone+=vec3(.016,.008,-.002)*smoothstep(.294,.8,y);
 tone*=1.-clamp(dot(uv0-.5,uv0-.5)*.127,0.,.10);
 gl_FragColor=vec4(tone,1.);
}
`
const val=value=>({value})
function filterAxis(u,out){
 const a=Math.exp(-2.43*(1-u)**2),b=Math.exp(-2.43*u*u),c=Math.exp(-2.43*(1+u)**2)
 const d=1/(a+b+c)
 out.set(a*d,b*d,c*d)
}
function half(g,fragmentShader,uniforms){
 const mesh=new T.Mesh(g,new T.ShaderMaterial({vertexShader:vert,fragmentShader,uniforms,depthTest:false,depthWrite:false,transparent:false,blending:T.NoBlending}))
 mesh.frustumCulled=false
 return mesh
}
export class Steady{
 constructor(renderer,scene,cam,mode=1,uhd=false){
  this.uhd=uhd
  const flags=new URLSearchParams(location.search)
  this.phase=false
  this.primeDepth=!(flags.has('check')&&flags.has('singlePass'))
  this.primeRoot=new T.Group()
  this.primeRoot.renderOrder=-1000
  this.primeRoot.matrixAutoUpdate=false
  this.primeRoot.visible=false
  scene.add(this.primeRoot)
  this.proxies=new WeakMap()
  this.active=mode
  this.camera=cam;this.r=renderer;this.scene=scene
  this.framing=new T.OrthographicCamera(-1,1,1,-1,0,1)
  this.now=new T.Matrix4();this.old=new T.Matrix4();this.scratch=new T.Matrix4()
  this.size=new T.Vector2()
  this.reverse=renderer.capabilities.reverseDepthBuffer
  const gl=renderer.getContext()
  const depths=gl.getInternalformatParameter(gl.RENDERBUFFER,this.reverse?gl.DEPTH_COMPONENT32F:gl.DEPTH_COMPONENT24,gl.SAMPLES)
  this.maxSamples=[...depths].filter(n=>n<=4).sort((a,b)=>b-a)[0]||0
  const samples=uhd?0:this.maxSamples
  this.color=new T.WebGLRenderTarget(1,1,{samples,depthTexture:new T.DepthTexture(1,1,this.reverse?T.FloatType:T.UnsignedIntType),generateMipmaps:false})
  this.color.depthTexture.magFilter=this.color.depthTexture.minFilter=T.NearestFilter
  const hdr=renderer.extensions.has('EXT_color_buffer_float')&&!(flags.has('check')&&flags.has('byte'))
  const create=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,generateMipmaps:false,type:hdr?T.HalfFloatType:T.UnsignedByteType})
  this.input=create();this.output=create()
  const p=new T.BufferGeometry()
  p.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  this.u={k1:val(new T.Vector3()),k2:val(new T.Vector3()),carMotion,roomDepth:val(0),travelPixels:val(0),mirrorPlane:val(new T.Vector4()),mirrorGain:val(0),raster:val(this.color.texture),depth:val(this.color.depthTexture),saved:val(this.input.texture),px:val(new T.Vector2(1,1)),worldShift:val(new T.Matrix4()),planes:val(new T.Vector2()),weight:val(0),hold:val(0),correction:val(new T.Vector2())}
  this.copy=half(p,'varying vec2 uv0;uniform sampler2D raster;void main(){gl_FragColor=texture2D(raster,uv0);} ',{raster:this.u.raster})
  this.filter=half(p,resolve,this.u)
  this.lastEye=new T.Vector3()
  this.display=half(p,screen,{duskMix:val(0),translated:val(0),travelPixels:this.u.travelPixels,px:this.u.px,inputImage:val(this.output.texture),planes:this.u.planes,worldShift:this.u.worldShift})
  this.touch=new T.WebGLRenderTarget(3,3,{depthBuffer:false,generateMipmaps:false})
  this.cursor=val(new T.Vector2());this.touchBytes=new Uint8Array(36)
  this.range=half(p,`
    uniform sampler2D depth;uniform vec2 planes,px,cursor;uniform float reverseZ;
    void main(){
      float t=texture2D(depth,cursor+(gl_FragCoord.xy-1.5)*px).r;
      float far=planes.y, near=planes.x;
      float d=near*far/(near+mix(1.-t,t,reverseZ)*(far-near));
      float q=floor(log2(d+1.)*4096.+.5);
      gl_FragColor=vec4(mod(q,256.),mod(floor(q/256.),256.),floor(q/65536.),255.)/255.;
    }`,{depth:this.u.depth,planes:this.u.planes,px:this.u.px,cursor:this.cursor,reverseZ:val(+this.reverse)})
  this.valid=false;this.frames=0;this.stats={};this.index=0;this.still=0
  this.lastHeading=new T.Quaternion()
  this.pattern=[[ .0625,-.17],[-.19,.18],[.31,-.381],[-.314,-.048],[.191,.284],[-.066,-.272],[.445,.073],[-.418,.409]]
  this.createHistory=create
 }
 setQuality(mode){
  const high=mode==='high'
  if(this.uhd===high&&this.phase===high)return
  this.phase=high
  walkingTracks(high)
  if(high){
    this.pattern=[[.0625,-.1875],[-.0625,.1875],[.4375,.0625],[-.4375,-.0625],[-.1875,-.4375],[.1875,.4375],[.3125,-.3125],[-.3125,.3125]]
    this.anchor=new T.WebGLRenderTarget(1,1,{depthBuffer:false,generateMipmaps:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
    this.plate=this.createHistory()
    this.u.phaseRef=val(this.anchor.texture)
    this.u.staticRef=val(this.plate.texture)
  }else{
    this.pattern=[[ .0625,-.17],[-.19,.18],[.31,-.381],[-.314,-.048],[.191,.284],[-.066,-.272],[.445,.073],[-.418,.409]]
    this.anchor?.dispose();this.plate?.dispose()
    this.anchor=this.plate=null
    delete this.u.phaseRef;delete this.u.staticRef
  }
  this.filter.material.fragmentShader=(high?'#define SUBPIXEL\n':'')+resolve
  this.filter.material.needsUpdate=true
  this.color.dispose()
  this.color.samples=high?0:this.maxSamples
  this.uhd=high
  this.index=0;this.fixed=false;this.reset()
 }
 reset(){this.valid=false;this.frames=0;this.still=0;this.index=0}
 drawPick(ndc,read){
  const r=this.r,prev=r.getRenderTarget()
  this.cursor.value.copy(ndc).multiplyScalar(.5).addScalar(.5)
  try{
   r.setRenderTarget(this.touch)
   r.render(this.range,this.framing)
   if(read)return read(r,this.touch)
  }finally{r.setRenderTarget(prev)}
 }
 distanceFromBytes(b,near,far){
  const samples=[]
  for(let i=0;i<36;i+=4)samples.push(b[i]+256*b[i+1]+65536*b[i+2])
  const mid=samples.sort((a,b)=>a-b)[4]
  const d=2**(mid/4096)-1
  return d>near&&d<far*.98?d:0
 }
 pickDepth(ndc){
  if(!this.active||!this.valid)return 0
  const {touchBytes:b,u}=this
  this.drawPick(ndc,(r,t)=>r.readRenderTargetPixels(t,0,0,3,3,b))
  return this.distanceFromBytes(b,u.planes.value.x,u.planes.value.y)
 }
 async pickLater(ndc){
  if(!this.active||!this.valid)return 0
  const r=this.r,gl=r.getContext(),{x:near,y:far}=this.u.planes.value
  if(!r.readRenderTargetPixelsAsync||!gl.fenceSync)return this.pickDepth(ndc)
  const b=new Uint8Array(36)
  const answer=this.drawPick(ndc,(r,t)=>r.readRenderTargetPixelsAsync(t,0,0,3,3,b))
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
  await answer
  return this.distanceFromBytes(b,near,far)
 }
 prime(){
  const {primeRoot:group}=this
  let root
  const select=obj=>{
    if(!obj?.visible||obj.layers.mask!==1||!obj.geometry.drawRange.count)return
    if(!this.preDepth)this.preDepth=new T.ShaderMaterial({
      vertexShader:obj.material.vertexShader,
      fragmentShader:'void main(){gl_FragColor=vec4(1.);}',
      side:T.DoubleSide,colorWrite:false,depthWrite:true,blending:T.NoBlending
    })
    let proxy=this.proxies.get(obj)
    if(!proxy){
      const geometry=obj.geometry.userData.preDepth||obj.geometry
      if(!geometry.drawRange.count)return
      proxy=new T.Mesh(geometry,this.preDepth)
      proxy.matrixAutoUpdate=false
      this.proxies.set(obj,proxy)
    }
    proxy.matrix.copy(root.matrix)
    group.add(proxy)
  }
  for(const q of this.heroes.active){
    if(!q.shown||q.viewDistance>Math.min(235,Math.max(86,q.scale*1.4)))continue
    root=q.mesh
    for(const band of q.layers)if(band?.o.visible){
      select(band.o)
      if(band.slices)for(const slice of band.slices)select(slice)
    }
  }
  return group.visible=group.children.length>0
 }
 finishPrime(){
  this.primeRoot.visible=false
  this.primeRoot.clear()
 }
 draw(){
  const {camera:cam,r,scene,u}=this
  if(!this.active){r.render(scene,cam);this.stats={...r.info.render};this.reset();return}
  r.getDrawingBufferSize(this.size)
  const {x:w,y:h}=this.size
  if(this.color.width!==w||this.color.height!==h){
   for(let t of [this.color,this.input,this.output])t.setSize(w,h)
   u.px.value.set(1/w,1/h)
   this.reset()
  }
  cam.updateMatrixWorld()
  this.now.copy(cam.projectionMatrix)
  if(this.reverse){
   const q=this.now.elements
   q[10]=cam.near/(cam.far-cam.near);q[14]=q[10]*cam.far
  }
  this.now.multiply(cam.matrixWorldInverse)
  const steady=this.valid&&this.old.elements.every((a,i)=>Math.abs(a-this.now.elements[i])<1.e-8)
  this.still=steady?this.still+1:0
  const m=cam.projectionMatrix.elements
  const x=m[8],y=m[9]
  const fix=this.active!==3&&this.still>=9
  const jitter=this.active!==3&&!fix
  u.correction.value.set(0,0)
  if(jitter){
   const p=this.pattern[this.phase&&this.still>0?(this.still-1)%this.pattern.length:this.index++%this.pattern.length]
   const step=this.valid?this.lastEye.distanceTo(cam.position)*h*cam.projectionMatrix.elements[5]*.5:0
   const turn=this.valid ? h*cam.projectionMatrix.elements[5]*Math.sqrt(Math.max(0,1-cam.quaternion.dot(this.lastHeading)**2)) : 0
   const ratio=this.phase?(this.still?(this.uhd?1.:.51):(this.valid?(this.uhd?.877:.31)/(1.+step*.00039+turn*.199):0.)):this.uhd?(this.still?.98:.44/(1.+step*.008)):(this.still?.738:.257/(1.+step*.024+turn*.37))
   u.correction.value.set(p[0]*ratio,p[1]*ratio)
   m[8]+=u.correction.value.x*2/w;m[9]+=u.correction.value.y*2/h
  }
  if(this.phase){filterAxis(u.correction.value.x,u.k1.value);filterAxis(u.correction.value.y,u.k2.value)}
  u.roomDepth.value=0
  r.setRenderTarget(this.color)
  try{
    this.grove?.prepare(cam)
    if(this.primeDepth)this.prime()
    if(this.portal)this.portal(cam);else r.render(scene,cam)
  }finally{this.finishPrime();this.grove?.finish();m[8]=x;m[9]=y}
  this.stats={...r.info.render}
  this.scratch.copy(this.now).invert()
  const reflection=this.pool
  u.mirrorGain.value=0
  if(reflection?.env.u.poolWeight.value>0.){
    const q=this.scratch.elements,h=reflection.sphere.center.y
    u.mirrorPlane.value.set(q[1]-q[3]*h,q[5]-q[7]*h,q[9]-q[11]*h,q[13]-q[15]*h)
    if(this.useMirror!==false)u.mirrorGain.value=1
  }else u.mirrorPlane.value.set(0,0,0,1e7)
  trafficHistory(this.old,this.scratch,this.valid)
  u.worldShift.value.multiplyMatrices(this.valid?this.old:this.now,this.scratch)
  u.planes.value.set(cam.near,cam.far)
  u.hold.value=this.phase&&!fix?-this.still:+fix
  if(this.phase&&this.anchor.width!==w||this.phase&&this.anchor.height!==h){
   this.anchor.setSize(w,h);r.initRenderTarget(this.anchor)
   this.plate.setSize(w,h);r.initRenderTarget(this.plate)
  }
  if(this.phase&&this.still===9){
   r.copyTextureToTexture(this.color.texture,this.anchor.texture)
   const parked=this.input;this.input=this.plate;this.plate=parked
   this.u.staticRef.value=parked.texture
  }
  u.weight.value=this.valid?Math.min(this.frames/(this.frames+1),this.still>1?.905:.957):0
  this.frames++
  u.saved.value=this.phase&&this.still===9?this.plate.texture:this.input.texture
  u.travelPixels.value=this.valid?this.lastEye.distanceTo(cam.position)*h*cam.projectionMatrix.elements[5]*.5:0
  const clear=r.autoClear
  try{
    r.autoClear=false
    r.setRenderTarget(this.output)
    r.render(this.filter,this.framing)
    this.lastEye.copy(cam.position)
    this.lastHeading.copy(cam.quaternion)
    const display=this.display.material.uniforms
    display.translated.value=+this.phase
    display.inputImage.value=this.output.texture
    r.setRenderTarget(null)
    r.render(this.display,this.framing)
  }finally{r.autoClear=clear}
  this.old.copy(this.now);this.valid=true
  const a=this.input;this.input=this.output;this.output=a
 }
}
