import {lightRead} from './sunlight.js'
import * as T from 'three'
import {u} from './view/lighting.js'
function aggregate(){
 const w=512,a=new Uint8Array(w*w*4)
 let seed=934526
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 for(let i=0;i<a.length;i+=4){a[i]=rnd()*256;a[i+1]=rnd()*256;a[i+2]=rnd()*256;a[i+3]=rnd()*256}
 let t=new T.DataTexture(a,w,w);t.generateMipmaps=true;t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipMapLinearFilter;t.needsUpdate=true;return t
}
const util=`
#define ANALYTIC_WAVE
 float band(float x,float width){
 float dx=max(.018,fwidth(x));
 float span=min(1.,dx),l=x+width-.5*span,r=l+span;
 float duty=2.*width;
 float k=floor(r)-floor(l)+min(fract(r)/duty,1.)-min(fract(l)/duty,1.);
 return mix(clamp(k*duty/span,0.,1.),duty,smoothstep(.36,.96,dx));
}


 uniform sampler2D field,horizon,dsm,stone;
 uniform float gold; uniform vec4 campusLight;
 float boxnoise(vec2 v){vec3 p=fract(vec3(v.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 vec3 mineral(vec2 p){
   vec3 a=texture2D(stone,p*.00097).rgb;
   vec3 b=texture2D(stone,p*.0051).rgb;
   vec3 c=texture2D(stone,p*.0256).rgb;
   vec3 d=texture2D(stone,p*.15625).rgb;
   return .38*a+.245*b+.185*c+.19*d;
 }
 float joint(vec2 p,vec2 w){
   vec2 fw=max(vec2(.0002),fwidth(p)),q=abs(fract(p+.5)-.5);
   vec2 edge=(1.-smoothstep(w-fw*.52,w+fw*.52,q))*(1.-smoothstep(.022,.34,fw));
   return max(edge.x,edge.y);
 }
 float strip(float x,float p,float r,float aa){
 return 1.-smoothstep(r-aa,r+aa,abs(x-p));
}
float frame(float t,float lo,float hi,float dx){
 return smoothstep(lo-dx,lo+dx,t)*(1.-smoothstep(hi-dx,hi+dx,t));
}
float facet(float k,float radius){
 return (1.-smoothstep(.24,.86,radius))*sin(6.2831853*k);
}
vec3 interior(vec2 uv,vec3 dir,vec3 normal,vec3 substrate,float dist,vec2 fw){
 if(abs(normal.y)>.996)return substrate*.76+.041;
 vec2 p=vec2(uv.x*.5,uv.y);
 float near=1.-smoothstep(.077,.39,max(fw.y,fw.x*.48));
 vec2 bay=floor(p);
 vec2 unit=fract(p);
 float hit=boxnoise(mod(bay+vec2(32.,7.),vec2(768.)));
 float adj=boxnoise(floor(bay*vec2(.26,1.))+.034);
 float window=step(.69,hit);
 vec3 cool=mix(vec3(.07,.093,.137),vec3(.302,.309,.31),hit*.52+adj*.32);
 vec3 body=mix(substrate*.59,cool,.63);
 if(near<.008)return mix(body,substrate*.595+.037,.677);
 vec3 right=normalize(vec3(normal.z,.000001,-normal.x));
 vec3 upward=normalize(cross(normal,right));
 vec3 travel=vec3(dot(dir,right)*.34,dot(dir,upward)*.327,max(.0001,-dot(dir,normal))*.158);
 vec3 st=vec3(unit.x,(unit.y-.135)*1.245,0.);
 vec3 toEdge=(step(vec3(0.),travel)-st)/(travel+vec3(.000001));
 float d=max(0.,min(min(toEdge.x,toEdge.y),toEdge.z));
 vec3 a=st+travel*d;
 vec2 aa=clamp(fw*.69,.002,.084);
 float point=step(.719,fract(hit*27.1));
 float lightOffice=.247*point+.077*step(.35,adj);
 float height=.083+.081*adj;
 vec3 wall=mix(vec3(.057,.071,.109),vec3(.349,.294,.231),hit);
 if(d==toEdge.y){
   if(a.y>.54){
    float plank=1.-.203*strip(fract(a.z*10.),.5,.029,aa.y*4.);
    float lamps=strip(fract(a.z*4.6+.15),.5,.049,aa.y*1.32)*frame(a.x,.11,.89,aa.x);
    lamps+=strip(a.x,.201,.017,aa.x)*frame(a.z,.11,.74,aa.y);
    body=vec3(.169,.179,.193)*plank+vec3(.734,.685,.622)*(lightOffice*1.24+lamps*(.213+point*.421));
   }else{
    body=mix(vec3(.078,.09,.111),vec3(.192,.197,.206),hit);
    body*=.622+.397*max(0.,1.-abs(a.x-.5)*1.63);
   }
 }else if(d==toEdge.x){
   body=wall*(.47+.217*a.y+lightOffice);
   body*=1.-.334*strip(fract(a.z*3.8),.48,.027,aa.y*2.31);
   body+=lightOffice*.48;
 }else{
   body=wall*.816+lightOffice*.575;
   float doorway=frame(a.x,.41,.72,aa.x)*frame(a.y,0.,.813,aa.y);
   body*=1.-.408*doorway;
   body+=vec3(.356,.317,.262)*strip(a.y,.853,.019,aa.y);
 }
 vec2 table=st.xy+travel.xy/travel.z*.297;
 float occluded=step(.297,a.z)*frame(table.x,.086,.897,aa.x);
 float top=strip(table.y,.309,.023,aa.y);
 float screen=frame(table.x,.17+.21*adj,.456+.21*adj,aa.x)*frame(table.y,.334,.476,aa.y);
 body=mix(body,vec3(.065,.08,.098),occluded*clamp(screen+top,0.,1.)*step(.247,adj));
 float curtain=mix(.937,.164+.718*fract(hit*37.),step(.66,hit));
 float slat=facet(unit.y*38.,fw.y*38.);
 float dark=frame(unit.y,curtain,.936,aa.y);
 vec3 fabric=mix(vec3(.314,.332,.349),vec3(.56,.511,.433),adj)*(.891+.113*slat);
 body=mix(body,fabric,dark);
 body*=.963-.164*strip(unit.x,.5,.026,aa.x);
 return mix(substrate*.618+.026,body,near);
}

 vec3 environment(vec3 o,vec3 r,float rough,float distanceEye) {
   float cone=clamp(rough*.059+distanceEye*.000018,.003,.043);
   vec3 sky=mix(vec3(.68,.764,.846),vec3(.286,.371,.48),smoothstep(.0,.81,r.y));
   vec3 skyColor=mix(vec3(.041,.076,.071),sky,smoothstep(-.18,.143,r.y));
   vec3 light=vec3(0.);float leftover=1.;
   float dist=4.62;
   for(int i=0;i<11;i++){
     dist=dist*1.427+2.41;
     vec3 p=o+r*dist;
     if(p.y>181.||leftover<.028)break;
     vec2 mp=vec2(p.x+2061.,1741.-p.z)/vec2(6052.,3582.);
     vec3 sampleAt=textureLod(dsm,mp,clamp(log2(1.+dist*cone*.58),0.,3.6)).rgb;
     float softness=1.021+dist*cone;
     float part=smoothstep(-softness,softness*1.33,sampleAt.r*186.13-p.y-.926);
     float wall=smoothstep(.471,.78,sampleAt.g);
     float opening=mix(.52,.5-.47*cos(p.y*1.667),1.-smoothstep(.7,2.5,softness));
     vec3 roof=mix(vec3(.244,.27,.295),vec3(.028,.068,.114),opening);
     vec3 trees=vec3(.035,.085,.05)*(.46+sampleAt.b*.98);
     vec3 struck=mix(trees,roof,wall);
     light+=leftover*part*mix(struck,skyColor,clamp(.07+dist*.00135,.07,.923));
     leftover*=1.-part;
   }
   return light+skyColor*leftover;
 }
`.replace('texture2DLodEXT','textureLod')
const surface=`
 float family=floor(pigment.w*255.+.5);
 vec3 pigmentBase=pow(max(pigment.xyz,vec3(.002)),vec3(2.2));
 vec3 wn=normalize(constantPlane);
 vec2 flatUV=abs(wn.y)>.61?anchor.xz:vec2(dot(anchor.xz,normalize(vec2(wn.z+.000001,-wn.x))),anchor.y);
 vec3 fleck=mineral(flatUV);
 float distanceCam=length(cameraPosition-anchor);
 vec2 pane=flatUV/vec2(1.58,3.69);
 vec2 deriv=fwidth(pane);
 vec2 slot=floor(pane);
 float patina=mix(boxnoise(slot),.5,smoothstep(.12,.92,max(deriv.x,deriv.y)));
 float ambient=clamp(openAir,0.,1.);
 float slats=max(band(pane.x,.010),band(pane.y,.006));
`
const landFx=`
 vec2 mask=smoothstep(vec2(.0),vec2(.012),min(st,vec2(1.)-st));
 vec3 soil=mix(pigmentBase,texture2D(field,st).rgb,mask.x*mask.y);
 float meadow=smoothstep(.003,.029,soil.g-max(soil.r*.9,soil.b));
 vec3 grass=texture2D(stone,anchor.xz*.16).rgb;
 vec3 lawn=mineral(anchor.xz*.147);
 vec3 blade=texture2D(stone,anchor.xz*vec2(.072,.344)).rgb;
 vec3 patchTone=mix(vec3(.41,.54,.5),vec3(1.24,1.14,.96),lawn.b);
 float hue=clamp(.38+1.6*(lawn.g-.5)+1.3*(fleck.b-.5),0.,1.);
 vec3 tilt=mix(vec3(.53,.79,.85),vec3(1.21,1.08,.75),hue);
 vec3 turf=soil*patchTone*tilt*(.39+fleck.g*1.14)*(.57+grass.x*.52+blade.z*.34);
 diffuseColor.rgb=mix(soil*(.71+.55*fleck.r),turf,meadow);
`
const shellFx=`
 diffuseColor.rgb=pigmentBase;
 if(place==243.||place==247.||place==249.||place==226.){
   float satin=place==249.?.805:.85;
   if(family==7.||family==6.||family==1.)diffuseColor.rgb*=pow(satin,1.58);
   if(family==5.)diffuseColor.rgb=pow(pigment.xyz*1.19+vec3(.05,.062,.063),vec3(2.2));
 }
 if(family==14.)diffuseColor.rgb=texture2D(field,st).rgb*vec3(.89,.94,.99);
 float closeUp=1.-smoothstep(114.,550.,distanceCam);
 vec2 tile=flatUV/vec2(1.18,.645);
 float groove=joint(tile,vec2(.003,.005));
 float stagger=boxnoise(floor(tile));
 if(family==1.||family==2.||family==7.||family==14.){
   float stoneGrain=texture2D(stone,flatUV*.11).g;
   float striation=texture2D(stone,flatUV*vec2(.016,.00062)).r;
   float vein=abs(fleck.r-.56);
   float strength=(family==7.||family==14.)?.33:.96;
   float style=.978+strength*((fleck.b-.5)*.73+(stoneGrain-.5)*.21+(striation-.5)*.141-vein*.12);
   float cut=family==2.?groove:joint(flatUV/vec2(2.42,1.25),vec2(.0015,.002));
   diffuseColor.rgb*=style*(1.-.36*cut+(stagger-.5)*.082*closeUp);
 }else if(family==3.){
   float bitumen=texture2D(stone,flatUV*.128).b;
   float repair=texture2D(stone,flatUV*.00028).g;
   diffuseColor.rgb*=vec3(.86,.935,1.)*(.45+.56*fleck.r+.28*bitumen+.178*repair);
 }else if(family==9.){
   diffuseColor.rgb*=vec3(.82,.9,.83)*(.47+fleck.b*.95);
 }else if(family==6.||family==11.){
   diffuseColor.rgb*=.68+.47*fleck.r;
 }else if(family==0.){diffuseColor.rgb*=.832+.33*fleck.g;}
`
const shine=`
 vec3 E=normalize(anchor-cameraPosition);
 vec3 N=gl_FrontFacing?wn:-wn;
 float f=pow(1.-clamp(abs(dot(N,E)),0.,1.),3.);
 vec3 key=normalize(mix(vec3(.92,.88,.44),vec3(-.58,.33,.49),gold));
 if(family==5.||family==8.){
    bool phbs=abs(place-70.)<.45;
    bool bridge=abs(place-632.)<.45;
    bool civic=abs(place-26.)<.45;
    bool science=abs(place-249.)<.45||abs(place-226.)<.45||abs(place-236.)<.45||abs(place-243.)<.45||abs(place-247.)<.45;
    float grey=smoothstep(.092,.32,dot(pigmentBase,vec3(.25,.635,.115)));
    vec2 sn=vec2(facet(pane.x,deriv.x),facet(pane.y,deriv.y));
    vec3 ripple=vec3(fleck.xy-.5,fleck.z-.5)*.46+vec3(.32*(patina-.5)+.056*sn.y,.36*(patina-.5),.019*sn.x);
    vec3 R=reflect(E,normalize(N+ripple*(phbs?.041:.013)*closeUp));
    vec3 env=environment(anchor+N*.55,R,phbs?.064:.153,distanceCam);
    vec3 rooms=interior(pane,E,N,pigmentBase,distanceCam,deriv);
    vec3 transmitted=mix(outgoingLight,rooms*vec3(.287,.481,.524),.62*closeUp+.104);
    vec3 dye=family==5.?vec3(.53,.727,.862):vec3(1.06,.756,.464);
    if(phbs){
     dye=mix(vec3(.304,.699,.937),vec3(.98,1.041,1.13),grey);
     vec3 painted=mix(vec3(.019,.083,.129),vec3(.249,.391,.46),grey);
     transmitted=mix(transmitted,painted,.43);
     env=mix(env,vec3(.148,.371,.546),.175);
     float edge=smoothstep(.015,.23,grey);
     env+=edge*vec3(.216,.189,.155);
    }else if(bridge)dye=vec3(.541,.716,.781);
    else if(science)dye=vec3(.536,.738,.742);
    else if(civic)dye=vec3(.514,.637,.698);
    float reflectance=(phbs?.492:bridge?.407:civic?.276:.351)+.58*f;
    outgoingLight=mix(transmitted,env*dye,clamp(reflectance+.153*(patina-.5)*closeUp,.22,.919));
    outgoingLight+=vec3(1.,.813,.571)*pow(max(dot(R,key),0.),174.)*.104;
    outgoingLight*=vec3(.927,1.068,1.108)*(1.-.418*slats);
    outgoingLight*=mix(.725,1.11,smoothstep(15.,64.,anchor.y));
 }else if(family==14.&&abs(wn.y)<.125&&distanceCam<396.){
    vec2 unit=st*96.;
    vec2 footprint=fwidth(unit);
    float span=max(footprint.x,footprint.y);
    float nearWall=(1.-smoothstep(144.,393.,distanceCam))*(1.-smoothstep(.071,.297,span));
    float cobalt=diffuseColor.b-diffuseColor.r;
    float coverage=smoothstep(.012,.060,cobalt)*(1.-smoothstep(.107,.236,diffuseColor.r))*nearWall;
    if(coverage>.002){
      vec2 bayUV=unit*vec2(2.,1.);
      vec2 cell=floor(unit);
      float block=floor(max(0.,place)+.5);
      float suite=boxnoise(cell+vec2(block,54.));
      vec3 substrate=diffuseColor.rgb;
      vec3 lens=normalize(N+vec3(.002*.81*(fleck.x-.5),.005*(suite-.485),.002*(fleck.y-.5)));
      vec3 reflected=environment(anchor+lens*.61,reflect(E,lens),.154,distanceCam);
      vec3 inRoom=interior(bayUV+vec2(block*2.,0.),E,N,substrate,distanceCam,footprint*vec2(2.,1.));
      float foil=abs(fract(unit.x*3.+.5)-.5);
      float louvre=(1.-smoothstep(.016,.028+footprint.x*1.5,foil))*(1.-smoothstep(.011,.13,footprint.x));
      vec3 inside=inRoom*mix(vec3(.316,.389,.458),vec3(.338,.327,.311),suite);
      vec3 coat=reflected*vec3(.534,.75,.904)*(.961+.18*suite);
      float turn=pow(1.-abs(clamp(dot(E,N),-1.,1.)),2.);
      vec3 vitreous=mix(inside,coat,.298+.41*turn)+substrate*.18;
      vitreous*=vec3(.899,.975,1.004)*(1.-.24*louvre);
      outgoingLight=mix(outgoingLight,vitreous,coverage*.828);
    }
 }else if(family==6.||family==7.||family==11.){
    vec3 R=reflect(E,N);
    float glow=pow(max(dot(R,key),.0),family==6.?48.:23.);
    float rim=smoothstep(.22,.94,R.y);
    outgoingLight+=vec3(.275,.288,.31)*(.21*rim+.173*f)*ambient;
    outgoingLight+=vec3(.63,.518,.353)*glow*(.61+fleck.x)*ambient*.104;
    if(abs(place-632.)<.49)outgoingLight*=vec3(1.052,1.061,1.077);
 }else if(family==15.)outgoingLight=mix(outgoingLight,vec3(.741,.732,.682),.32);
`

