export type RoofProfile={building:string;material:string;use:string;floors:number;gutter:string;obstructions:number;tankType:string};
export const DEFAULT_ROOF:RoofProfile={building:"Independent home",material:"Concrete",use:"Garden and toilet flushing",floors:1,gutter:"Some gutters",obstructions:0,tankType:"Above-ground plastic"};
export function parseRoof(raw:unknown):RoofProfile{
 if(!raw||typeof raw!=="object")throw Error("Invalid roof details");
 const value=raw as RoofProfile;
 for(const key of ["building","material","use","gutter","tankType"] as const)if(typeof value[key]!=="string"||value[key].length>100)throw Error("Invalid roof details");
 if(!Number.isInteger(value.floors)||value.floors<1||value.floors>50||!Number.isFinite(value.obstructions)||value.obstructions<0||value.obstructions>90)throw Error("Invalid roof details");
 return {...value};
}
export function marketEstimate(area:number,tank:number,roof:RoofProfile){
 const tankRate=roof.tankType==="Underground sump"?17:8;
 const storage=tank*tankRate;
 const gutters=roof.gutter==="All connected"?2000:Math.round(2*Math.sqrt(area)*250);
 const filter=5000,installation=6000+roof.floors*1000;
 const total=Math.round((storage+gutters+filter+installation)/500)*500;
 return {storage,gutters,filter,installation,total,low:Math.round(total*.75/500)*500,high:Math.round(total*1.35/500)*500};
}
