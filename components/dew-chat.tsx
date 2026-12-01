"use client";
import {useEffect,useRef,useState} from "react";
import {MessageCircle,Send,X,LoaderCircle,RotateCcw} from "lucide-react";
import {DEFAULT_INPUTS,type PlanningInputs} from "@/lib/hydrology";
import "./dew-chat.css";

export type DewContext={inputs:PlanningInputs;page:string;location?:unknown;rainfall?:string;finance?:unknown;roof?:unknown};
const languageNames={en:"English",kn:"ಕನ್ನಡ",hi:"हिन्दी",ta:"தமிழ்",te:"తెలుగు",bn:"বাংলা"};
type Message={role:"user"|"assistant";content:string};
export function openDew(question?:string){window.dispatchEvent(new CustomEvent("hydrolens:ask",{detail:question}));}

export default function DewChat(){
 const [open,setOpen]=useState(false),[language,setLanguage]=useState("en"),[draft,setDraft]=useState(""),[messages,setMessages]=useState<Message[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[health,setHealth]=useState("Checking advisor…"),[retry,setRetry]=useState(0);
 const context=useRef<DewContext>({inputs:DEFAULT_INPUTS,page:"Landing story"}),feed=useRef<HTMLDivElement>(null),launcher=useRef<HTMLButtonElement>(null),composer=useRef<HTMLTextAreaElement>(null),lock=useRef(false),request=useRef<AbortController|null>(null);
 const hosted=process.env.NEXT_PUBLIC_ADVISOR_API_URL||"https://hydrolens-advisor-rithvik7.onrender.com";
 const local=typeof window!=="undefined"&&["localhost","127.0.0.1"].includes(window.location.hostname);
 const endpoint=local?"":hosted;
 useEffect(()=>{
  const update=(e:Event)=>{context.current=(e as CustomEvent<DewContext>).detail;};
  const ask=(e:Event)=>{setOpen(true);if((e as CustomEvent).detail)setDraft((e as CustomEvent<string>).detail);};
  window.addEventListener("hydrolens:context",update);window.addEventListener("hydrolens:ask",ask);
  return()=>{window.removeEventListener("hydrolens:context",update);window.removeEventListener("hydrolens:ask",ask);request.current?.abort();};
 },[]);
 useEffect(()=>{
  if(!open)return;
  composer.current?.focus();
  const ctrl=new AbortController();
  fetch(endpoint+(local?"/api/health":"/health"),{signal:AbortSignal.any([ctrl.signal,AbortSignal.timeout(8000)])}).then(async r=>{
   if(!r.ok)throw Error();const data=await r.json() as {configured?:boolean};if(!ctrl.signal.aborted)setHealth(data.configured?"Gemini connected":"API key required in .env.local");
  }).catch(()=>{if(!ctrl.signal.aborted)setHealth("Advisor connection unavailable");});
  return()=>ctrl.abort();
 },[open,endpoint,local,retry]);
 useEffect(()=>{feed.current?.scrollTo({top:feed.current.scrollHeight});},[messages,error,busy]);
 async function send(){
  if(!draft.trim()||lock.current)return;
  const question=draft.trim();const history:Message[]=[...messages,{role:"user",content:question}];
  lock.current=true;setBusy(true);setError("");setDraft("");setMessages(history);
  const controller=new AbortController();request.current=controller;
  try{
   const response=await fetch(endpoint+"/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({inputs:context.current.inputs,context:context.current,messages:history.slice(-7),language}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(40000)])});
   const data=await response.json() as {answer?:string;error?:string};
   if(!response.ok||typeof data.answer!=="string"||!data.answer)throw Error(data.error||"The advisor could not answer. Retry.");
   setMessages([...history,{role:"assistant",content:data.answer}]);setHealth("Gemini connected");
  }catch(cause){
   setMessages(history.slice(0,-1));setDraft(question);
   setError(cause instanceof Error&&!["TypeError","TimeoutError"].includes(cause.name)?cause.message:"Cannot reach the advisor. Check the local API connection and try again.");
  }finally{setBusy(false);lock.current=false;}
 }
 return <>
  <button ref={launcher} className="dew-launcher" aria-label="Open Dew assistant" aria-expanded={open} onClick={()=>setOpen(!open)}><span className="dew-character" aria-hidden="true"><i/><i/></span><span>Dew</span><MessageCircle size={17}/></button>
  {open&&<section className="dew-window" role="dialog" aria-modal="false" aria-label="Dew rainwater assistant" onKeyDown={e=>{if(e.key==="Escape"){setOpen(false);launcher.current?.focus();}}}>
   <header><span className="dew-mini" aria-hidden="true">●</span><div><strong>Dew, your water companion</strong><small>{health}</small></div><button aria-label="Close assistant" onClick={()=>{setOpen(false);launcher.current?.focus();}}><X size={19}/></button></header>
   <div className="dew-toolbar"><label>Reply in <select aria-label="Chat language" value={language} onChange={e=>setLanguage(e.target.value)}>{Object.entries(languageNames).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><button disabled={busy} aria-label="Clear chat" onClick={()=>{setMessages([]);setError("");}}><RotateCcw size={16}/></button></div>
   <div ref={feed} className="dew-feed" aria-live="polite">{!messages.length&&<div className="dew-welcome"><span className="dew-character"><i/><i/></span><h2>A little rain. A lot of possibilities.</h2><p>Ask me about this page, your roof, tank sizes, costs, weather, or how HydroLens works.</p>{["How does HydroLens work?","Why does it rain?","Check my rainwater plan"].map(q=><button key={q} onClick={()=>{setDraft(q);composer.current?.focus();}}>{q}</button>)}</div>}
   {messages.map((m,i)=><p key={i} className={"dew-message "+m.role}>{m.content}</p>)}
   {busy&&<p className="dew-thinking"><LoaderCircle size={16}/>Dew is thinking…</p>}
   {error&&<div className="dew-error" role="status">{error}<button onClick={()=>setRetry(v=>v+1)}>Check connection</button></div>}
   </div>
   <form onSubmit={e=>{e.preventDefault();void send();}}><textarea ref={composer} aria-label="Message Dew" maxLength={500} rows={2} value={draft} placeholder="Ask Dew anything about rainwater…" onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send();}}}/><button aria-label="Send to Dew" disabled={busy||!draft.trim()}><Send size={18}/></button></form>
   <small className="dew-privacy">Questions and numeric plan details go to Gemini. Roof images stay on your device.</small>
  </section>}
 </>;
}
