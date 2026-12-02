"use client";
import {useEffect,useRef,useState} from "react";
import {NumberField} from "./planner-panels";
import type {PlanningLocation} from "@/lib/weather";
export function ClimateHistory({location,onUse}:{location:PlanningLocation;onUse:(rain:number[],label:string)=>void}){
 const [state,setState]=useState<"idle"|"loading"|"ready"|"failed">("idle"),[error,setError]=useState(""),[data,setData]=useState<{years:number[];annual:number[];monthly:number[];slope:number;mae:number;meanMae:number}|null>(null);
 const current=useRef<AbortController|null>(null);
 useEffect(()=>()=>current.current?.abort(),[]);
 const year=Number(new Intl.DateTimeFormat("en",{timeZone:"Asia/Kolkata",year:"numeric"}).format(new Date()))-1;
 async function load(){
  current.current?.abort();const controller=new AbortController();current.current=controller;setState("loading");setError("");
  try{
   const params=new URLSearchParams({latitude:String(location.latitude),longitude:String(location.longitude),start_date:(year-19)+"-01-01",end_date:year+"-12-31",daily:"rain_sum",timezone:"Asia/Kolkata"});
   const response=await fetch("https://archive-api.open-meteo.com/v1/archive?"+params,{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(30000)])});
   if(!response.ok)throw Error("The historical weather service is unavailable.");
   const result=await response.json() as {daily?:{time:string[];rain_sum:number[]}};
   const daily=result.daily;if(!daily||daily.time.length!==daily.rain_sum.length)throw Error("Incomplete history.");
   const years=Array.from({length:20},(_,i)=>year-19+i),annual=Array(20).fill(0),monthly=Array(12).fill(0),counts=Array(20).fill(0);
   daily.time.forEach((date,i)=>{
    const expected=new Date(Date.UTC(year-19,0,1)+i*86400000).toISOString().slice(0,10);if(date!==expected)throw Error("Historical dates are incomplete.");
    const value=daily.rain_sum[i],index=Number(date.slice(0,4))-years[0],month=Number(date.slice(5,7))-1;
    if(!Number.isFinite(value)||value<0||index<0||index>=20||month<0||month>11)throw Error("Incomplete or invalid rainfall history.");
    annual[index]+=value;monthly[month]+=value/20;counts[index]++;
   });
   if(counts.some((n,i)=>n!==((years[i]%4===0&&(years[i]%100!==0||years[i]%400===0))?366:365)))throw Error("The source did not provide 20 complete years.");
   const fit=(values:number[])=>{
    const mean=values.reduce((a,b)=>a+b,0)/values.length,xmean=(values.length-1)/2;
    const numerator=values.reduce((s,v,i)=>s+(i-xmean)*(v-mean),0),denominator=values.reduce((s,_,i)=>s+(i-xmean)**2,0);
    const slope=numerator/denominator;return {slope,predict:(x:number)=>mean+slope*(x-xmean),mean};
   };
   const train=fit(annual.slice(0,16)),holdout=annual.slice(16);
   const mae=holdout.reduce((s,v,i)=>s+Math.abs(v-train.predict(16+i)),0)/4;
   const meanMae=holdout.reduce((s,v)=>s+Math.abs(v-train.mean),0)/4;
   if(!controller.signal.aborted){setData({years,annual,monthly:monthly.map(v=>Math.round(v*10)/10),slope:fit(annual).slope,mae,meanMae});setState("ready");}
  }catch(cause){if(!controller.signal.aborted){setError(cause instanceof Error?cause.message:"History could not be loaded.");setState("failed");}}
 }
 return <section className="glass-panel climate-history"><div><h2>Explore 20 years of rain</h2><p>Fetch the previous 20 complete years for {location.name}. A small linear regression compares annual rainfall across time and checks its error against a simple mean.</p></div>
 <button className="button secondary" disabled={state==="loading"} onClick={()=>void load()}>{state==="loading"?"Loading 20 years…":"Analyze historical rainfall"}</button>
 {error&&<p role="status">{error} Your existing rainfall stays in use.</p>}
 {data&&<><div className="chart-scroll-area" role="region" aria-label="20-year rainfall chart" tabIndex={0}><div className="history-bars" role="img" aria-label="Annual rainfall in millimetres">{data.annual.map((v,i)=><div key={i} title={data.years[i]+": "+Math.round(v)+" mm"}><i style={{height:Math.max(1,v/Math.max(...data.annual)*100)+"%"}}/><small>{String(data.years[i]).slice(-2)}</small></div>)}</div></div><small className="chart-scroll-hint">Scroll the chart sideways to see every year.</small>
 <div className="climate-stats"><span><b>{data.years[0]}–{year}</b>complete years</span><span><b>{data.slope.toFixed(1)} mm/yr</b>fitted trend</span><span><b>{Math.round(data.mae)} mm</b>regression test MAE</span><span><b>{Math.round(data.meanMae)} mm</b>mean baseline MAE</span></div>
 <p>Regression is fitted to the first 16 years and evaluated on the last 4. The trend uses all 20 years. These historical weather estimates do not establish future rainfall.</p>
 <button className="button primary" onClick={()=>onUse(data.monthly,"20-year Open-Meteo mean ("+data.years[0]+"–"+year+")")}>Use 20-year monthly average</button></>}
 <a href="https://open-meteo.com/en/docs/historical-weather-api" target="_blank" rel="noreferrer">Open-Meteo historical data</a>
 </section>;
}
