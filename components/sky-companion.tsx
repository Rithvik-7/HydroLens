"use client";
import { useRef, useState, type PointerEvent } from "react";
import { assetPath } from "@/lib/assets";
import "./sky-companion.css";

type DoodleKind="overview"|"roof"|"canopy"|"learn"|"storage"|"finance"|"advisor";
export function LineDoodle({kind="overview",className=""}:{kind?:DoodleKind;className?:string}) {
 return <svg className={"line-doodle "+className} viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  {kind==="roof"?<><path d="m15 45 39-22 30 23-39 26Z M15 45v15l30 23 39-22V46 M45 72v11"/><path d="m27 37 30 23m-17-31 31 24M24 53l38-22M36 63l38-22"/><path strokeDasharray="2 5" d="M9 36 54 12l36 26"/></>:
  kind==="storage"?<><path d="M28 24h44v59H28Z M40 24v-7h20v7M35 34h30M35 72h30"/><path d="m53 38-12 20h13l-6 17 14-24H49Z"/><path d="M19 48c-3 4-6 7-6 10a6 6 0 0 0 12 0c0-3-3-6-6-10Z"/></>:
  kind==="finance"?<><ellipse cx="50" cy="69" rx="31" ry="10"/><path d="M19 68v10c0 13 62 13 62 0V68M25 56c-18-13 44-24 50-9M75 47v10c-2 9-44 13-50 4"/><path d="m31 35 16-17 12 8 15-17m-10 0h10v10"/></>:
  kind==="advisor"?<><path d="M18 29c0-18 64-18 64 0v30c0 13-28 14-38 13L28 85l2-17c-8-3-12-6-12-12Z"/><path d="M33 38h34M33 49h24M33 59h15"/><path d="m77 8 2 6 7 2-7 2-2 7-2-7-7-2 7-2Z"/></>:
  kind==="learn"?<><path d="M24 45C9 43 11 23 27 25c2-24 36-23 38-4 24-5 31 24 9 26H24Z"/><path d="m29 58-7 15m25-15-7 15m25-15-7 15M26 87c14-9 34 9 48-1"/></>:
  <><circle cx="67" cy="27" r="13"/><path d="m67 6 1-4m18 24 5-1M52 12l-3-3m36 4 4-4"/><path d="m18 47 45-8 13 32-45 8Z M23 59l46-8M27 70l46-8M34 45l13 31m2-33 13 30M35 81v8m32-15v13"/><path d="M14 66c-4 6-7 9-7 13a7 7 0 0 0 14 0c0-4-3-7-7-13Z"/></>}
 </svg>;
}

/** A deliberately decorative weather toy; it does not change planning inputs. */
export function SkyCompanion({kind="overview"}:{kind?:DoodleKind}) {
 const [rain,setRain]=useState(false);
 const surface=useRef<HTMLButtonElement>(null);
 const move=(e:PointerEvent<HTMLButtonElement>)=>{
  if(e.pointerType!=="mouse"||e.currentTarget.closest('[data-motion="paused"]')||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const rect=e.currentTarget.getBoundingClientRect();
  surface.current?.style.setProperty("--sky-x", ((e.clientX-rect.left)/rect.width-.5)*12+"deg");
  surface.current?.style.setProperty("--sky-y", -((e.clientY-rect.top)/rect.height-.5)*10+"deg");
 };
 return <button type="button" ref={surface} className={"sky-companion "+(rain?"is-raining":"is-sunny")} aria-label={"Change decorative sky to "+(rain?"sunlight":"rain")} aria-pressed={rain} onClick={()=>setRain(value=>!value)} onPointerMove={move} onPointerLeave={()=>{surface.current?.style.setProperty("--sky-x","0deg");surface.current?.style.setProperty("--sky-y","0deg");}}>
  <span className="sky-companion-scene"><span className="sky-companion-orbit"/><img src={assetPath("story/orbital-cloud.webp")} alt="" width={600} height={400}/><LineDoodle kind={kind}/><span className="sky-companion-rain" aria-hidden="true">{Array.from({length:7},(_,i)=><i key={i} style={{left:(25+i*8)+"%",animationDelay:(i*-.2)+"s"}}/>)}</span></span>
  <span className="sky-companion-hint">{rain?"A little rain. Tap for sun.":"A little sunshine. Tap for rain."}</span>
 </button>;
}

export function FloatingSky({landing=false}:{landing?:boolean}) {
 return <div className={"floating-sky "+(landing?"floating-sky-landing":"")} aria-hidden="true"><img className="floating-cloud cloud-a" src={assetPath("story/orbital-cloud.webp")} alt="" width={600} height={400}/><img className="floating-cloud cloud-b" src={assetPath("story/orbital-cloud.webp")} alt="" width={600} height={400}/><LineDoodle kind="canopy" className="floating-doodle doodle-a"/><LineDoodle kind="learn" className="floating-doodle doodle-b"/><span className="sky-spark spark-a">✦</span><span className="sky-spark spark-b">✧</span></div>;
}
