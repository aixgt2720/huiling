// Small offline short-range visibility baker. Inputs are explicitly
// skinned vertex snapshots, never untrusted files. No dependencies.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>

struct Vec {
  float x,y,z;
  float operator[](int i) const {return i == 0 ? x : (i == 1 ? y : z);}
  Vec operator+(Vec o) const {return {x+o.x,y+o.y,z+o.z};}
  Vec operator-(Vec o) const {return {x-o.x,y-o.y,z-o.z};}
  Vec operator*(float f) const {return {x*f,y*f,z*f};}
};
Vec small(Vec a,Vec b){return {std::min(a.x,b.x),std::min(a.y,b.y),std::min(a.z,b.z)};}
Vec large(Vec a,Vec b){return {std::max(a.x,b.x),std::max(a.y,b.y),std::max(a.z,b.z)};}
float dot(Vec a,Vec b){return a.x*b.x+a.y*b.y+a.z*b.z;}
Vec cross(Vec a,Vec b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
Vec normalized(Vec v){return v*(1.f/std::sqrt(std::max(1.e-20f,dot(v,v))));}

struct Vertex {Vec p,n; float radius;};
struct Triangle {Vec center,a,e1,e2;};
struct Node {Vec lo,hi; int start,end,left,right;};
std::vector<Triangle> triangles;
std::vector<Node> nodes;
int split(int a,int b){
  Vec lo{999,999,999},hi{-999,-999,-999},l=lo,h=hi;
  for(int i=a;i<b;i++){
    const auto& t=triangles[i];
    lo=small(lo,small(t.a,small(t.a+t.e1,t.a+t.e2)));
    hi=large(hi,large(t.a,large(t.a+t.e1,t.a+t.e2)));
    l=small(l,t.center);
    h=large(h,t.center);
  }
  int j=nodes.size();
  nodes.push_back({lo,hi,a,b,-1,-1});
  if(b-a<=5)return j;
  Vec range=h-l;
  int axis=(range.x>range.y?0:1);
  if(range[axis]<range.z)axis=2;
  int mid=(a+b)/2;
  std::nth_element(triangles.begin()+a,triangles.begin()+mid,triangles.begin()+b,
    [axis](const auto& u,const auto& v){return u.center[axis]<v.center[axis];});
  nodes[j].left=split(a,mid);
  nodes[j].right=split(mid,b);
  return j;
}
float trace(Vec o,Vec d,float far){
  int st[64]={0},top=1;
  Vec inv{1.f/d.x,1.f/d.y,1.f/d.z};
  while(top){
    const Node &n=nodes[st[--top]];
    const Vec a=n.lo-o,b=n.hi-o;
    const Vec c{a.x*inv.x,a.y*inv.y,a.z*inv.z},e{b.x*inv.x,b.y*inv.y,b.z*inv.z};
    const auto l=small(c,e),h=large(c,e);
    const float nearT=std::max(std::max(l.x,l.y),std::max(l.z,0.f));
    const float farT=std::min(std::min(h.x,h.y),std::min(h.z,far));
    if(farT<nearT) continue;
    if(n.left>=0){ st[top++]=n.left;st[top++]=n.right; continue; }
    for(int k=n.start;k<n.end;k++){
      const auto& t=triangles[k];
      const Vec q=cross(d,t.e2);
      float det=dot(t.e1,q);
      if(std::fabs(det)<1.e-11f)continue;
      const Vec tvec=o-t.a;
      float invDet=1.f/det;
      float u=dot(tvec,q)*invDet;
      if(u<0.f||u>1.f)continue;
      const Vec r=cross(tvec,t.e1);
      float v=dot(d,r)*invDet;
      if(v<0.f||u+v>1.f)continue;
      float zz=dot(t.e2,r)*invDet;
      if(zz>.0004f&&zz<far)far=zz;
    }
  }
  return far;
}
float ambient(const Vertex& v,Vec N,int rays){
  Vec ox=v.p+N*.00032f;
  Vec tx=normalized(cross(N,(std::abs(N.y)<.91f?Vec{0,1,0}:Vec{1,0,0})));
  Vec ty=cross(N,tx);
  float sum=0;
  for(int i=0;i<rays;i++){
    float q=(i+.5f)/rays;
    float h=std::sqrt(1.f-q),r=std::sqrt(q);
    float phi=2.39996323f*i+.61511f;
    Vec d=N*h+tx*(r*std::cos(phi))+ty*(r*std::sin(phi));
    float hit=trace(ox,d,v.radius);
    float occ=1.f-hit/v.radius;
    sum+=1.f-occ*occ;
  }
  return sum/rays;
}
int main(int argc,char **argv){
  if(argc<3)return 1;
  auto *fp=std::fopen(argv[1],"rb");
  if(!fp)return 2;
  uint32_t header[2];
  if(fread(header,4,2,fp)!=2)return 3;
  unsigned n=header[0],ni=header[1];
  if(!n || !ni || ni%3 || n>1000000 || ni>5000000)return 4;
  std::vector<Vertex> vertices(n);
  std::vector<uint32_t> indices(ni);
  std::vector<float> vis(n);
  if(fread(vertices.data(),sizeof(Vertex),n,fp)!=n||fread(indices.data(),4,ni,fp)!=ni)return 5;
  fclose(fp);
  for(int i=0;i<(int)ni;i+=3){
    Vec a=vertices.at(indices[i]).p,b=vertices.at(indices[i+1]).p,c=vertices.at(indices[i+2]).p;
    triangles.push_back({(a+b+c)*(1.f/3.f),a,b-a,c-a});
  }
  split(0,triangles.size());
  int rays=argc>3?std::atoi(argv[3]):48;
  std::atomic<int> row{0};
  auto worker=[&](){
    for(;;){
      auto j=row.fetch_add(32);
      if(j>=(int)n)break;
      for(int i=j;i<std::min((int)n,j+32);i++){
        auto &v=vertices[i];
        if(dot(v.n,v.n)<1e-8f){vis[i]=.8f;continue;}
        Vec norm=normalized(v.n);
        float k=ambient(v,norm,rays);
        if(k<.59f) k=std::max(k,ambient(v,norm*(-1.f),rays));
        vis[i]=k;
      }
    }
  };
  std::thread threads[3];
  for(auto& x:threads)x=std::thread(worker);
  worker();
  for(auto& x:threads)x.join();
  fp=fopen(argv[2],"wb");if(!fp)return 6;
  if(fwrite(vis.data(),4,n,fp)!=n)return 7;
  fclose(fp);
  return 0;
}
