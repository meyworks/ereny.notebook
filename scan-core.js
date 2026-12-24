// Pure document geometry and tone processing. All processing is local.
(function(root){
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const area=p=>p.reduce((s,a,i)=>{let b=p[(i+1)%p.length];return s+a.x*b.y-b.x*a.y},0)/2;
function hull(p){
 p=p.sort((a,b)=>a.x-b.x||a.y-b.y);let l=[],u=[];
 for(let a of p){while(l.length>1&&cross(l[l.length-2],l[l.length-1],a)<=0)l.pop();l.push(a)}
 for(let a of p.slice().reverse()){while(u.length>1&&cross(u[u.length-2],u[u.length-1],a)<=0)u.pop();u.push(a)}
 return l.slice(0,-1).concat(u.slice(0,-1))
}
function detect(rgba,w,h){
 const n=w*h,g=new Uint8Array(n),hist=new Uint32Array(256);let sum=0;
 for(let i=0;i<n;i++){let v=(rgba[4*i]*.299+rgba[4*i+1]*.587+rgba[4*i+2]*.114)|0;g[i]=v;hist[v]++;sum+=v}
 let best=-1,t=0,s=0,c=0;
 for(let i=0;i<256;i++){c+=hist[i];s+=i*hist[i];if(!c||c===n)continue;let v=c*(n-c)*(s/c-(sum-s)/(n-c))**2;if(v>best){best=v;t=i}}
 if(best<0)return null;
 const seen=new Uint8Array(n),queue=new Int32Array(n);let winner=[],largest=0;
 for(let i=0;i<n;i++){
 if(seen[i]||g[i]<=t)continue;let head=0,tail=1;queue[0]=i;seen[i]=1;let edges=[];
 while(head<tail){let k=queue[head++],x=k%w,y=(k/w)|0,edge=false;for(let j of [x>0?k-1:-1,x<w-1?k+1:-1,y>0?k-w:-1,y<h-1?k+w:-1]){if(j<0||g[j]<=t){edge=true;continue}if(!seen[j]){seen[j]=1;queue[tail++]=j}}if(edge)edges.push({x,y})}
 if(tail>largest){largest=tail;winner=edges}
 }
 if(largest<n*.13||largest>n*.96||winner.length<4)return null;
 let p=hull(winner);if(p.length<4)return null;let initial=area(p);
 while(p.length>4){let j=0,v=Infinity;for(let i=0;i<p.length;i++){let a=Math.abs(cross(p[(i+p.length-1)%p.length],p[i],p[(i+1)%p.length]));if(a<v){v=a;j=i}}p.splice(j,1)}
 if(area(p)<n*.14||area(p)<initial*.78||largest<area(p)*.67)return null;
 let start=p.reduce((j,a,i)=>a.x+a.y<p[j].x+p[j].y?i:j,0);
 p=p.slice(start).concat(p.slice(0,start));return p.map(a=>({x:a.x/(w-1),y:a.y/(h-1)}))
}
function valid(p){return p.length===4&&area(p)>.007&&p.every((a,i)=>cross(a,p[(i+1)%4],p[(i+2)%4])>0.0005)}
function transform(p){
 const [a,b,c,d]=p,dx1=b.x-c.x,dx2=d.x-c.x,dx3=a.x-b.x+c.x-d.x,dy1=b.y-c.y,dy2=d.y-c.y,dy3=a.y-b.y+c.y-d.y;
 let det=dx1*dy2-dx2*dy1;if(Math.abs(det)<1e-12)throw Error('Invalid corners');
 let g=(dx3*dy2-dx2*dy3)/det,h=(dx1*dy3-dx3*dy1)/det;
 return (u,v)=>{let z=g*u+h*v+1;return {x:((b.x-a.x+g*b.x)*u+(d.x-a.x+h*d.x)*v+a.x)/z,y:((b.y-a.y+g*b.y)*u+(d.y-a.y+h*d.y)*v+a.y)/z}}
}
function rectify(src,w,h,points,max=2000){
 if(!valid(points))throw Error('Adjust the four corners first.');
 const p=points.map(a=>({x:a.x*(w-1),y:a.y*(h-1)})),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 let W=Math.max(dist(p[0],p[1]),dist(p[3],p[2])),H=Math.max(dist(p[0],p[3]),dist(p[1],p[2])),k=Math.min(1,max/Math.max(W,H));W=Math.max(2,Math.round(W*k));H=Math.max(2,Math.round(H*k));
 const out=new Uint8ClampedArray(W*H*4),map=transform(p);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let q=map(x/(W-1),y/(H-1)),sx=Math.max(0,Math.min(w-1,q.x)),sy=Math.max(0,Math.min(h-1,q.y)),ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy,i=(y*W+x)*4;
 let a=(iy*w+ix)*4,b=(iy*w+Math.min(ix+1,w-1))*4,c=(Math.min(iy+1,h-1)*w+ix)*4,d=(Math.min(iy+1,h-1)*w+Math.min(ix+1,w-1))*4;
 for(let j=0;j<3;j++)out[i+j]=(src[a+j]*(1-fx)+src[b+j]*fx)*(1-fy)+(src[c+j]*(1-fx)+src[d+j]*fx)*fy;out[i+3]=255}
 return {data:out,width:W,height:H}
}
function tone(src,w,h,mode){
 if(mode==='original')return new Uint8ClampedArray(src);
 const stride=w+1,I=new Float64Array((w+1)*(h+1)),L=new Uint8Array(w*h),out=new Uint8ClampedArray(src.length);
 for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){let k=y*w+x,i=k*4;L[k]=.299*src[i]+.587*src[i+1]+.114*src[i+2];row+=L[k];I[(y+1)*stride+x+1]=I[y*stride+x+1]+row}}
 const r=Math.max(8,Math.round(Math.min(w,h)*.055));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let x0=Math.max(0,x-r),x1=Math.min(w,x+r+1),y0=Math.max(0,y-r),y1=Math.min(h,y+r+1),m=(I[y1*stride+x1]-I[y1*stride+x0]-I[y0*stride+x1]+I[y0*stride+x0])/((x1-x0)*(y1-y0)),i=(y*w+x)*4,l=L[y*w+x];
 if(mode==='bw'){let v=l<Math.min(m*.84,m-13)?0:255;out[i]=out[i+1]=out[i+2]=v}
 else{let ratio=250/Math.max(80,m);for(let j=0;j<3;j++)out[i+j]=Math.max(0,Math.min(255,255-(255-(mode==='gray'?l:src[i+j])*ratio)*1.25))}
 out[i+3]=255}
 return out
}
root.ScanCore={detect,valid,transform,rectify,tone}
})(typeof module!=='undefined'?module.exports:window);
