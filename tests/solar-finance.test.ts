import {test} from "node:test";
import assert from "node:assert/strict";
import {DEFAULT_SOLAR_FINANCE,estimateSolarFinance,hybridReturn,parseSolarFinance,solarBudget} from "../lib/solar-finance.ts";
import {parseScenario} from "../lib/scenario.ts";
import {DEFAULT_INPUTS} from "../lib/hydrology.ts";

test("solar savings cap displaced energy at demand and apply degradation",()=>{
 const inputs={installation:10000,maintenance:0,electricityRate:10,selfUse:100,grant:0};
 const result=estimateSolarFinance(3000,100,2,2,inputs);
 assert.equal(result.used,1200);
 assert.equal(result.annual,12000);
 assert.equal(result.net,14000);
 assert.ok(Math.abs((result.payback??0)-10000/12000)<1e-9);
 const uncapped=estimateSolarFinance(1000,1000,2,2,inputs);
 assert.equal(uncapped.net,9950);
});
test("grants cannot exceed cost and saved solar inputs survive import",()=>{
 const assumptions={installation:1000,maintenance:0,electricityRate:5,selfUse:50,grant:5000};
 assert.equal(estimateSolarFinance(0,100,1,1,assumptions).upfront,0);
 const saved=parseScenario({schemaVersion:1,profile:"bengaluru",inputs:DEFAULT_INPUTS,solarFinance:assumptions});
 assert.deepEqual(saved.solarFinance,assumptions);
 assert.throws(()=>parseSolarFinance({...assumptions,selfUse:101}));
});
test("a zero-size array cannot generate savings or an installation and upkeep bill",()=>{
 const inputs={installation:10000,maintenance:1500,electricityRate:10,selfUse:100,grant:5000};
 const result=estimateSolarFinance(0,250,0,10,inputs);
 assert.equal(result.installation,0);
 assert.equal(result.upfront,0);
 assert.equal(result.annual,0);
 assert.equal(result.net,0);
 assert.throws(()=>estimateSolarFinance(100,250,0,10,inputs));
 for(const invalid of [NaN,-1,Infinity])assert.throws(()=>estimateSolarFinance(invalid,250,2,10,inputs));
 assert.throws(()=>estimateSolarFinance(1000,250,2,1.5,inputs));
});

test("MNRE household rates prorate fractional DC capacity and stop at the regional cap",()=>{
 const site={region:"Karnataka",building:"Independent home"};
 const quote=(kwp:number,region=site.region)=>solarBudget(kwp,DEFAULT_SOLAR_FINANCE,{...site,region});
 assert.equal(quote(1.5).support,45000);
 assert.equal(quote(2.5).support,69000);
 assert.equal(quote(2.8).upfront,89600);
 assert.equal(quote(10).support,78000);
 assert.equal(quote(10,"Assam").support,85800);
 assert.equal(quote(0).upfront,0);
 assert.equal(quote(3,"Unverified state").support,0);
 const flat={...site,building:"Apartment / society"};
 assert.equal(solarBudget(3,DEFAULT_SOLAR_FINANCE,flat).support,0);
 assert.equal(solarBudget(3,{...DEFAULT_SOLAR_FINANCE,supportMode:"estimate"},flat).support,78000);
 assert.equal(solarBudget(3,DEFAULT_SOLAR_FINANCE,{...site,building:"School / campus"}).support,0);
 assert.equal(solarBudget(3,{...DEFAULT_SOLAR_FINANCE,supportMode:"none",grant:10000},site).support,0);
 assert.equal(solarBudget(3,{...DEFAULT_SOLAR_FINANCE,grant:10000},site).support,10000);
 assert.equal(solarBudget(3,{...DEFAULT_SOLAR_FINANCE,installation:1000},site).support,1000);
 assert.throws(()=>parseSolarFinance({...DEFAULT_SOLAR_FINANCE,supportMode:"automatic approval"}));
 assert.equal(parseSolarFinance({...DEFAULT_SOLAR_FINANCE,supportMode:"none"}).supportMode,"none");
});

test("combined returns use both cash flows and the subsidy exactly once",()=>{
 const site={region:"Karnataka",building:"Independent home"};
 const inputs={...DEFAULT_SOLAR_FINANCE,installation:70000,maintenance:0,selfUse:100,electricityRate:10};
 const solar=estimateSolarFinance(1000,200,2,3,inputs,site);
 const water={upfront:10000,annual:5000,net:5000,timeline:[-10000,-5000,0,5000].map(balance=>({balance}))};
 const combined=hybridReturn(water,solar);
 assert.equal(combined.upfront,20000);
 assert.equal(combined.net,solar.net+5000);
 assert.ok(combined.payback!==null && combined.payback>1 && combined.payback<2);
 assert.equal(solar.coverage,100*1000/2400);
 const without=estimateSolarFinance(1000,200,2,3,{...inputs,supportMode:"none"},site);
 assert.equal(combined.net-hybridReturn(water,without).net,60000);
 assert.ok(hybridReturn(water,without).net<0);
 assert.equal(estimateSolarFinance(1000,0,2,3,inputs,site).coverage,null);
});
