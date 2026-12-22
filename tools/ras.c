// z-buffer renderer: verts (n*3 xyz, 2 uv) floats, tri material ids, textures atlas list. perspective or ortho
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <float.h>
void ras(const float*P,const float*UV,const int*mat,int nt,const unsigned char**tex,const int*tw,const int*th,const int*alpha,const float*eye,const float*R,const float*U,const float*F,float fl,int ortho,int W,int H,unsigned char*img,float*zb,int*idb,int shade){
 for(int t=0;t<nt;t++){float sx[3],sy[3],z[3];int ok=1;const float*p=P+9*t;
  for(int k=0;k<3;k++){float d[3]={p[3*k]-eye[0],p[3*k+1]-eye[1],p[3*k+2]-eye[2]};z[k]=d[0]*F[0]+d[1]*F[1]+d[2]*F[2];float r=d[0]*R[0]+d[1]*R[1]+d[2]*R[2],u=d[0]*U[0]+d[1]*U[1]+d[2]*U[2];if(!ortho&&z[k]<0.1f){ok=0;break;}float s=ortho?fl:fl/z[k];sx[k]=W*.5f+r*s;sy[k]=H*.5f-u*s;}
  if(!ok)continue;float x0=fminf(sx[0],fminf(sx[1],sx[2])),x1=fmaxf(sx[0],fmaxf(sx[1],sx[2])),y0=fminf(sy[0],fminf(sy[1],sy[2])),y1=fmaxf(sy[0],fmaxf(sy[1],sy[2]));
  if(x1<0||y1<0||x0>W||y0>H)continue;int ix0=x0<0?0:(int)x0,ix1=x1>W-1?W-1:(int)x1,iy0=y0<0?0:(int)y0,iy1=y1>H-1?H-1:(int)y1;
  float D=(sy[1]-sy[2])*(sx[0]-sx[2])+(sx[2]-sx[1])*(sy[0]-sy[2]);if(fabsf(D)<1e-9f)continue;
  float e1[3],e2[3],n[3];for(int k=0;k<3;k++){e1[k]=p[3+k]-p[k];e2[k]=p[6+k]-p[k];}n[0]=e1[1]*e2[2]-e1[2]*e2[1];n[1]=e1[2]*e2[0]-e1[0]*e2[2];n[2]=e1[0]*e2[1]-e1[1]*e2[0];float l=sqrtf(n[0]*n[0]+n[1]*n[1]+n[2]*n[2])+1e-12f;float sh=shade?.45f+.55f*fabsf((n[0]*.35f+n[1]*.8f+n[2]*.48f)/l):1;
  int m=mat[t];const float*uv=UV+6*t;
  for(int y=iy0;y<=iy1;y++)for(int x=ix0;x<=ix1;x++){float gx=x+.5f,gy=y+.5f;float a=((sy[1]-sy[2])*(gx-sx[2])+(sx[2]-sx[1])*(gy-sy[2]))/D,b=((sy[2]-sy[0])*(gx-sx[2])+(sx[0]-sx[2])*(gy-sy[2]))/D,c=1-a-b;if(a<0||b<0||c<0)continue;
   float zz=ortho?a*z[0]+b*z[1]+c*z[2]:1/(a/z[0]+b/z[1]+c/z[2]);int i=y*W+x;if(zz>=zb[i])continue;
   float u,v;if(ortho){u=a*uv[0]+b*uv[2]+c*uv[4];v=a*uv[1]+b*uv[3]+c*uv[5];}else{u=(a*uv[0]/z[0]+b*uv[2]/z[1]+c*uv[4]/z[2])*zz;v=(a*uv[1]/z[0]+b*uv[3]/z[1]+c*uv[5]/z[2])*zz;}
   u-=floorf(u);v-=floorf(v);int tx=(int)(u*tw[m])%tw[m],ty=(int)(v*th[m])%th[m];const unsigned char*q=tex[m]+4*(ty*tw[m]+tx);if(alpha[m]&&q[3]<110)continue;
   zb[i]=zz;if(idb)idb[i]=t;if(img)for(int k=0;k<3;k++)img[3*i+k]=(unsigned char)(q[k]*sh);}}}
