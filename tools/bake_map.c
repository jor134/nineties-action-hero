// the ray tracer of tools/bake_map.py. trace(): for each point the light its surroundings leave it, as a colour 0..1:
// nearby surfaces shade it (short and long reach) and tint it with their own colour, open sky lights it, glowing things add theirs
#include <stdlib.h>
#include <math.h>
#include <omp.h>
typedef struct{float x,y,z;}V;static inline V v(float x,float y,float z){V r={x,y,z};return r;}static inline V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);}static inline V sub(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);}static inline V mul(V a,float s){return v(a.x*s,a.y*s,a.z*s);}static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}static inline V crs(V a,V b){return v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}static inline V nrm(V a){return mul(a,1/(sqrtf(dot(a,a))+1e-20f));}
typedef struct{V a,e1,e2;int id;}T;typedef struct{float lo[3],hi[3];int l,s,c;}N;   // l: left child (right is l+1); leaf: c>0
static T*tr;static N*nd;static int nn,nt;static const float*COL,*EM;static float*cen,*FN;static int*ord;
static int part(int s,int c,int ax,float m){int i=s,j=s+c-1;while(i<=j){if(cen[ord[i]*3+ax]<m)i++;else{int t=ord[i];ord[i]=ord[j];ord[j]=t;j--;}}return i-s;}
static void bounds(int me,int s,int c,const float*P){for(int k=0;k<3;k++){nd[me].lo[k]=1e9;nd[me].hi[k]=-1e9;}for(int i=s;i<s+c;i++)for(int q=0;q<3;q++)for(int k=0;k<3;k++){float f=P[ord[i]*9+q*3+k];if(f<nd[me].lo[k])nd[me].lo[k]=f;if(f>nd[me].hi[k])nd[me].hi[k]=f;}}
static void split(int me,int s,int c,const float*P,int dep){nd[me].s=s;nd[me].c=c;nd[me].l=-1;if(c<=4||dep>50)return;
 float lo[3]={1e9,1e9,1e9},hi[3]={-1e9,-1e9,-1e9};for(int i=s;i<s+c;i++)for(int k=0;k<3;k++){float f=cen[ord[i]*3+k];if(f<lo[k])lo[k]=f;if(f>hi[k])hi[k]=f;}
 float best=1e30;int ba=-1;float bm=0;for(int ax=0;ax<3;ax++){float w=hi[ax]-lo[ax];if(w<1e-5f)continue;enum{B=12};int n[B]={0};float bl[B][3],bh[B][3];for(int b=0;b<B;b++)for(int k=0;k<3;k++){bl[b][k]=1e9;bh[b][k]=-1e9;}
  for(int i=s;i<s+c;i++){int b=(int)((cen[ord[i]*3+ax]-lo[ax])/w*B);if(b>=B)b=B-1;n[b]++;for(int q=0;q<3;q++)for(int k=0;k<3;k++){float f=P[ord[i]*9+q*3+k];if(f<bl[b][k])bl[b][k]=f;if(f>bh[b][k])bh[b][k]=f;}}
  for(int m=1;m<B;m++){float A=0;for(int sd=0;sd<2;sd++){float l[3]={1e9,1e9,1e9},h[3]={-1e9,-1e9,-1e9};int cn=0;for(int b=sd?m:0;b<(sd?B:m);b++){cn+=n[b];for(int k=0;k<3;k++){l[k]=fminf(l[k],bl[b][k]);h[k]=fmaxf(h[k],bh[b][k]);}}if(cn){float x=h[0]-l[0],y=h[1]-l[1],z=h[2]-l[2];A+=cn*(x*y+y*z+z*x);}else A+=1e20f;}if(A<best){best=A;ba=ax;bm=lo[ax]+w*m/B;}}}
 if(ba<0)return;int k=part(s,c,ba,bm);if(k==0||k==c)return;int l=nn;nn+=2;nd[me].l=l;nd[me].c=0;bounds(l,s,k,P);bounds(l+1,s+k,c-k,P);split(l,s,k,P,dep+1);split(l+1,s+k,c-k,P,dep+1);}
