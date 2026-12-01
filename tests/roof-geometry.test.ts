import {test} from "node:test";
import assert from "node:assert/strict";
import {outlineIsValid,calibratedArea} from "../lib/roof-geometry.ts";
test("calibration measures a concave satellite roof using a known map distance",()=>{
 const roof=[[0,0],[200,0],[200,100],[100,100],[100,200],[0,200]];
 assert.equal(outlineIsValid(roof),true);
 assert.ok(Math.abs(calibratedArea(roof,[[0,0],[100,0]],10)!-300)<1e-8);
 assert.ok(Math.abs(calibratedArea(roof.map(p=>p.map(v=>v*2)),[[0,0],[200,0]],10)!-300)<1e-8);
});
test("crossed and overlapping outlines or missing scale cannot produce an area",()=>{
 assert.equal(outlineIsValid([[0,0],[100,100],[0,100],[100,0]]),false);
 assert.equal(outlineIsValid([[0,0],[100,0],[50,0],[50,100],[0,100]]),false);
 assert.equal(calibratedArea([[0,0],[100,0],[100,100],[0,100]],[[0,0],[0,0]],10),null);
});
