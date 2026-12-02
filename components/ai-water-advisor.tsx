"use client";

import { useState } from "react";
import { CloudRain, Droplets, MessageCircle, Waves, Sun, BatteryCharging } from "lucide-react";
import { openDew, DewMark } from "./dew-chat";
import { fmt, type PlanningInputs } from "@/lib/hydrology";

type AdvisorProps = {
  inputs: PlanningInputs; city: string; annualCollection: number; waterSupplied: number;
  overflow: number; demandMet: number; suggestedTank: number | null; rainfallLabel: string;
  solar: number | null; source:string; kwp: number;
};

export function AIWaterAdvisor({inputs,city,annualCollection,waterSupplied,overflow,demandMet,suggestedTank,rainfallLabel,solar,source,kwp}: AdvisorProps) {
  const [topic, setTopic] = useState(0);
  const topics = [
    { name: "My supply", icon: Droplets, value: demandMet.toFixed(1) + "%", title: "of planned demand covered", text: "Your roof can collect " + fmt(annualCollection) + " L in this modeled year. The tank delivers " + fmt(waterSupplied) + " L when your household needs it.", question: "Why does my plan supply less water than the roof collects? What change should I try first?" },
    { name: "My rainfall", icon: CloudRain, value: fmt(inputs.rain.reduce((a,b) => a+b, 0)) + " mm", title: "of rain in the modeled year", text: "This plan uses " + rainfallLabel + ". In Rainfall, you can test how supply changes in a drier year.", question: "Explain the rainfall source and seasonality in my current plan. How would I prepare for a drier year?" },
    { name: "My tank", icon: Waves, value: fmt(inputs.tank) + " L", title: "of installed capacity in the plan", text: "The model spills " + fmt(overflow) + " L in a year. " + (suggestedTank === null ? "No candidate tank supplies water under these inputs." : "A " + fmt(suggestedTank) + " L tank is the smallest tested size reaching 95% of the best tested supply."), question: "Compare my tank with the suggested capacity. What would extra storage change for this household?" },
    { name: "My solar", icon: Sun, value: solar===null?kwp.toFixed(1)+" kWp":fmt(solar)+" kWh", title: solar===null?"array size in your plan":"estimated generation per year", text: solar===null?"Analyze sunlight in Solar canopy to calculate generation for this location.":source+".", question: "Explain the solar generation estimate, its assumptions and what share of my electricity use it represents." },
    { name: "My battery", icon: BatteryCharging, value: "Backup", title: "size for your essential loads", text: "Your storage page compares the energy needed for your backup hours with selected battery capacity.", question: "Explain my battery sizing and what information is still needed to verify backup power." },
  ];
  const item = topics[topic];
  return <section className="glass-panel advisor-brief">
    <div className="advisor-host"><DewMark/><div><h2>Your plan with Dew</h2><p>A quick reading of your numbers for {city}.</p></div></div>
    <div className="brief-topics experiment-presets" role="group" aria-label="Plan briefing topic">{topics.map(({name,icon:Icon}, i) =>
      <button key={name} aria-pressed={topic === i} onClick={() => setTopic(i)}><Icon size={17}/>{name}</button>)}</div>
    <div className="brief-result" key={topic}><strong>{item.value}</strong><h3>{item.title}</h3><p>{item.text}</p></div>
    <div className="brief-actions"><button className="button primary" onClick={() => openDew(item.question)}><MessageCircle size={17}/>Discuss with Dew</button><button className="button secondary" onClick={() => openDew()}>Ask another question</button></div>
  </section>;
}
