import test from "node:test";
import assert from "node:assert/strict";
import { batterySizing, rainCatchment, solarArray, solarOutput } from "../lib/solar-plan.ts";
import { DEFAULT_ROOF, marketEstimate, parseRoof } from "../lib/roof-profile.ts";
import { DEFAULT_INPUTS, recommendStorage, simulate } from "../lib/hydrology.ts";
import { parseScenario } from "../lib/scenario.ts";

test("panel count uses projected footprint and clips area to the roof", () => {
 const roof={...DEFAULT_ROOF,solarArea:200,solarTilt:0,panelArea:2,panelWatts:400};
 assert.deepEqual(solarArray(10,roof),{panels:5,kwp:2,footprint:10});
 assert.equal(solarArray(0,roof).panels,0);
});

test("solar output follows historical yield and current shading", () => {
 const history={startYear:2020,endYear:2021,annual:[1000,1200],monthly:Array(12).fill(1),meanRadiation:1000,meanTemperature:25};
 const roof={...DEFAULT_ROOF,solarArea:10,solarTilt:0,panelArea:2,panelWatts:400,solarShade:10};
 assert.equal(solarOutput(history,10,roof),1980);
 assert.equal(solarOutput(null,10,roof),null);
});

test("battery recommendation rounds usable energy to whole 5 kWh units", () => {
 const small=batterySizing(.5,6,1);
 assert.equal(small.needed,3);
 assert.equal(small.recommended,1);
 assert.equal(small.usable,5);
 assert.equal(small.backupHours,10);
 assert.equal(batterySizing(1,11,2).recommended,3);
 assert.equal(batterySizing(0,8,1).backupHours,null);
 assert.equal(parseRoof({...DEFAULT_ROOF,backupLoadKw:.5,backupHours:6,batteryModules:1}).batteryModules,1);
 assert.throws(()=>parseRoof({...DEFAULT_ROOF,batteryModules:1.5}));
});

test("a short high-power backup still requires enough continuous battery output", () => {
 const insufficient=batterySizing(5,.5,1);
 assert.equal(insufficient.energyUnits,1);
 assert.equal(insufficient.powerUnits,2);
 assert.equal(insufficient.recommended,2);
 assert.equal(insufficient.powerSufficient,false);
 assert.equal(insufficient.maxLoadKw,3.84);
 assert.equal(batterySizing(5,.5,2).powerSufficient,true);
 assert.equal(batterySizing(5,0,0).recommended,0);
 assert.throws(()=>batterySizing(1,4,1.5));
});

test("a panel-only drainage plan with zero panels has no supply or water budget", () => {
 const array=solarArray(1,{...DEFAULT_ROOF,panelArea:2,solarTilt:0});
 const result=simulate({...DEFAULT_INPUTS,area:array.footprint,efficiency:1});
 assert.equal(result.annualHarvest,0);
 assert.equal(result.supplied,0);
 assert.equal(result.coverage,0);
 assert.equal(recommendStorage({...DEFAULT_INPUTS,area:0}).recommended,null);
 assert.equal(marketEstimate(0,5000,DEFAULT_ROOF).total,0);
 assert.throws(()=>parseScenario({schemaVersion:1,profile:"bengaluru",inputs:{...DEFAULT_INPUTS,area:0}}));
});

test("panel-only gutters collect from the projected footprint once", () => {
 const array=solarArray(100,{...DEFAULT_ROOF,solarArea:20,panelArea:2,solarTilt:0});
 const rain=Array(12).fill(0);rain[0]=100;
 const result=simulate({...DEFAULT_INPUTS,area:rainCatchment(100,array.footprint,0).total,rain,runoff:.8,efficiency:1});
 assert.equal(array.panels,10);
 assert.equal(array.footprint,20);
 assert.equal(result.annualHarvest,1600);
 assert.ok(Math.abs(result.annualHarvest-result.supplied-result.overflow-result.closingStorage)<1e-8);
 assert.equal(marketEstimate(20,5000,{...DEFAULT_ROOF,gutter:"All connected"}).gutters,marketEstimate(20,5000,{...DEFAULT_ROOF,gutter:"No gutters"}).gutters);
});

test("an 11 m² panel footprint on a 180 m² roof preserves the connected uncovered area",()=>{
 assert.deepEqual(rainCatchment(180,11),{panels:11,uncovered:169,total:180});
 assert.equal(rainCatchment(180,11,50).total,95.5);
 assert.equal(rainCatchment(180,0).total,180);
 assert.equal(rainCatchment(180,180).total,180);
 const rain=[15,...Array(11).fill(0)];
 const event=(percent:number)=>simulate({...DEFAULT_INPUTS,area:rainCatchment(180,11,percent).total,rain,runoff:.8,efficiency:1});
 assert.equal(event(100).annualHarvest,2160);
 assert.equal(event(0).annualHarvest,132);
 assert.throws(()=>parseRoof({...DEFAULT_ROOF,connectedRoofPercent:101}));
});

test("default solar sizing follows the bill while a saved manual panel allocation is preserved",()=>{
 assert.equal(solarArray(180,DEFAULT_ROOF).panels,7);
 assert.equal(solarArray(180,{...DEFAULT_ROOF,monthlyElectricity:0}).panels,0);
 assert.equal(solarArray(10,DEFAULT_ROOF).panels,5);
 const manual={...DEFAULT_ROOF,solarArea:12};
 assert.equal(solarArray(180,manual).panels,6);
 assert.equal(solarArray(180,{...manual,monthlyElectricity:0}).panels,6);
});

test("unavailable solar history cannot create NaN and a zero array has zero generation", () => {
 const history={startYear:2020,endYear:2021,annual:[],monthly:[],meanRadiation:1000,meanTemperature:25};
 assert.equal(solarOutput(history,10,DEFAULT_ROOF),null);
 assert.equal(solarOutput({...history,annual:[NaN]},10,DEFAULT_ROOF),null);
 assert.equal(solarOutput(null,0,DEFAULT_ROOF),0);
 assert.throws(()=>solarArray(-1,DEFAULT_ROOF));
});
