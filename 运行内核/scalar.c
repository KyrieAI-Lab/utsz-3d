// Conservative CPU visibility for the unmodified GPU meshes.
// +Y up. Coordinates are actual campus metres. A depth bin is written
// only where a real opaque triangle (or two neighbours) covers all
// four corners plus a guard band. No sampling or previous-frame reads.
enum { Width=256, Height=144 };
typedef float F;
typedef struct { F x,y,z; } Vec;
typedef struct { Vec axis; F base; } Row;
typedef struct { F x,y,w; } Clip;
typedef struct { F slope, bias; } Edge;
static Row hor,ver,dep,cuts[4];
static Row plane(Row r,F s){
 return (Row){{dep.axis.x+s*r.axis.x,dep.axis.y+s*r.axis.y,dep.axis.z+s*r.axis.z},0.f};
}
static F screen[Height*Width];
// Exact hierarchy. An in-bounds ancestor tile may prove invisibility
// for any of its descendants. Every other query still tests its actual
// original cells. Recompute on demand after a new view or a depth upload.
enum { Shift=3, Unit=1<<Shift, Columns=Width>>Shift, Rows=Height>>Shift };
static F cells[Rows*Columns];
static int valid;
static F pad, radius, screenDelta;
static inline F absf(F x){return __builtin_fabsf(x);}
static inline F min(F x,F y){return x<y?x:y;}
static inline F max(F x,F y){return x>y?x:y;}
static inline Row row(F*m,int i){return (Row){{m[i],m[i+4],m[i+8]},m[i+12]};}
static inline F point(Row r,Vec v){return r.axis.x*v.x+r.axis.y*v.y+r.axis.z*v.z+r.base;}
static inline Clip project(Vec v){return (Clip){point(hor,v),point(ver,v),point(dep,v)};}
static F fx,fy,rayLength;
void begin(F *m,F margin,int clear,F travel){
  valid=0;hor=row(m,0);ver=row(m,1);dep=row(m,3);
  cuts[0]=plane(hor,1.f);cuts[1]=plane(hor,-1.f);cuts[2]=plane(ver,1.f);cuts[3]=plane(ver,-1.f);
  pad=max(.08f,margin);
  radius=travel;
  Vec a=hor.axis,b=ver.axis;
  fx=__builtin_sqrtf(a.x*a.x+a.y*a.y+a.z*a.z);
  fy=__builtin_sqrtf(b.x*b.x+b.y*b.y+b.z*b.z);
  rayLength=__builtin_sqrtf(1.002f+1.f/(fx*fx)+1.f/(fy*fy));
  screenDelta=travel*max((Width/2)*__builtin_sqrtf(a.x*a.x+a.y*a.y+a.z*a.z+1.01f),
                       (Height/2)*__builtin_sqrtf(b.x*b.x+b.y*b.y+b.z*b.z+1.01f));
  if(clear)for(int i=0;i<Height*Width;++i)screen[i]=1000000.f;
}
static void draw(Clip*p,int n,int interior){
  F x0=Width,y0=Height,x1=0,y1=0,far=.0f,near=1.e7f;
  for(int i=0;i<n;i++){
    F t=1.f/p[i].w;
    F x=p[i].x=p[i].x*t*(Width/2)+Width/2;
    F y=p[i].y=p[i].y*t*(Height/2)+Height/2;
    x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y);
    far=max(far,p[i].w);near=min(near,p[i].w);
  }
  // The ray from any eye inside the allowed ball can depart from its
  // centre projection by at most screenDelta/near on either screen axis.
  // Erode the certifying polygon, never the submitted geometry.
  if(near<=radius+.51f&&!interior)return;
  const F rim=pad+screenDelta/near;
  int lowY=(int)max(0.f,__builtin_ceilf(y0+rim)),endY=(int)min(Height,y1-rim);
  if(endY<=lowY||x0+1.f+2.f*rim>=x1)return;
  // After clipping, the diagonal of a joined pair must remain internal.
  F sign=0;
  for(int k=0;k<n;++k){
    Clip a=p[k],b=p[k+1==n?0:k+1],c=p[k==0?n-1:k-1];
    F area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    if(absf(area)<.00005f||sign*area<0)return;
    sign=area;
  }
  Edge left[7],right[7];int l=0,r=0;
  // In screen coordinates, the polygon interior lies to the left of
  // each directed edge for a counter-clockwise path.
  for(int i=0;i<n;i++){
    Clip a=p[i],b=p[i+1==n?0:i+1];
    F dy=b.y-a.y,dx=b.x-a.x;
    if(absf(dy)<.00001f)continue;
    F slope=dx/dy;
    F center=a.x-slope*a.y;
    F bleed=rim+absf(slope)*rim;
    if(dy*sign<0)left[l++]=(Edge){slope,center+max(slope,0)+bleed};
    else right[r++]=(Edge){slope,center+min(slope,0)-bleed};
  }
  if(!l||!r)return;
  F z=(far+radius)*1.001f+.075f;
  for(int y=lowY;y<endY;++y){
    F x=0,u=Width;
    for(int k=0;k<l;++k)x=max(x,left[k].slope*y+left[k].bias);
    for(int k=0;k<r;++k)u=min(u,right[k].slope*y+right[k].bias);
    if(u<x+1.f)continue;
    for(int i=y*Width+(int)max(0.f,__builtin_ceilf(x)),end=y*Width+(int)min(Width,u);i<end;i++)screen[i]=min(screen[i],z);
  }
}
static inline int front(Clip p){
 int c=0;
 if(p.x < -p.w)c|=1;
 if(p.x >  p.w)c|=2;
 if(p.y < -p.w)c|=4;
 if(p.y >  p.w)c|=8;
 return c;
}

