"use client";
import {useRef,useState} from "react";
import {Upload,Undo2,Check,Ruler,Pencil} from "lucide-react";
import {NumberField} from "./planner-panels";
import {assetPath} from "@/lib/assets";
import {calibratedArea,outlineIsValid} from "@/lib/roof-geometry";

export function RoofMap({area,onArea,expanded=false}:{area:number;onArea:(area:number)=>void;expanded?:boolean}){
 const [source,setSource]=useState(""),[size,setSize]=useState([1000,1000]),[points,setPoints]=useState<number[][]>([[400,274],[602,274],[608,679],[396,679]]),[scale,setScale]=useState<number[][]>([]),[metres,setMetres]=useState(10),[mode,setMode]=useState<"view"|"draw"|"scale"|"edit">("view"),[error,setError]=useState("");
 const file=useRef<HTMLInputElement>(null),svg=useRef<SVGSVGElement>(null),drag=useRef<number|null>(null);
 const measured=source?calibratedArea(points,scale,metres):null;
 const valid=outlineIsValid(points);
 const point=(x:number,y:number)=>{
  const matrix=svg.current?.getScreenCTM();if(!matrix)return [0,0];
  const p=new DOMPoint(x,y).matrixTransform(matrix.inverse());
  return [Math.max(0,Math.min(size[0],p.x)),Math.max(0,Math.min(size[1],p.y))];
 };
 async function upload(event:React.ChangeEvent<HTMLInputElement>){
  const f=event.target.files?.[0];event.target.value="";if(!f)return;
  if(!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>8*1024*1024){setError("Choose a JPG, PNG or WebP under 8 MB.");return;}
  const reader=new FileReader();
  reader.onload=()=>{
   const url=String(reader.result),image=new Image();
   image.onload=()=>{setSource(url);setSize([image.naturalWidth,image.naturalHeight]);setPoints([]);setScale([]);setMode("draw");setError("");};
   image.onerror=()=>setError("This image could not be decoded. Export it as JPG or PNG.");
   image.src=url;
  };reader.onerror=()=>setError("The file could not be read.");reader.readAsDataURL(f);
 }
 return <section className={"glass-panel map-panel accurate-roof "+(expanded?"expanded-map":"")} aria-label="Roof workspace">
 <div className="panel-top"><div><h2>Your roof, measured.</h2><p>Upload a top-down satellite image, trace the roof and set a known distance.</p></div><button className="button secondary" onClick={()=>file.current?.click()}><Upload size={16}/>Upload image</button></div>
 <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} className="sr-only" aria-label="Choose a roof image"/>
 <div className="roof-drawing" style={{aspectRatio:size[0]+"/"+size[1]}}>
 <svg ref={svg} style={{touchAction: mode==="view"?"pan-y":"none"}} viewBox={"0 0 "+size.join(" ")} aria-label="Roof tracing canvas" role="group" onPointerDown={e=>{
  if(drag.current!==null)return;const p=point(e.clientX,e.clientY);
  if(mode==="draw"&&points.length<40)setPoints([...points,p]);
  if(mode==="scale")setScale(scale.length===2?[p]:[...scale,p]);
 }} onPointerMove={e=>{if(drag.current===null)return;const p=point(e.clientX,e.clientY);setPoints(points.map((v,i)=>i===drag.current?p:v));}}
 onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}>
 <image href={source||assetPath("neighborhood.webp")} width={size[0]} height={size[1]} preserveAspectRatio="none"/>
 {points.length>1&&<polygon points={points.map(p=>p.join(",")).join(" ")} fill={valid?"#f3c27826":"#ff967433"} stroke={valid?"#f3c278":"#ff9674"} strokeWidth="2" vectorEffect="non-scaling-stroke"/>}
 {points.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={size[0]*.011} fill="#fff1d5" stroke="#26364a" strokeWidth="2" vectorEffect="non-scaling-stroke" role="button" tabIndex={0} aria-label={"Roof corner "+(i+1)+". Use arrow keys to move."}
 onPointerDown={e=>{if(mode!=="edit")return;e.stopPropagation();drag.current=i;e.currentTarget.setPointerCapture(e.pointerId);}}
 onKeyDown={e=>{const d:Record<string,number[]>={ArrowUp:[0,-2],ArrowDown:[0,2],ArrowLeft:[-2,0],ArrowRight:[2,0]};if(!d[e.key])return;e.preventDefault();setPoints(points.map((p,j)=>i===j?[Math.max(0,Math.min(size[0],p[0]+d[e.key][0])),Math.max(0,Math.min(size[1],p[1]+d[e.key][1]))]:p));}}/>)}
 {scale.length>0&&<><polyline points={scale.map(p=>p.join(",")).join(" ")} fill="none" stroke="#ffe9a4" strokeWidth="3" vectorEffect="non-scaling-stroke"/>{scale.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={size[0]*.008} fill="#ffe9a4"/>)}</>}
 </svg></div>
 <div className="roof-draw-tools">
 <button className="button secondary" onClick={()=>{setMode("draw");setPoints([]);}}><Pencil size={15}/>Trace roof</button>
 <button className="button secondary" disabled={!points.length} onClick={()=>setPoints(points.slice(0,-1))}><Undo2 size={15}/>Undo point</button>
 <button className="button secondary" disabled={points.length<3} onClick={()=>setMode("edit")}>Move corners</button>
 <button className="button secondary" disabled={!source} onClick={()=>{setMode("scale");setScale([]);}}><Ruler size={15}/>Set image scale</button>
 </div>
 <p className="roof-instruction" role="status">{!source?"Sample illustration. Upload your own image to calibrate its scale.":mode==="draw"?"Click around your roof boundary in order. Trace recesses and edges, then choose Move corners.":mode==="scale"?"Click the two ends of a known distance, such as the map scale bar. Enter that distance below.":"Drag a corner or use its arrow keys. Outline and scale stay aligned with the original image."}</p>
 {source&&<div className="roof-calibration"><NumberField label="Scale distance" unit="metres" min={.1} max={10000} step={.1} value={metres} onChange={setMetres}/><div><small>Calibrated roof area</small><strong>{measured===null?"Set outline + scale":measured.toLocaleString("en-IN",{maximumFractionDigits:1})+" m²"}</strong><button className="button primary" disabled={measured===null||measured<1||measured>100000} onClick={()=>{if(measured!==null){onArea(Math.round(measured*10)/10);setMode("view");}}}><Check size={15}/>Use measured area</button></div></div>}
 {points.length>=3&&!valid&&<p className="inline-error" role="alert">The roof outline crosses itself or contains duplicate points. Move the corners or undo the last point.</p>}
 <div className="roof-measure"><NumberField label="Total roof area" unit="m²" min={1} max={100000} step={.1} value={area} onChange={onArea}/><p>Use a top-down image with a known scale. Tilted views and perspective photos require a survey for accurate measurements.</p></div>
 {error&&<p className="inline-error" role="alert">{error}</p>}
 </section>;
}
