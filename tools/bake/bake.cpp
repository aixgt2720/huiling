// Offline visibility, diffuse irradiance atlas and moving-object light probes.
// C++17, no platform libraries. Run in the directory containing chart.txt / triangles.bin.
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <thread>
#include <vector>
using namespace std;
struct V {
 float x=0,y=0,z=0;
 V(){} V(float a,float b,float c):x(a),y(b),z(c){}
 float& operator[](int a){return (&x)[a];}
 float operator[](int a)const{return (&x)[a];}
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(float b)const{return {x*b,y*b,z*b};}
 V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
 V operator/(float b)const{return *this*(1/b);}
 V& operator+=(V b){x+=b.x;y+=b.y;z+=b.z;return *this;}
 V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 float len2()const{return dot(*this);}
 V unit()const{return *this/sqrtf(max(len2(),1e-27f));}
};
static V vmin(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
static V vmax(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
istream& operator>>(istream&i,V&v){return i>>v.x>>v.y>>v.z;}
struct Bounds{
 V lo{1e9f,1e9f,1e9f},hi{-1e9f,-1e9f,-1e9f};
 void add(V v){lo=vmin(lo,v);hi=vmax(hi,v);}
 void add(const Bounds& b){lo=vmin(lo,b.lo);hi=vmax(hi,b.hi);}
 float area()const{V d=hi-lo;return max(0.f,d.x*d.y+d.z*(d.x+d.y));}
 inline bool hit(V p,V inv,float d)const{
   V a=(lo-p)*inv,b=(hi-p)*inv,mn=vmin(a,b),mx=vmax(a,b);
   return max(max(0.f,mn.z),max(mn.x,mn.y))<=min(min(d,mx.z),min(mx.x,mx.y));
 }
};
struct Triangle{V a,e1,e2;
 inline bool hit(V p,V dir,float d)const{
    V h=dir.cross(e2);
    float det=h.dot(e1); if(fabsf(det)<.00000001f)return false;
    float inv=1/det; V s=p-a;
    float u=inv*s.dot(h);if(u<0.f||u>1.f)return false;
    V q=s.cross(e1);
    float v=inv*q.dot(dir);if(v<0.f||v+u>1.f)return false;
    float dist=inv*q.dot(e2);return dist>.0015f&&dist<d;
 }
};
struct Input{Bounds b;V c;Triangle tri;};
struct Node{Bounds b;int left=0,right=0,axis=0;};
struct Slice{Bounds b;int count=0;};
class BVH{
 vector<Node> nodes;
 vector<Triangle> tris;
 int node(vector<Input>&m,int left,int right,int depth){
   int id=nodes.size();nodes.push_back({});
   Bounds b,cen;
   for(int i=left;i<right;i++){b.add(m[i].b);cen.add(m[i].c);}
   nodes[id].b=b;
   auto leaf=[&](){nodes[id].left=-left-1;nodes[id].right=right;return id;};
   if(right-left<=6||depth>48)return leaf();
   constexpr int N=12;
   float best=b.area()*float(right-left)*.99f,split=0;
   int axis=-1;
   for(int a=0;a<3;a++){
      float lo=cen.lo[a],r=cen.hi[a]-lo;
      if(r<.00001f)continue;
      float scale=(N-.0005f)/r;
      Slice s[N];
      for(int i=left;i<right;i++){
        auto& h=s[std::clamp(int((m[i].c[a]-lo)*scale),0,N-1)];
        h.b.add(m[i].b);h.count++;
      }
      float lsum[N]={};int n=0;Bounds part;
      for(int i=0;i<N-1;i++){part.add(s[i].b);n+=s[i].count;lsum[i]=n?part.area()*n:0;}
      n=0;part=Bounds();
      for(int i=N-1;i>0;i--){
         n+=s[i].count;part.add(s[i].b);
         float cost=lsum[i-1]+(n?part.area()*n:0);
         if(cost<best){best=cost;split=lo+i/scale;axis=a;}
      }
   }
   if(axis<0)return leaf();
   int mid=partition(m.begin()+left,m.begin()+right,[&](const Input&i){return i.c[axis]<split;})-m.begin();
   if(mid==left||mid==right)return leaf();
   nodes[id].axis=axis;
   int a=node(m,left,mid,depth+1),d=node(m,mid,right,depth+1);
   nodes[id].left=a;nodes[id].right=d;return id;
 }
public:
 BVH(){
    ifstream in("triangles.bin",ios::binary);
    vector<Input>raw;raw.reserve(1400000);
    V a[3];
    while(in.read((char*)a,sizeof(a))){
      Input t;
      t.b.add(a[0]);t.b.add(a[1]);t.b.add(a[2]);
      t.tri={a[0],a[1]-a[0],a[2]-a[0]};t.c=(t.b.hi+t.b.lo)*.5f;
      if(t.tri.e1.cross(t.tri.e2).len2()<1e-11)continue;
      raw.push_back(t);
    }
    if(raw.size()<1000)throw runtime_error("No triangles");
    nodes.reserve(760000);node(raw,0,raw.size(),0);tris.reserve(raw.size());
    for(auto&t:raw)tris.push_back(t.tri);
    cerr<<"BVH "<<nodes.size()<<" nodes, "<<tris.size()<<" triangles\n";
 }
 inline bool occluded(V p,V dir,float maxD)const{
    auto invF=[](float a){return 1/(fabsf(a)<1e-12f?1e-12f:a);};
    V inv{invF(dir.x),invF(dir.y),invF(dir.z)};
    int q[80];q[0]=0;int end=1;
    do{
       const Node&n=nodes[q[--end]];
       if(!n.b.hit(p,inv,maxD))continue;
       if(n.left<0){
          for(int i=-1-n.left;i<n.right;i++)if(tris[i].hit(p,dir,maxD))return true;
       }else if(dir[n.axis]>0){q[end++]=n.right;q[end++]=n.left;}
       else{q[end++]=n.left;q[end++]=n.right;}
    }while(end);
    return false;
 }
};
struct Chart{int x,y,w,h;V p,dx,dy;};
struct Lamp{V p,c;float r,s,down;};
struct RNG{
 unsigned state;
 float r(){
   state^=state<<13;state^=state>>17;state^=state<<5;
   return (state>>8)*(1.f/16777216.f);
 }
 V point(){return {r()-.5f,r()-.5f,r()-.5f};}
};
struct Row{int i,j;};
const int GX=60,GZ=20,GY=5;
vector<int> nearLights[GY*GX*GZ];
inline int grid(V p){int x=clamp(int((p.x+60)*.5f),0,GX-1),y=clamp(int((p.y+1)*.5f),0,GY-1),z=clamp(int((p.z+20)*.5f),0,GZ-1);return (y*GZ+z)*GX+x;}
vector<Lamp> lamps;
int quality=1;
const V sky{.023f,.038f,.045f};
V shade(const BVH&b,V p,V n,bool volume,uint32_t key){
  RNG rng{key*89113u+1312777u};
  const V origin=p+n*.007f;
  float ambient=0;
  if(!volume){
     int count=quality*8;
     V a=(fabsf(n.x)<.68f?n.cross({1,0,0}):n.cross({0,0,1})).unit();
     V c=n.cross(a);
     float angle=rng.r()*6.2832f;
     for(int i=0;i<count;i++){
       float u=(i+rng.r())/count,r=sqrtf(u);
       angle+=2.39996323f;
       V dir=n*sqrtf(1-u)+(a*cosf(angle)+c*sinf(angle))*r;
       float len=.115f+powf(rng.r(),1.42f)*1.25f;
       if(!b.occluded(origin,dir,len))ambient+=1;
     }
     ambient=.19f+.81f*powf(ambient/count,1.49f);
  }else ambient=.84f;
  V raw=sky*ambient;
  for(int id:nearLights[grid(p)]){
    const Lamp&l=lamps[id];
    V d=l.p-origin;float d2=d.len2();
    if(d2>l.r*l.r)continue;
    float distance=sqrtf(d2+1e-8f);d=d/distance;
    float fade=max(0.f,1-d2/(l.r*l.r));fade=fade*fade*(3-2*fade);
    float inFall=l.down<-.5f?clamp(.22f+.94f*d.y,.065f,1.f):1.f;
    float v=fade*inFall/(d2+.24f);
    float lam=volume?.635f:max(0.f,d.dot(n));
    float bounce=(.043f+.027f*max(0.f,d.y))/(.8f+d2)*fade;
    raw+=l.c*(ambient*bounce);
    if(lam<.0001f)continue;
    int ns=volume?max(1,quality):quality*(l.s<.115f?2:4);
    int visible=0;
    for(int i=0;i<ns;i++){
       V ray=l.p+rng.point()*(l.s*1.49f)-origin;
       float len=sqrtf(ray.len2()+.000001f);
       if(!b.occluded(origin,ray/len,len-.015f))visible++;
    }
    float trans=float(visible)/ns;
    raw+=l.c*(lam*v*trans*(.71f+.29f*ambient));
  }
  return raw;
}
template<class F>void parallel(int n,F f){
  atomic<int> next{0};vector<thread> p;
  for(int i=0;i<min(7,max(2,(int)thread::hardware_concurrency()-2));i++)
    p.emplace_back([&](){for(;;){int k=next++;if(k>=n)return;f(k);}});
  for(auto&t:p)t.join();
}
void save(const string&stem,vector<V>&buf,int w,int h){
  ofstream o(stem+".ppm",ios::binary);o<<"P6\n"<<w<<" "<<h<<"\n255\n";
  auto comp=[](float a){return (uint8_t)clamp(int(cbrtf(max(0.f,a)*.125f)*255+.5),0,255);};
  for(auto&v:buf){uint8_t c[]={comp(v.x),comp(v.y),comp(v.z)};o.write((char*)c,3);}
}
int main(int argc,char**argv){
  auto start=chrono::steady_clock::now();
  auto seconds=[&](){return chrono::duration<double>(chrono::steady_clock::now()-start).count();};
  if(argc>1)quality=clamp(atoi(argv[1]),1,8);
  BVH bvh;
  int width,height,nCharts,nLights;
  ifstream in("chart.txt");in>>width>>height>>nCharts>>nLights;
  vector<Chart> charts(nCharts);
  vector<Row>rows;
  for(int i=0;i<nCharts;i++){
     auto &c=charts[i];
     in>>c.x>>c.y>>c.w>>c.h>>c.p>>c.dx>>c.dy;
     for(int y=0;y<c.h;y++)rows.push_back({i,y});
  }
  lamps.resize(nLights);
  for(auto&l:lamps)in>>l.p>>l.c>>l.r>>l.s>>l.down;
  for(int i=0;i<nLights;i++)for(int x=0;x<GX;x++)for(int y=0;y<GY;y++)for(int z=0;z<GZ;z++){
     V v{2.f*x-59,2.f*y,2.f*z-19};auto&l=lamps[i];
     if((l.p-v).len2()<(l.r+1.78f)*(l.r+1.78f))nearLights[grid(v)].push_back(i);
  }
  cerr<<seconds()<<"s. Atlas "<<width<<" x "<<height<<", quality "<<quality<<"\n";
  vector<V> map(width*height);
  atomic<int> lines{0};
  parallel(rows.size(),[&](int j){
     const Row row=rows[j];
     const Chart&c=charts[row.i];
     auto normal=c.dy.cross(c.dx).unit();
     int y=row.j;
     for(int x=0;x<c.w;x++){
        int k=(c.y+y)*width+c.x+x;
        auto p=c.p+c.dx*((x+.09f)/(c.w-.82f))+c.dy*((y+.09f)/(c.h-.82f));
        map[k]=shade(bvh,p,normal,false,k);
     }
     if(++lines%5000==0)cerr<<lines<<"/"<<rows.size()<<" in "<<seconds()<<"s\n";
  });
  for(const auto&c:charts){
    for(int x=-3;x<c.w+3;x++)for(int y=-3;y<c.h+3;y++){
       if(x>=0&&x<c.w&&y>=0&&y<c.h)continue;
       map[(c.y+y)*width+c.x+x]=map[(c.y+clamp(y,0,c.h-1))*width+c.x+clamp(x,0,c.w-1)];
    }
  }
  // Edge-preserving denoise; isolate the packed faces with a border.
  vector<V> tmp(width*height);
  for(int axis=0;axis<2;axis++){
    const int d=axis?width:1;
    parallel(height-4,[&](int row){
       const int y=row+2;
       for(int x=2;x<width-2;x++){
         int k=y*width+x;const V center=map[k];
         float threshold=.003f+.22f*center.len2(),wt=1;
         V sum=center;
         for(int i:{-2,-1,1,2}){
           const V q=map[k+d*i];
           float w=(abs(i)==2?.195f:.693f)*threshold/(threshold+(center-q).len2());
           sum+=q*w;wt+=w;
         }
         tmp[k]=sum/wt;
       }
    });
    map.swap(tmp);
  }
  save("light",map,width,height);
  cerr<<seconds()<<"s. Sampling volume\n";
  constexpr int X=580,Y=40,Z=180,W=X*5,H=Z*8;
  vector<V> volume(W*H);
  parallel(H,[&](int j){
    for(int i=0;i<W;i++){
      int x=i%X,y=(i/X)+(j/Z)*5,z=j%Z;
      V p{x*.2f-57.9f,y*.2f-.1f,z*.2f-17.9f};
      volume[j*W+i]=shade(bvh,p,V(),true,j*W+i);
    }
  });
  save("volume",volume,W,H);
  cerr<<"Finished in "<<seconds()<<"s\n";
}
