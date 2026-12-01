import {polygonArea} from "./hydrology.ts";
export function outlineIsValid(points:number[][]){
 if(points.length<3||points.some(p=>p.length!==2||p.some(v=>!Number.isFinite(v)))||polygonArea(points)<1)return false;
 const cross=(a:number[],b:number[],c:number[])=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const within=(p:number[],a:number[],b:number[])=>p[0]>=Math.min(a[0],b[0])-1e-8&&p[0]<=Math.max(a[0],b[0])+1e-8&&p[1]>=Math.min(a[1],b[1])-1e-8&&p[1]<=Math.max(a[1],b[1])+1e-8;
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length];if(Math.hypot(a[0]-b[0],a[1]-b[1])<1)return false;
  for(let j=i+1;j<points.length;j++){
   if(j===i+1||(i===0&&j===points.length-1))continue;
   const c=points[j],d=points[(j+1)%points.length],abC=cross(a,b,c),abD=cross(a,b,d),cdA=cross(c,d,a),cdB=cross(c,d,b);
   if(abC*abD<0&&cdA*cdB<0)return false;
   if((Math.abs(abC)<1e-8&&within(c,a,b))||(Math.abs(abD)<1e-8&&within(d,a,b))||(Math.abs(cdA)<1e-8&&within(a,c,d))||(Math.abs(cdB)<1e-8&&within(b,c,d)))return false;
  }
 }
 return true;
}
export function calibratedArea(points:number[][],scalePoints:number[][],metres:number){
 if(!outlineIsValid(points)||scalePoints.length!==2||!Number.isFinite(metres)||metres<=0)return null;
 const distance=Math.hypot(scalePoints[1][0]-scalePoints[0][0],scalePoints[1][1]-scalePoints[0][1]);
 return distance>1?polygonArea(points)*(metres/distance)**2:null;
}
