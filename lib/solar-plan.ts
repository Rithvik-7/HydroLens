import type { RoofProfile } from "./roof-profile.ts";
import type { SolarHistory } from "./solar-history.ts";

// A first-pass illustration of 100 kWh/month per kWp. The city history replaces
// this reference when available. Neither value measures household self-use.
export const STARTING_SOLAR_YIELD = 1200;

export function startingGeneration(kwp: number, roof: RoofProfile) {
 return kwp * STARTING_SOLAR_YIELD * (1 - (roof.solarShade ?? 10) / 100);
}

export function rainCatchment(gross: number, panelFootprint: number, connectedPercent = 100) {
 if (![gross,panelFootprint,connectedPercent].every(Number.isFinite) || gross < 0 || panelFootprint < 0 || connectedPercent < 0 || connectedPercent > 100) throw Error("Invalid roof drainage areas.");
 const panels = Math.min(gross, panelFootprint);
 const uncovered = (gross - panels) * connectedPercent / 100;
 return {panels, uncovered, total: Math.min(gross, panels + uncovered)};
}

export function solarArray(area: number, roof: RoofProfile) {
 const tilt=roof.solarTilt??15, panelArea=roof.panelArea??2, watts=roof.panelWatts??400;
 if(!Number.isFinite(area)||area<0||!Number.isFinite(tilt)||tilt<0||tilt>60||!Number.isFinite(panelArea)||panelArea<=0||!Number.isFinite(watts)||watts<=0)throw new Error("Enter a valid roof area and panel specification.");
 const projected=panelArea*Math.cos(tilt*Math.PI/180);
 const maxPanels=Math.floor(Math.min(area, Math.max(0,roof.solarArea??area))/projected+1e-9);
 const demandPanels=Math.ceil((roof.monthlyElectricity??250)*12 / startingGeneration(watts/1000,roof));
 const panels=roof.solarArea===undefined?Math.min(maxPanels,demandPanels):maxPanels;
 return {panels,kwp:panels*watts/1000,footprint:panels*projected};
}

export function solarOutput(history: SolarHistory | null, area: number, roof: RoofProfile) {
 const {kwp}=solarArray(area,roof);
 if(kwp===0) return 0;
 if(!history||!history.annual.length||history.annual.some(value=>!Number.isFinite(value)||value<0)) return null;
 return history.annual.reduce((sum,value)=>sum+value,0)/history.annual.length * (1-(roof.solarShade??10)/100) * kwp;
}

// Reference unit: Enphase IQ Battery 5P, 5 kWh usable and 3.84 kW continuous
// combined output. Runtime is an energy comparison; each phase and surge load
// still need an installer check. Do not apply round-trip loss again to a usable capacity.
export const BATTERY_UNIT_KWH=5;
export const BATTERY_UNIT_KW=3.84;
export function batterySizing(loadKw:number,hours:number,modules:number) {
 if(!Number.isFinite(loadKw)||loadKw<0||!Number.isFinite(hours)||hours<0||!Number.isInteger(modules)||modules<0)throw new Error("Enter a non-negative load, backup time and whole battery quantity.");
 const needed=loadKw*hours;
 const energyUnits=Math.ceil(needed/BATTERY_UNIT_KWH);
 const powerUnits=hours>0?Math.ceil(loadKw/BATTERY_UNIT_KW):0;
 const usable=modules*BATTERY_UNIT_KWH,maxLoadKw=modules*BATTERY_UNIT_KW;
 return {needed,recommended:Math.max(energyUnits,powerUnits),usable,backupHours:loadKw>0?usable/loadKw:null,maxLoadKw,powerSufficient:loadKw<=maxLoadKw,energyUnits,powerUnits};
}