void build(int n,const float*P,const float*col,const float*em){nt=n;COL=col;EM=em;free(tr);free(nd);free(cen);free(ord);tr=malloc(sizeof(T)*n);nd=malloc(sizeof(N)*(2*n+2));cen=malloc(12*n);ord=malloc(4*n);for(int i=0;i<n;i++){ord[i]=i;for(int k=0;k<3;k++)cen[i*3+k]=(P[i*9+k]+P[i*9+3+k]+P[i*9+6+k])/3;}nn=1;bounds(0,0,n,P);split(0,0,n,P,0);
 free(FN);FN=malloc(12*n);for(int i=0;i<n;i++){const float*p=P+i*9;V a=v(p[0],p[1],p[2]),q=nrm(crs(sub(v(p[3],p[4],p[5]),a),sub(v(p[6],p[7],p[8]),a)));FN[i*3]=q.x;FN[i*3+1]=q.y;FN[i*3+2]=q.z;}
 for(int i=0;i<n;i++){const float*p=P+ord[i]*9;V a=v(p[0],p[1],p[2]);T t={a,sub(v(p[3],p[4],p[5]),a),sub(v(p[6],p[7],p[8]),a),ord[i]};tr[i]=t;}}
static int FRONT;   // look(): only faces seen from their front
static int hit(V o,V d,float mx,float*tt,int*back){float inv[3]={1/(fabsf(d.x)<1e-9f?1e-9f:d.x),1/(fabsf(d.y)<1e-9f?1e-9f:d.y),1/(fabsf(d.z)<1e-9f?1e-9f:d.z)},oo[3]={o.x,o.y,o.z};int st[128],sp=0,best=-1;st[sp++]=0;
 while(sp){N*q=&nd[st[--sp]];float t0=0,t1=mx;for(int k=0;k<3;k++){float a=(q->lo[k]-oo[k])*inv[k],b=(q->hi[k]-oo[k])*inv[k];t0=fmaxf(t0,fminf(a,b));t1=fminf(t1,fmaxf(a,b));}if(t1<t0-1e-4f)continue;if(!q->c){int l=q->l;N*A=&nd[l];float c0=0,c1=0;float dd[3]={d.x,d.y,d.z};for(int k=0;k<3;k++){c0+=(A[0].lo[k]+A[0].hi[k])*dd[k];c1+=(A[1].lo[k]+A[1].hi[k])*dd[k];}if(c0<c1){st[sp++]=l+1;st[sp++]=l;}else{st[sp++]=l;st[sp++]=l+1;}continue;}
  for(int k=q->s;k<q->s+q->c;k++){T*t=&tr[k];V p=crs(d,t->e2);float det=dot(t->e1,p);if(fabsf(det)<1e-12f)continue;float iv=1/det;V s=sub(o,t->a);float u=dot(s,p)*iv;if(u<0||u>1)continue;V w=crs(s,t->e1);float vv=dot(d,w)*iv;if(vv<0||u+vv>1)continue;float x=dot(t->e2,w)*iv;if(x>1e-3f&&x<mx&&!(FRONT&&det<0)){mx=x;best=t->id;*back=det<0;}}}*tt=mx;return best;}