// A near-plane crossing does not make the whole wall uncertain. Work in
// homogeneous clip space. For a viewing ray q and endpoints a,b, containment
// uses det(a,b,q). Translating the eye by e changes the determinant by
// det(e,a-b,q). Bound the latter over the complete eye ball, not by the
// closest (possibly clipped) endpoint of the wall.

static inline F len3(F x,F y,F z){return __builtin_sqrtf(x*x+y*y+z*z);}
static inline Clip normal(Clip p,Clip q){
 return (Clip){p.y*q.w-p.w*q.y,p.w*q.x-p.x*q.w,p.x*q.y-p.y*q.x};
}
static inline F dot(Clip p,Clip q){return p.x*q.x+p.y*q.y+p.w*q.w;}
// An edge test is valid only if both actual survey triangles face the
// same way in homogeneous space, for the complete camera translation.
// The extra distance in the depth plane covers the original 0.3 mm
// coplanarity tolerance and world-to-camera float rounding.
static inline F facing(Clip a,Clip b,Clip c,F inset){
 Clip n=normal((Clip){b.x-a.x,b.y-a.y,b.w-a.w},(Clip){c.x-a.x,c.y-a.y,c.w-a.w});
 F d=dot(n,a),mag=len3(n.x*fx,n.y*fy,n.w);
 return mag>.00001f&&absf(d)>mag*inset?d:0.f;
}
static inline void surface(Clip *v,int n,int interior){
 const F near=interior?.046f:.401f;
 const F inset=radius+near*rayLength+(interior?.003f:.013f);
 Clip a=v[0],b=v[1],c=v[n-1];
 Clip m=normal((Clip){b.x-a.x,b.y-a.y,b.w-a.w},(Clip){c.x-a.x,c.y-a.y,c.w-a.w});
 F det=dot(m,a);
 F mag=len3(m.x*fx,m.y*fy,m.w);
 // Completely reject an occluder if a valid eye can be clipped by it.
 if(mag<1.e-6f||absf(det)<mag*inset)return;
 if(!interior&&n==4){
   if(facing(v[1],v[2],v[3],inset)*det<=0.f)return;
   if(facing(v[0],v[1],v[2],inset)*det<=0.f)return;
   if(facing(v[2],v[3],v[0],inset)*det<=0.f)return;
 }
 F sign=det<0.f?-1.f:1.f,far=0.f;
 int outside=15;
 for(int k=0;k<n;k++){outside &=front(v[k]);far=max(v[k].w,far);}
 if(outside||far<near)return;
 int low=0,end=Height-1,l=0,r=0;
 // Bound the scan by the projected vertical extent of the actual polygon.
 // If any point crosses the lens, keep the complete clip-space half-planes.
 // Envelope is deliberately extended one bin at each side for rounding.
 F lo=1.e6f,hi=-1.e6f;
 int facingEye=1;
 for(int k=0;k<n;++k){
  if(v[k].w<.02f){facingEye=0;break;}
  F y=v[k].y/v[k].w;
  lo=min(lo,y);hi=max(hi,y);
 }
 if(facingEye){
    low=(int)min(Height,max(0.f,(lo+1.f)*(Height/2)-.031f));
    end=(int)max(-1.f,min(Height-1,(hi+1.f)*(Height/2)+.031f));
    if(low>end)return;
 }
 Edge left[4],right[4];
 for(int k=0;k<n;k++){
   Clip p=v[k],q=v[k+1==n?0:k+1],t=normal(p,q);
   F delta=(radius+(interior?.00038f:.003f))*fx*fy*rayLength*len3((p.x-q.x)/fx,(p.y-q.y)/fy,p.w-q.w);
   F A=sign*t.x/(Width/2),B=sign*t.y/(Height/2);
   F C=sign*(t.w-t.x-t.y)-delta+min(A,0.f)+min(B,0.f)-pad*(absf(A)+absf(B));
   if(absf(A)<.000001f){
     C-=absf(A)*Width;
     if(absf(B)<.000001f){if(C<absf(B)*Height)return;continue;}
     F y=-C/B;
     if(B>0.f)low=(int)min(Height,max(low,__builtin_ceilf(y)));
     else end=(int)max(-1.f,min(end,__builtin_floorf(y)));
   }else{
     Edge e={-B/A,-C/A};
     if(A>0.f)left[l++]=e;else right[r++]=e;
   }
 }
 F slack=interior?.006f:.079f;
 F z=(far+radius)*1.001f+slack;
 // Minimum reciprocal depth of a bin across its complete viewing cone.
 // The screen identifies occluders only. It never supplies rendered colour.
 F Dx=sign*m.x/(Width/2),Dy=sign*m.y/(Height/2);
 F Dc=sign*(m.w-m.x-m.y)+min(Dx,0.f)+min(Dy,0.f)-(pad+.0001f)*(absf(Dx)+absf(Dy));
 F Zmax=absf(det)+mag*(radius+(interior?.001f:.005f));
 for(int y=low;y<=end;y++){
   F a=0.f,b=Width-1;
   for(int k=0;k<l;k++)a=max(a,left[k].slope*y+left[k].bias);
   for(int k=0;k<r;k++)b=min(b,right[k].slope*y+right[k].bias);
   if(b<a)continue;
   int i=y*Width+(int)__builtin_ceilf(a),stop=y*Width+(int)b;
   F base=Dc+Dy*y;
   while(i<=stop){
     F floorZ=base+Dx*(i-y*Width);
     F bound=floorZ>1.e-6f?min(z,1.001f*Zmax/floorZ+slack):z;
     screen[i]=min(screen[i],bound);
     i++;
   }
 }
}

