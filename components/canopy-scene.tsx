"use client";
import { useRef, type PointerEvent } from "react";
import { assetPath } from "@/lib/assets";
import "./canopy-scene.css";

/** The paths follow the gutter and inverter in the architectural concept image. */
export function CanopyScene({mode="both",caption="Architectural concept · solar + rainwater"}:{mode?:"sun"|"rain"|"both";caption?:string}) {
 const stage=useRef<HTMLElement>(null);
 const move=(event:PointerEvent<HTMLElement>)=>{
  if(event.pointerType!=="mouse"||event.currentTarget.closest('[data-motion="paused"]')||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const rect=event.currentTarget.getBoundingClientRect();
  stage.current?.style.setProperty("--scene-y",((event.clientX-rect.left)/rect.width-.5)*7+"deg");
  stage.current?.style.setProperty("--scene-x",-((event.clientY-rect.top)/rect.height-.5)*5+"deg");
 };
 return <figure ref={stage} className={"canopy-scene scene-"+mode} onPointerMove={move} onPointerLeave={()=>{stage.current?.style.setProperty("--scene-x","0deg");stage.current?.style.setProperty("--scene-y","0deg");}}>
  <div className="canopy-scene-orbit" aria-hidden="true"/>
  <div className="canopy-scene-model"><img src={assetPath("story/canopy-residence.webp")} width={1536} height={1024} alt="A simple home with a raised solar canopy, a gutter connected to a rainwater tank, and an inverter on the wall."/>
  <svg className="canopy-scene-paths" viewBox="0 0 1536 1024" fill="none" aria-hidden="true">
   <g className="scene-drops">{[250,390,530,670,810,950,1090,1230].map((x,i)=><path key={x} d={"M"+x+" "+(45+i*9)+" l-12 26"} stroke="#bddbe3" strokeWidth="2"/>)}</g>
   <path className="scene-power" d="M814 236L1101 276V676" stroke="#F3C278" strokeWidth="3" strokeDasharray="5 16"/>
   <path className="scene-water" d="M1275 271L1244 297L1240 502L1250 522V573H1369L1382 594" stroke="#b3e5ed" strokeWidth="4" strokeDasharray="5 14"/>
  </svg></div>
  <figcaption>{caption}</figcaption>
 </figure>;
}
