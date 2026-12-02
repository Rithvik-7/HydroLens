export type RoofProfile={building:string;material:string;use:string;floors:number;gutter:string;obstructions:number;tankType:string;solarArea?:number;connectedRoofPercent?:number;solarTilt?:number;solarDirection?:string;solarShade?:number;canopyHeight?:number;monthlyElectricity?:number;panelWatts?:number;panelArea?:number;backupLoadKw?:number;backupHours?:number;batteryModules?:number};
export const DEFAULT_ROOF:RoofProfile={building:"Independent home",material:"Concrete",use:"Garden and toilet flushing",floors:1,gutter:"Some gutters",obstructions:0,tankType:"Above-ground plastic"};
export function parseRoof(raw:unknown):RoofProfile{
 if(!raw||typeof raw!=="object")throw Error("Invalid roof details");
 const value=raw as RoofProfile;
 for(const key of ["building","material","use","gutter","tankType"] as const)if(typeof value[key]!=="string"||value[key].length>100)throw Error("Invalid roof details");
 if(!Number.isInteger(value.floors)||value.floors<1||value.floors>50||!Number.isFinite(value.obstructions)||value.obstructions<0||value.obstructions>90)throw Error("Invalid roof details");
 for(const[key,min,max]of [["connectedRoofPercent",0,100],["solarArea",0,100000],["solarTilt",0,60],["solarShade",0,70],["canopyHeight",2,5],["monthlyElectricity",0,100000],["panelWatts",100,1000],["panelArea",.5,5],["backupLoadKw",0,100],["backupHours",0,72],["batteryModules",0,200]] as const){const n=value[key];if(n!==undefined&&(!Number.isFinite(n)||n<min||n>max))throw Error("Invalid solar canopy details");}
 if(value.batteryModules!==undefined&&!Number.isInteger(value.batteryModules))throw Error("Invalid battery quantity");
 if(value.solarDirection!==undefined&&!["South","South-east","South-west","East","West","North"].includes(value.solarDirection))throw Error("Invalid solar orientation");
 return {...value};
}
export function marketEstimate(area:number,tank:number,roof:RoofProfile){
 if(!Number.isFinite(area)||area<0||!Number.isFinite(tank)||tank<0)throw Error("Enter valid collection area and tank capacity.");
 // With no connected canopy there is no water system to price.
 if(area===0)return {storage:0,gutters:0,filter:0,installation:0,total:0,low:0,high:0};
 const tankRate=roof.tankType==="Underground sump"?17:8;
 const storage=tank*tankRate;
 // New solar canopy: budget two square-equivalent collection edges, regardless
 // of legacy roof gutters. The exact eaves length needs a measured layout.
 const gutters=Math.round(2*Math.sqrt(area)*250);
 const filter=5000,installation=6000+roof.floors*1000;
 const total=Math.round((storage+gutters+filter+installation)/500)*500;
 return {storage,gutters,filter,installation,total,low:Math.round(total*.75/500)*500,high:Math.round(total*1.35/500)*500};
}
