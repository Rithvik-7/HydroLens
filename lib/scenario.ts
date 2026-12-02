import {parseRoof,type RoofProfile} from "./roof-profile.ts";
import {PROFILES,validateInputs,type PlanningInputs} from "./hydrology.ts";
import {parseFinance,type FinanceInputs} from "./finance.ts";
import {validLocation, type PlanningLocation} from "./weather.ts";
import {parseSolarFinance,type SolarFinanceInputs} from "./solar-finance.ts";
export const SCENARIO_STORAGE_KEY="hydrolens.scenario.v1";
export type SavedScenario={schemaVersion:1;profile:string;inputs:PlanningInputs;location?:PlanningLocation;archiveYear?:number;finance?:FinanceInputs;solarFinance?:SolarFinanceInputs;roof?:RoofProfile;rainfallSource?:string};

/** Copy only known fields, validate untrusted imported or device-local JSON. */
export function parseScenario(raw:unknown):SavedScenario{
 if(typeof raw!=="object"||raw===null)throw Error("Choose a HydroLens scenario JSON file.");
 const v=raw as Record<string,unknown>;
 if(v.schemaVersion!==1||typeof v.profile!=="string"||!PROFILES.some(p=>p.id===v.profile))throw Error("Unsupported scenario version or rainfall profile.");
 if(typeof v.inputs!=="object"||v.inputs===null)throw Error("The scenario is missing its planning inputs.");
 const i=v.inputs as Record<string,unknown>;
 const inputs:PlanningInputs={area:i.area as number,runoff:i.runoff as number,efficiency:i.efficiency as number,tank:i.tank as number,people:i.people as number,dailyPerPerson:i.dailyPerPerson as number,rain:Array.isArray(i.rain)?[...i.rain]:[]};
 validateInputs(inputs);
 if(inputs.area<1)throw Error("Enter a measured roof area of at least 1 m².");
 if(inputs.tank<1000||inputs.tank>15000||inputs.tank%500!==0||inputs.people>100||inputs.dailyPerPerson<1||inputs.dailyPerPerson>500||inputs.efficiency<.5)throw Error("Use a 1,000–15,000 L tank in 500 L steps, up to 100 people, 1–500 L daily demand, and 50–100% efficiency.");
 const saved:SavedScenario={schemaVersion:1,profile:v.profile,inputs};
 if(v.location!==undefined){
  if(!validLocation(v.location))throw Error("The saved scenario has an invalid location.");
  const {name,region,latitude,longitude}=v.location;
  saved.location={name,region,latitude,longitude};
 }
 if(v.archiveYear!==undefined){
  if(!saved.location||typeof v.archiveYear!=="number"||!Number.isInteger(v.archiveYear)||v.archiveYear<1940||v.archiveYear>9999)throw Error("The saved scenario has an invalid rainfall year.");
  saved.archiveYear=v.archiveYear;
 }
 if(v.rainfallSource!==undefined){if(typeof v.rainfallSource!=="string"||v.rainfallSource.length>160)throw Error("Invalid rainfall source");saved.rainfallSource=v.rainfallSource;}
 if(v.roof!==undefined)saved.roof=parseRoof(v.roof);
 if(v.finance!==undefined)saved.finance=parseFinance(v.finance);
 if(v.solarFinance!==undefined)saved.solarFinance=parseSolarFinance(v.solarFinance);
 return saved;
}