// Stable room groups in world coordinates. No frame number or animation clock.
const office=`
 if(campusLight.x>.0001){
   float vertical=1.-smoothstep(.10,.40,abs(wn.y));
   float sheet=(family==5.||family==8.)?vertical:0.;
   if(family==14.)sheet=vertical*smoothstep(.004,.044,diffuseColor.b-diffuseColor.r);
   if(sheet>.001){
     vec2 row=vec2(floor(pane.x*.42),slot.y);
     vec2 index=row+vec2(place*2.56,place*.39);
     float suiteID=boxnoise(index);
     float fixture=boxnoise(row.yx+vec2(27.,place*.87));
     float intensity=smoothstep(.425,.632,suiteID*.78+.22*fixture);
     float distant=smoothstep(.23,1.42,max(deriv.x,deriv.y));
     float mullion=1.-smoothstep(.015,.068+min(.15,deriv.x*.48),min(fract(pane.x),1.-fract(pane.x)));
     float fy=fract(pane.y);
     float aperture=smoothstep(.07,.225,fy)*(1.-smoothstep(.827,.944,fy));
     aperture*=1.-.71*mullion;
     float light=mix(aperture*intensity,.264,distant);
     vec3 lamp=mix(vec3(1.29,.682,.299),vec3(.758,.905,1.02),smoothstep(.598,.928,fixture));
     vec3 reflected=vec3(.005,.016,.045)+outgoingLight*vec3(.082,.13,.192);
     if(abs(place-632.)<.5){
       light=mix(light,aperture*.83,.47*(1.-distant));
       lamp=mix(lamp,vec3(1.26,.874,.509),.49);
     }
     vec3 lit=reflected+lamp*(.53+.91*fixture)*light*(.53+.52*ambient);
     outgoingLight=mix(outgoingLight,lit,campusLight.x*sheet);
   }else if(family==15.){
     outgoingLight+=vec3(.47,.253,.086)*campusLight.x;
   }else if(family==6.||family==7.||family==11.){
     outgoingLight*=mix(vec3(1.),vec3(.48,.72,.95),campusLight.x);
     if(abs(place-632.)<.5)outgoingLight+=campusLight.x*vec3(.103,.079,.054)*vertical;
   }
   vec2 dr=anchor.xz-vec2(92.701,339.192);
   if(abs(dot(dr,vec2(.928,.373)))<7.15&&abs(dot(dr,vec2(-.373,.928)))<35.6&&anchor.y>17.7&&anchor.y<35.62){
     float rib=smoothstep(.21,.44,pigment.r-pigment.g);
     outgoingLight+=campusLight.x*mix(vec3(.24,.136,.048),vec3(.635,.105,.026),rib);
   }
 }
`
const farUtil=`
 uniform sampler2D cityShadow;
 float sunOcclusion(vec3 p, bool lowSun) {
   vec2 direction=lowSun?vec2(-.58,.49)/.33:vec2(.92,.44)/.88;
   vec2 st=(p.xz-p.y*direction+vec2(2368.,2180.))/1.3125-.5;
   if(any(lessThan(st,vec2(.01)))||any(greaterThan(st,vec2(5118.,3070.))))return 1.;
   ivec2 k=ivec2(floor(st));
   vec2 f=fract(st);
   vec4 code=lowSun?vec4(0.,0.,652.8,2.55):vec4(652.8,2.55,0.,0.);
   vec4 depth=vec4(
     dot(texelFetch(cityShadow,k,0),code),dot(texelFetch(cityShadow,k+ivec2(1,0),0),code),
     dot(texelFetch(cityShadow,k+ivec2(0,1),0),code),dot(texelFetch(cityShadow,k+ivec2(1,1),0),code)
   )-vec4(8.+p.y);
   vec4 shade=smoothstep(vec4(.824),vec4(2.84),depth);
   return 1.-.856*mix(mix(shade.x,shade.y,f.x),mix(shade.z,shade.w,f.x),f.y);
 }
 float campusDistant(vec3 world,vec3 n,float hour){
   vec3 p=world+vec3(.0,.168,.0)+n*.886;
   float occlusion=1.;
   if(hour<.01)occlusion=sunOcclusion(p,false);
   else if(hour>.99)occlusion=sunOcclusion(p,true);
   else occlusion=mix(sunOcclusion(p,false),sunOcclusion(p,true),smoothstep(.02,.989,hour));
   return occlusion;
 }
`
const campusFilter=`
 float horizonTap(sampler2D tex, ivec2 pos, ivec2 endAt, float reference){
   vec4 encoded=texelFetch(tex,clamp(pos,ivec2(0),endAt),0);
   return step(reference,unpackRGBAToDepth(encoded));
 }
 float campusShadow(sampler2D tex, vec2 size, float intensity, float bias, float radius, vec4 pos, vec3 N, vec3 L){
    vec3 p=pos.xyz/pos.w;
    if(any(lessThan(p.xy,vec2(.0)))||any(greaterThan(p,vec3(1.))))return 1.;
    vec3 beam=L*mat3(viewMatrix),plane=N*mat3(viewMatrix);
    vec3 across=normalize(vec3(beam.z,0.,-beam.x));
    vec3 upward=cross(beam,across);
    float slopeScale=(1306.666667/2399.)/max(.168,dot(plane,beam));
    vec2 slope=vec2(dot(plane,across),dot(plane,upward))*slopeScale/min(size,vec2(4096.));
    vec2 corner=p.xy*size-1.5;
    vec2 f=fract(corner);
    ivec2 cell=ivec2(floor(corner)),rangeMax=ivec2(size)-1;
    vec4 wx=vec4(1.-f.x,1.,1.,f.x);
    vec4 wy=vec4(1.-f.y,1.,1.,f.y);
    float depth0=p.z+bias-dot(1.+f,slope);
    float nearSum=0.;
    nearSum+=wy[0]*(
       wx[0]*horizonTap(tex,cell+ivec2(0,0),rangeMax,depth0+0.*slope.x+0.*slope.y)+
       wx[1]*horizonTap(tex,cell+ivec2(1,0),rangeMax,depth0+1.*slope.x+0.*slope.y)+
       wx[2]*horizonTap(tex,cell+ivec2(2,0),rangeMax,depth0+2.*slope.x+0.*slope.y)+
       wx[3]*horizonTap(tex,cell+ivec2(3,0),rangeMax,depth0+3.*slope.x+0.*slope.y));
    nearSum+=wy[1]*(
       wx[0]*horizonTap(tex,cell+ivec2(0,1),rangeMax,depth0+0.*slope.x+1.*slope.y)+
       wx[1]*horizonTap(tex,cell+ivec2(1,1),rangeMax,depth0+1.*slope.x+1.*slope.y)+
       wx[2]*horizonTap(tex,cell+ivec2(2,1),rangeMax,depth0+2.*slope.x+1.*slope.y)+
       wx[3]*horizonTap(tex,cell+ivec2(3,1),rangeMax,depth0+3.*slope.x+1.*slope.y));
    nearSum+=wy[2]*(
       wx[0]*horizonTap(tex,cell+ivec2(0,2),rangeMax,depth0+0.*slope.x+2.*slope.y)+
       wx[1]*horizonTap(tex,cell+ivec2(1,2),rangeMax,depth0+1.*slope.x+2.*slope.y)+
       wx[2]*horizonTap(tex,cell+ivec2(2,2),rangeMax,depth0+2.*slope.x+2.*slope.y)+
       wx[3]*horizonTap(tex,cell+ivec2(3,2),rangeMax,depth0+3.*slope.x+2.*slope.y));
    nearSum+=wy[3]*(
       wx[0]*horizonTap(tex,cell+ivec2(0,3),rangeMax,depth0+0.*slope.x+3.*slope.y)+
       wx[1]*horizonTap(tex,cell+ivec2(1,3),rangeMax,depth0+1.*slope.x+3.*slope.y)+
       wx[2]*horizonTap(tex,cell+ivec2(2,3),rangeMax,depth0+2.*slope.x+3.*slope.y)+
       wx[3]*horizonTap(tex,cell+ivec2(3,3),rangeMax,depth0+3.*slope.x+3.*slope.y));
    return mix(1.,nearSum/9.,intensity);
 }
`
export async function daylightField(){
 const response=await fetch('./mesh/horizon.bin.gz')
 if(!response.ok)throw new Error('缺少远景日照数据')
 const source=new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 if(source.length!==5120*3072*4)throw Error('远景日照尺寸不匹配')
 const depth=new T.DataTexture(source,5120,3072)
 depth.generateMipmaps=false;depth.minFilter=depth.magFilter=T.NearestFilter
 if(!new URLSearchParams(location.search).has('cpuCopy')){
   depth.onUpdate=texture=>{texture.image.data=null;texture.onUpdate=null}
 }
 depth.needsUpdate=true
 const lib=T.ShaderChunk,prev=lib.lights_fragment_begin
 const line=prev.split('\n').find(q=>q.includes('getShadow( directionalShadowMap[ i ]'))
 if(!line)throw Error('方向光着色器版本不匹配')
 const shadowMark='float getShadow('
 if(!lib.shadowmap_pars_fragment.includes(shadowMark))throw Error('阴影过滤器版本不匹配')
 lib.shadowmap_pars_fragment=lib.shadowmap_pars_fragment.replace(shadowMark,lightRead(campusFilter)+shadowMark)
 const sample='campusShadow('+line.slice(line.indexOf('getShadow(')+10,line.lastIndexOf(')'))+',geometryNormal,directLight.direction)'
 lib.lights_fragment_begin=prev.replace(line,`
    if( directLight.visible && receiveShadow && dot(geometryNormal,directLight.direction) > 0. ){
      vec3 deltaCampus=geometryPosition*mat3(viewMatrix);
      float lookAhead=clamp(96.+1.42*(cameraPosition.y-30.),88.,345.);
      deltaCampus.xz+=vec2(viewMatrix[0][2],viewMatrix[2][2])*lookAhead;
      deltaCampus.y+=cameraPosition.y-30.;
      float edgeCampus=smoothstep(378.,492.,length(deltaCampus));
      float farCampus=1.;
      #ifdef UTSZ_HORIZON
       edgeCampus=max(edgeCampus,1.-smoothstep(.06,.394,abs(gold-.53)));
       if(edgeCampus>.0001)farCampus=campusDistant(anchor,wn,gold);
      #endif
      if(edgeCampus<.9999){
        float nearCampus=${sample};
        directLight.color*=mix(nearCampus,farCampus,edgeCampus);
      }else directLight.color*=farCampus;
    }`)
 return depth
}
export async function surfaces(ground,district,sky,sunTone,daylight){
 const stone=aggregate(),dsm=await new T.TextureLoader().loadAsync('./garden/probe.png')
 dsm.flipY=false;u.roofMap.value=dsm
 return (land,trim=0)=>{
 let mat=new T.MeshLambertMaterial({side:T.DoubleSide})
 mat.shadowSide=T.DoubleSide
 mat.defines={...mat.defines,UTSZ_HORIZON:1}
 if(trim){
   mat.userData.span={value:new T.Vector2()}
   Object.assign(mat,{blending:T.CustomBlending,blendEquation:T.AddEquation,
     blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
     blendEquationAlpha:T.AddEquation,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
 }
 mat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,{campusLight:u.clock,cityShadow:{value:daylight},field:{value:land?ground:district},horizon:{value:sky},gold:sunTone,dsm:{value:dsm},stone:{value:stone}})
 const vars='flat varying float place; '+(land?'':'flat ')+'varying vec3 constantPlane; varying vec4 pigment; varying vec3 anchor; varying vec2 st; varying float openAir;\n'
 if(!land)s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>',T.ShaderChunk.beginnormal_vertex.replace(/\bnormal\b/g,'orientation.xyz'))
 s.vertexShader=(land?'attribute float shadeBaked;attribute vec3 ink;':'attribute vec4 ink,orientation,profile;')+vars+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 ${land?'place=-1.;constantPlane=normal;openAir=shadeBaked;':'place=floor(orientation.w*32767.+.5);constantPlane=orientation.xyz;openAir=profile.x;'}
 anchor=position;
 pigment=${land?'vec4(ink,1.)':'ink'};st=uv;
 if(abs(pigment.w*255.-14.)<.5){
 vec3 b=floor(pigment.xyz*255.+.5);
 st=(b.xy*16.+vec2(floor(b.z/16.),mod(b.z,16.)))/4095.;
 }`)
 if(!land)s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
 #ifdef USE_REVERSEDEPTHBUF
    gl_Position.z+=(profile.y*255.-18.)*1.27e-7*max(abs(gl_Position.z),.0001);
 #else
    gl_Position.z-=(profile.y*255.-18.)*2.7e-8*gl_Position.w;
 #endif`)
 s.fragmentShader=vars+util+farUtil+s.fragmentShader.replace('#include <color_fragment>',surface+(land?landFx:shellFx))
 s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',(land?'':shine+office)+`
 outgoingLight*=mix(vec3(.363,.455,.543),vec3(1.143,1.104,1.07),smoothstep(.035,.996,ambient));
 outgoingLight=outgoingLight/(vec3(.965)+max(outgoingLight-.552,vec3(.0))*.727);
 #include <opaque_fragment>`)
 if(trim){
  s.uniforms.passSpan=mat.userData.span
  s.fragmentShader='uniform vec2 passSpan;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float shell=1.-smoothstep(passSpan.x,passSpan.y,distanceCam);
    if(shell<.002)discard;
    #include <opaque_fragment>
    gl_FragColor.a=shell;`)
 }
 }
 mat.customProgramCacheKey=()=>land?'land':'urban'+trim
 return mat
 }
}