static void face(Clip*src,int n,int interior){
  // Clip polygons crossing the near plane before perspective divide.
  // Never clip the primary depth or colour vertices themselves.
  const F near=interior?.09f:.52f;
  int outside=15,ok=0;
  for(int i=0;i<n;i++){outside &= front(src[i]);ok += src[i].w>=near;}
  if(outside||ok==0)return;
  if(ok==n){draw(src,n,interior);return;}
  Clip out[7];int count=0;
  for(int i=0;i<n;++i){
    Clip a=src[i],b=src[i+1==n?0:i+1];
    if(a.w>=near)out[count++]=a;
    if((a.w>=near)!=(b.w>=near)){
      F t=(near-a.w)/(b.w-a.w);
      out[count++]=(Clip){a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,near};
    }
  }
  if(count>=3)draw(out,count,interior);
}
void raster(F*list,int count,int interior){
  valid=0;for(int k=0;k<count;k++,list+=13){
    int n=(int)list[12];
    Vec *p=(Vec*)list;
    Clip a[4];a[0]=project(p[0]);a[1]=project(p[1]);a[2]=project(p[2]);
    if(n==4)a[3]=project(p[3]);
    int out=front(a[0])&front(a[1])&front(a[2]);
    if(n==4)out&=front(a[3]);
    if(out)continue;
    F near=min(a[0].w,min(a[1].w,a[2].w));
    F high=max(a[0].w,max(a[1].w,a[2].w));
    if(n==4){near=min(near,a[3].w);high=max(high,a[3].w);}
    if(interior||near<.52f+radius*5.f+28.f||(high-near)*2.1f>near)surface(a,n,interior);
    else face(a,n,interior);
  }
}
static inline F diameter(Row r,Vec v){
 return absf(r.axis.x)*v.x+absf(r.axis.y)*v.y+absf(r.axis.z)*v.z;
}
static __attribute__((noinline)) void reduce(void){
 for(int y=0;y<Rows;y++)for(int x=0;x<Columns;x++){
  F far=0.f;
  for(int j=0;j<Unit;j++){
    F* row=screen+(y*Unit+j)*Width+x*Unit;
    F a=max(row[0],row[1]),b=max(row[2],row[3]),c=max(row[4],row[5]),d=max(row[6],row[7]);
    far=max(far,max(max(a,b),max(c,d)));
    if(far>=1.e6f)break;
  }
  cells[y*Columns+x]=far;
 }
 valid=1;
}
static __attribute__((noinline)) int tested(int x0,int x1,int y0,int y1,F near){
 if(screen[y0*Width+x1]>=near||screen[y1*Width+x0]>=near||screen[y1*Width+x1]>=near
    ||screen[((y0+y1)>>1)*Width+((x0+x1)>>1)]>=near)return 0;
 if(!valid)reduce();
 for(int y=y0>>Shift;y<=y1>>Shift;++y){
   for(int x=x0>>Shift;x<=x1>>Shift;++x){
    if(cells[y*Columns+x]<near)continue;
    int j0=y0>y*Unit?y0:y*Unit,j1=y1<(y+1)*Unit?y1:(y+1)*Unit-1;
    int i0=x0>x*Unit?x0:x*Unit,i1=x1<(x+1)*Unit?x1:(x+1)*Unit-1;
    for(int j=j0;j<=j1;j++){
      F* row=screen+j*Width;
      for(int i=i0;i<=i1;++i)if(row[i]>=near)return 0;
    }
   }
 }
 return 1;
}
static inline int empty(Vec center,Vec half){
 half.x+=radius;half.y+=radius;half.z+=radius;
 Clip a=project(center);
 F d=diameter(dep,half),minimum=a.w-d,maximum=a.w+d;
 if(maximum<0.f)return 1;
 F guard=maximum*pad*.02f;
 if((absf(a.x)>a.w||absf(a.y)>a.w)&&
    ((a.x-a.w>diameter(cuts[1],half)+guard)||
    (-a.x-a.w>diameter(cuts[0],half)+guard)||
    (a.y-a.w>diameter(cuts[3],half)+guard)||
    (-a.y-a.w>diameter(cuts[2],half)+guard)))return 1;
 if(minimum<.21f)return 0;
 F dx=diameter(hor,half),dy=diameter(ver,half);
 F r=a.x+dx,l=a.x-dx,u=a.y+dy,b=a.y-dy;
 F iw=1.f/maximum,iz=1.f/minimum;
 F x0=(l*(l>0.f?iw:iz)+1.f)*(Width/2)-pad;
 F x1=(r*(r<0.f?iw:iz)+1.f)*(Width/2)+pad;
 F y0=(b*(b>0.f?iw:iz)+1.f)*(Height/2)-pad;
 F y1=(u*(u<0.f?iw:iz)+1.f)*(Height/2)+pad;
 int from=(int)max(0.f,x0),to=(int)min(Width-1,x1);
 int low=(int)max(0.f,y0),high=(int)min(Height-1,y1);
 if(low>high||from>to||screen[low*Width+from]>=minimum)return 0;
 if((high-low+1)*(to-from+1)>=280)return tested(from,to,low,high,minimum);
 for(int y=low;y<=high;y++){
   int end=y*Width+to;
   for(int i=y*Width+from;i<=end;++i)if(screen[i]>=minimum)return 0;
 }
 return 1;
}
int hidden(F x,F y,F z,F sx,F sy,F sz){
 return empty((Vec){x,y,z},(Vec){sx,sy,sz});
}
// Operate on entire mesh blocks in one call to avoid per-face JS calls.
int cull(F* boxes,unsigned char*mask,int n,F ex,F ey,F ez,F square){
  int inside=0,dirty=0;
  if(square>9.e18f){
   for(int i=0;i<n;i++,boxes+=6){
    Vec p={boxes[0],boxes[1],boxes[2]},extent={boxes[3],boxes[4],boxes[5]};
    unsigned char keep=!empty(p,extent);
    dirty|=(mask[i]!=keep);mask[i]=keep;inside+=keep;
   }
   return (dirty<<24)|inside;
  }
  for(int i=0;i<n;i++,boxes+=6){
    Vec p={boxes[0],boxes[1],boxes[2]},extent={boxes[3],boxes[4],boxes[5]};
    F x=max(.0f,absf(p.x-ex)-extent.x);
    F y=max(.0f,absf(p.y-ey)-extent.y);
    F z=max(.0f,absf(p.z-ez)-extent.z);
    unsigned char keep=x*x+y*y+z*z<square&&!empty(p,extent);
    dirty|=(mask[i]!=keep);
    mask[i]=keep;
    inside+=keep;
  }
  return (dirty<<24)|inside;
}

// The interior camera has finished culling furniture. A fully opaque cell
// in that camera now masks the entire, independent outdoor depth interval.
void exterior(void){valid=0;
 for(int i=0;i<Height*Width;++i)if(screen[i]<9.e5f)screen[i]=0.f;
}

F* transfer(void){return screen;}

// Preserve instance order and every attribute. 64 bytes, including the
// projected atlas envelope. Never write into the lighting or survey buffers.
typedef struct {unsigned payload[16];} Record;
int gather(Record* src,Record* dst,unsigned short* keys,unsigned char* visible,int n){
 int next=0;
 for(int i=0;i<n;i++)if(visible[keys[i]]){
   __builtin_memcpy(dst+next,src+i,sizeof(Record));next++;
 }
 return next;
}