static inline float rnd(unsigned*s){*s^=*s<<13;*s^=*s>>17;*s^=*s<<5;return(*s>>8)*(1.f/16777216);}
static inline float sm(float t){return t<=0?0:t>=1?1:t*t*(3-2*t);}
static V SUN;void sun(float x,float y,float z){SUN=nrm(v(x,y,z));}   // towards the sun
// near, far: how far surfaces shade; indoor: how much darker a place no sky reaches is; out: r g b, and the share of rays that hit a back within 30 cm
void trace(int n,const float*P,const float*Nr,int rays,float nearR,float farR,float indoor,float*out){int g=(int)sqrtf(rays);
 #pragma omp parallel for schedule(dynamic,256)
 for(int i=0;i<n;i++){V p=v(P[i*3],P[i*3+1],P[i*3+2]),nr=nrm(v(Nr[i*3],Nr[i*3+1],Nr[i*3+2]));unsigned s=(i+1)*2654435761u;if(!s)s=1;for(int k=0;k<4;k++)rnd(&s);V t=fabsf(nr.x)>.5f?v(0,1,0):v(1,0,0),b=nrm(crs(nr,t));t=crs(b,nr);float r0=0,g0=0,b0=0,sky=0,day=0;int hits=0;float in4=0,dn=0,er=0,eg=0,eb=0;int bad=0;p=add(p,mul(nr,.025f));
  for(int k=0;k<g*g;k++){float u=(k%g+rnd(&s))/g,w=(k/g+rnd(&s))/g,a=6.2831853f*u,r=sqrtf(w);V d=nrm(add(add(mul(t,r*cosf(a)),mul(b,r*sinf(a))),mul(nr,sqrtf(1-w)+.01f)));float x;int bk=0,h=hit(p,d,120,&x,&bk);
   if(h<0){r0++;g0++;b0++;if(d.y>-.05f){sky++;day++;}continue;}hits++;if(bk&&x<.3f)bad++;float q=.6f*sm(x/nearR)+.4f*sm(x/farR);const float*c=COL+h*3,*e=EM+h*3;float lit=.62f*(1-q);r0+=q+c[0]*lit;g0+=q+c[1]*lit;b0+=q+c[2]*lit;float f=1/(1+x*x/60);er+=e[0]*f;eg+=e[1]*f;eb+=e[2]*f;
   // daylight coming in: follow the ray off up to three more surfaces to the sky, and off patches the sun shines on
   if(indoor>0&&(k&3)==(i&3)){dn++;V o=p,D=d;float X=x,th=1;int H=h;for(int bn=0;bn<3;bn++){T*t0=0;(void)t0;V N0=v(FN[H*3],FN[H*3+1],FN[H*3+2]);if(dot(N0,D)>0)N0=mul(N0,-1);const float*c2=COL+H*3;th*=fminf(.75f,.3f+.6f*(c2[0]+c2[1]+c2[2])/3);o=add(add(o,mul(D,X)),mul(N0,.01f));float y;int q2;float cs=dot(N0,SUN);if(cs>0&&hit(o,SUN,200,&y,&q2)<0)in4+=th*cs*2.2f;float a2=6.2831853f*rnd(&s),w2=rnd(&s),r2=sqrtf(w2);V t2=fabsf(N0.x)>.5f?v(0,1,0):v(1,0,0),b2=nrm(crs(N0,t2));t2=crs(b2,N0);D=nrm(add(add(mul(t2,r2*cosf(a2)),mul(b2,r2*sinf(a2))),mul(N0,sqrtf(1-w2)+.01f)));H=hit(o,D,120,&X,&q2);if(H<0){if(D.y>-.05f)in4+=th;break;}}}}
  float m=1.f/(g*g);(void)sky;day=(day+(dn?in4/dn*hits:0))*m;float k=sqrtf(fminf(1,day*2.4f)),in=1-indoor*(1-k);out[i*4]=r0*m*in+er*m*1.6f;out[i*4+1]=g0*m*in+eg*m*1.6f;out[i*4+2]=b0*m*in+eb*m*1.6f;out[i*4+3]=bad*m;}}
// what a line of sight from P along D meets first: out = distance, 1 if it is the back of a face (drawn from the other side only: you see
// through it; a face drawn on both sides, two at one place, is not one)
void look(int n,const float*P,const float*D,float*out,int*id){float*t2=malloc(4*n);
 for(FRONT=1;FRONT>=0;FRONT--){
 #pragma omp parallel for schedule(dynamic,1024)
 for(int i=0;i<n;i++){float t=999;int bk=0;int h=hit(v(P[i*3],P[i*3+1],P[i*3+2]),v(D[i*3],D[i*3+1],D[i*3+2]),200,&t,&bk);if(FRONT)t2[i]=h<0?999:t;else{id[i]=h;out[i*2]=t;out[i*2+1]=bk&&t2[i]>t+.012f;}}}
 FRONT=0;free(t2);}
