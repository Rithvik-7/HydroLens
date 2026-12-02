export type SupportMode = "estimate" | "none" | "confirmed";
export type SolarFinanceInputs = { installation?:number; maintenance:number; electricityRate:number; selfUse:number; grant:number; supportMode?:SupportMode };
export const DEFAULT_SOLAR_FINANCE:SolarFinanceInputs = {maintenance:1500,electricityRate:7,selfUse:60,grant:0};

export const SOLAR_GUIDELINES = "https://mnre.gov.in/static/uploads/2025/07/fa89c9df8a171d9bfb30e3c7124fd12e.pdf";
export type SchemeSite = { region:string; building:string };
const specialRegions = new Set(["uttarakhand","himachal pradesh","jammu and kashmir","ladakh","assam","arunachal pradesh","manipur","meghalaya","mizoram","nagaland","tripura","sikkim","andaman and nicobar islands","lakshadweep"]);
const standardRegions = new Set(["andhra pradesh","bihar","chhattisgarh","goa","gujarat","haryana","jharkhand","karnataka","kerala","madhya pradesh","maharashtra","odisha","punjab","rajasthan","tamil nadu","telangana","uttar pradesh","west bengal","chandigarh","dadra and nagar haveli and daman and diu","dadra and nagar haveli","daman and diu","delhi","nct of delhi","national capital territory of delhi","puducherry"]);

export function solarBudget(kwp:number, inputs:SolarFinanceInputs, site?:SchemeSite) {
 const region = (site?.region??"").trim().toLowerCase().replace(/&/g,"and");
 const special = specialRegions.has(region);
 const knownRegion = special || standardRegions.has(region);
 const first = Math.min(kwp,2);
 const extra = Math.max(0,kwp-2);
 const residential = knownRegion && (site?.building==="Independent home" || site?.building==="Apartment / society");
 const potential = residential ? Math.round(first*(special?33000:30000)+Math.min(extra,1)*(special?19800:18000)) : 0;
 const pvBudget = Math.round(first*(special?55000:50000)+extra*(special?49500:45000));
 const canopyAllowance = Math.round(kwp*10000);
 const installation = kwp===0?0:inputs.installation??pvBudget+canopyAllowance;
 const selected = inputs.supportMode??(inputs.grant>0?"confirmed":residential && site?.building==="Independent home"?"estimate":"none");
 const mode = selected==="estimate" && !residential ? "none" : selected;
 const support = Math.min(installation, mode==="estimate"?potential:mode==="confirmed"?inputs.grant:0);
 return {installation, support, upfront:installation-support, mode, potential, residential, special, knownRegion, canopyAllowance, pvBudget};
}

export function parseSolarFinance(raw:unknown):SolarFinanceInputs {
 if(!raw || typeof raw!=="object") throw Error("Invalid solar finance details.");
 const value=raw as Record<string,unknown>;
 for(const [key,max] of [["installation",100000000],["maintenance",1000000],["electricityRate",1000],["selfUse",100],["grant",100000000]] as const) {
  const n=value[key]; if(key==="installation"&&n===undefined) continue;
  if(typeof n!=="number"||!Number.isFinite(n)||n<0||n>max)throw Error("Invalid solar finance "+key+".");
 }
 if(value.supportMode!==undefined && !["none","estimate","confirmed"].includes(String(value.supportMode)))throw Error("Invalid solar subsidy choice.");
 return {installation:value.installation as number|undefined,maintenance:value.maintenance as number,electricityRate:value.electricityRate as number,selfUse:value.selfUse as number,grant:value.grant as number,...(value.supportMode===undefined?{}:{supportMode:value.supportMode as SupportMode})};
}

export function estimateSolarFinance(generation:number,monthlyDemand:number,kwp:number,years:number,inputs:SolarFinanceInputs,site?:SchemeSite) {
 parseSolarFinance(inputs);
 if([generation,monthlyDemand,kwp].some(value=>!Number.isFinite(value)||value<0)||!Number.isInteger(years)||years<1||years>30)throw new Error("Enter valid generation, demand, array size and a whole comparison period from 1 to 30 years.");
 if(kwp===0&&generation>0)throw new Error("A zero-size solar array cannot generate electricity.");
 const budget=solarBudget(kwp,inputs,site);
 const {upfront}=budget;
 const maintenance=kwp===0?0:inputs.maintenance;
 const timeline=[{year:0,balance:upfront?-upfront:0}];
 let payback:number|null=upfront===0?0:null;
 for(let year=1;year<=years;year++){
  const energy=generation*Math.pow(.995,year-1);
  const used=Math.min(energy*inputs.selfUse/100,monthlyDemand*12);
  const annual=used*inputs.electricityRate-maintenance;
  const previous=timeline[year-1].balance;
  const balance=previous+annual;
  if(previous<0&&balance>=0)payback=year-1-previous/annual;
  if(balance<0&&upfront>0)payback=null;
  timeline.push({year,balance});
 }
 const used=Math.min(generation*inputs.selfUse/100,monthlyDemand*12);
 return {...budget,used,coverage:monthlyDemand>0?100*used/(monthlyDemand*12):null,annual:used*inputs.electricityRate-maintenance,net:timeline[years].balance,payback,timeline};
}

export type SolarReturn = ReturnType<typeof estimateSolarFinance>;
export function hybridReturn(water:{upfront:number;annual:number;net:number;timeline:{balance:number}[]}, solar:SolarReturn) {
 const upfront=water.upfront+solar.upfront;
 const net=water.net+solar.net;
 const balances=solar.timeline.map((point,i)=>point.balance+water.timeline[i].balance);
 let payback:number|null=upfront===0?0:null;
 for(let i=1;i<balances.length;i++){
  const before=balances[i-1],after=balances[i];
  if(before<0 && after>=0) payback=i-1-before/(after-before);
  if(after<0) payback=null;
 }
 return {upfront,net,annual:water.annual+solar.annual,payback,roi:upfront?100*net/upfront:null};
}
