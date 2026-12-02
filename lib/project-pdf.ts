import { jsPDF } from "jspdf";
import { paybackLabel, percent, type CashFlow } from "./finance";
import { fmt } from "./hydrology";
import { hybridReturn, type SolarReturn } from "./solar-finance";
import { areaLabel, carpenterQuery, mapsSearch, publicContacts, supplyGroups, type SupplierArea } from "./supplies";

export type ProjectReport = {
  site: SupplierArea;
  building: string;
  grossRoof: number;
  catchment: number;
  tank: number;
  tankType: string;
  waterUse: string;
  waterSupply: number;
  waterDemand: number;
  rainfall: string;
  panels: number;
  solarKwp: number;
  direction: string;
  tilt: number;
  generation: number;
  solarSource: string;
  electricityDemand: number;
  batteryUnits: number;
  backupHours: number;
  years: number;
  water: CashFlow;
  solar: SolarReturn;
};

const navy = "#17263d";
const ink = "#24344b";
const muted = "#495a6f";
const gold = "#ffcf89";
const line = "#d4dbe3";
const width = 174;
const margin = 18;
const inr = (value: number) => "INR " + fmt(value);
const area = (value: number) => value.toLocaleString("en-IN", { maximumFractionDigits: 1 }) + " sq m";

function cashResult(net: number, years: number) {
  if (Math.round(net) < 0) return `${inr(-net)} still to recover after ${years} years`;
  return Math.round(net) === 0 ? `Break-even after ${years} years` : `${inr(net)} net savings after ${years} years`;
}

export function projectPdf(plan: ProjectReport) {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  doc.setProperties({ title: "HydroLens | Solar & Rainwater Blueprint", subject: "Home project plan", creator: "HydroLens" });

  function text(value: string, x: number, y: number, size = 10.5, color = ink, style = "normal") {
    doc.setFont("helvetica", style).setFontSize(size).setTextColor(color).text(value, x, y);
  }

  function paragraph(value: string, x: number, y: number, maxWidth = width, size = 10.5, color = ink, maxLines = 5) {
    // Location names and street addresses can use local scripts. Let the
    // browser shape those lines when the PDF's built-in font lacks the glyphs.
    if (/[^\u0000-\u00ff–—‘’“”]/.test(value) && typeof document !== "undefined") {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const scale = 6;
        const font = `${size / 2.83465 * scale}px sans-serif`;
        const lines: string[] = [];
        ctx.font = font;
        for (const word of value.split(/\s+/)) {
          const index = lines.length - 1;
          const next = [lines[index], word].filter(Boolean).join(" ");
          if (index < 0 || ctx.measureText(next).width > maxWidth * scale) lines.push(word);
          else lines[index] = next;
        }
        const height = Math.min(maxLines, lines.length) * 5;
        canvas.width = Math.round(maxWidth * scale);
        canvas.height = Math.round(height * scale);
        ctx.font = font;
        ctx.fillStyle = color;
        lines.slice(0, maxLines).forEach((content, i) => ctx.fillText(content, 0, (i * 5 + 3.7) * scale, canvas.width));
        doc.addImage(canvas, "PNG", x, y - 3.7, maxWidth, height);
        return y + height;
      }
    }
    doc.setFont("helvetica", "normal").setFontSize(size).setTextColor(color);
    const lines = (doc.splitTextToSize(value, maxWidth) as string[]).slice(0, maxLines);
    doc.text(lines, x, y, { lineHeightFactor: 1.35 });
    return y + lines.length * 5;
  }

  function heading(label: string, y: number) {
    text(label, margin, y, 14, navy, "bold");
  }

  function page(number: number, label: string, title: string) {
    if (number > 1) doc.addPage();
    doc.setFillColor(navy).rect(0, 0, 210, 56, "F");
    doc.setDrawColor(gold).setLineWidth(.6).circle(182, 24, 8);
    doc.setDrawColor("#77859c").ellipse(182, 24, 17, 11);
    text("HYDROLENS   /   " + label.toUpperCase(), margin, 21, 10, gold, "bold");
    text(title, margin, 41, 25, "#ffffff", "bold");
    doc.setDrawColor(line).setLineWidth(.35).line(margin, 279, 192, 279);
    text("HydroLens  /  Home project blueprint", margin, 286, 9, muted);
    text(`${number} / 3`, 183, 286, 9, muted);
  }

  function links(label: string, url: string, x: number, y: number) {
    doc.setFont("helvetica", "bold").setFontSize(9.5).setTextColor("#14544c");
    doc.textWithLink(label, x, y, { url });
  }

  page(1, "Site & supply", "Your solar & rainwater plan");
  const pinLabel = plan.site.pin
    ? ` · Pin ${plan.site.pin.latitude.toFixed(5)}, ${plan.site.pin.longitude.toFixed(5)}`
    : "";
  const siteBottom = paragraph(areaLabel(plan.site) + pinLabel, margin, 67, width, 11, muted, 4);
  const yCards = Math.max(siteBottom + 9, 83);
  [
    { label: "Total roof", value: area(plan.grossRoof), sub: plan.building },
    { label: "Connected catchment", value: area(plan.catchment), sub: "Roof and panels draining to tank" },
    { label: "Solar canopy", value: plan.solarKwp.toFixed(2) + " kWp", sub: `${plan.panels} panels · ${plan.direction}, ${plan.tilt}° tilt` },
  ].forEach((card, i) => {
    const x = margin + i * 59;
    doc.setFillColor("#ecf1f6").roundedRect(x, yCards, 56, 29, 2, 2, "F");
    text(card.label, x + 3.5, yCards + 7, 9, muted, "bold");
    text(card.value, x + 3.5, yCards + 17, 15, navy, "bold");
    paragraph(card.sub, x + 3.5, yCards + 23, 49, 8.5, muted, 2);
  });
  const ySupply = yCards + 43;
  heading("What your home could use", ySupply);
  const waterShare = plan.waterDemand ? percent(100 * plan.waterSupply / plan.waterDemand) : "No demand entered";
  const electricityShare = plan.solar.coverage === null ? "No demand entered" : percent(plan.solar.coverage);
  text("RAINWATER", margin, ySupply + 12, 10, "#14544c", "bold");
  text(fmt(plan.waterSupply) + " L/year supplied", margin, ySupply + 22, 14, navy, "bold");
  paragraph(`${waterShare} of planned demand (${fmt(plan.waterDemand)} L/year). ${fmt(plan.tank)} L tank. Intended use: ${plan.waterUse}.`, margin, ySupply + 30, 80);
  text("ELECTRICITY", 108, ySupply + 12, 10, "#805225", "bold");
  text(fmt(plan.solar.used) + " kWh/year used", 108, ySupply + 22, 14, navy, "bold");
  paragraph(`${electricityShare} of household demand (${fmt(plan.electricityDemand)} kWh/year). Estimated generation: ${fmt(plan.generation)} kWh/year.`, 108, ySupply + 30, 84);

  const yFlow = ySupply + 60;
  heading("How the system fits together", yFlow);
  const pathways = [
    ["Rain on panels and roof", "Gutters, first flush and filter", `${fmt(plan.tank)} L tank`],
    ["Sun on solar panels", "Inverter and protection", "Home / optional battery"],
  ];
  pathways.forEach((stages, row) => stages.forEach((stage, i) => {
    const x = margin + i * 60;
    const y = yFlow + 7 + row * 14;
    doc.setFillColor(row ? "#fbefd9" : "#e2f1ed").roundedRect(x, y, 54, 10, 1.5, 1.5, "F");
    text(stage, x + 3, y + 6.3, 8.5, navy, "bold");
    if (i < 2) doc.setDrawColor(muted).setLineWidth(.3).line(x + 54, y + 5, x + 60, y + 5);
  }));
  paragraph(`Planning inputs: ${plan.rainfall}. ${plan.solarSource}.`, margin, yFlow + 40, width, 9, muted, 3);

  page(2, "Installation & cost", "What to build and budget");
  const waterDevice = plan.tankType.replaceAll("–", "-");
  const steps = [
    ["Confirm the roof and canopy", "Ask an engineer and fabricator to check roof capacity, anchoring, access and clearance. Verify which roof areas drain into the system."],
    ["Route and store the rain", `Have a plumber connect gutters, downpipes, leaf screen, first flush and filter to the ${fmt(plan.tank)} L ${waterDevice.toLowerCase()} tank. Fit a screened overflow and a dedicated non-drinking outlet.`],
    ["Solar installation", plan.panels ? `Confirm the ${plan.panels}-panel layout, inverter and protection with the installer. ${plan.batteryUnits ? `The backup plan uses ${plan.batteryUnits} ${plan.batteryUnits === 1 ? "battery unit" : "battery units"} and targets ${plan.backupHours} hours. Ask for an inclusive quote.` : "Request a separate quote if you want battery backup."}` : "Your current plan has zero panels. Choose a panel layout in HydroLens if you want to include solar."],
  ];
  let y = 69;
  steps.forEach(([title, details]) => {
    text(title, margin, y, 11.5, navy, "bold");
    y = paragraph(details, margin, y + 6, width, 10, ink, 3) + 8;
  });
  heading("Investment and payback", y + 1);
  y += 11;
  const combined = hybridReturn(plan.water, plan.solar);
  const costRows = [
    ["Rainwater upfront after confirmed support", inr(plan.water.upfront)],
    ["Solar installation before support", inr(plan.solar.installation)],
    [plan.solar.mode === "estimate" ? "Estimated solar subsidy if approved" : "Solar support applied", inr(plan.solar.support)],
    ["Solar upfront after selected support", inr(plan.solar.upfront)],
    ["Combined upfront after selected support", inr(combined.upfront)],
    [combined.annual < 0 ? "First-year upkeep beyond savings" : "First-year savings after upkeep", inr(Math.abs(combined.annual))],
    ["Combined payback", combined.payback === null ? `Beyond ${plan.years} years` : paybackLabel(combined.payback).replace("₹", "INR ")],
  ];
  costRows.forEach(([label, value], i) => {
    if (i % 2 === 0) doc.setFillColor("#ecf1f6").rect(margin, y - 4.5, width, 7.5, "F");
    text(label, margin + 2.5, y, 10);
    text(value, 140, y, 10, navy, "bold");
    y += 7.5;
  });
  y += 4;
  text(cashResult(combined.net, plan.years), margin, y, 12.5, navy, "bold");
  if (plan.solar.mode === "estimate" && plan.solar.support > 0) {
    y = paragraph("Without the estimated solar subsidy: " + cashResult(combined.net - plan.solar.support, plan.years) + ".", margin, y + 7, width, 9.5, muted) + 4;
  } else y += 11;
  paragraph("Ask for an itemised site quote, including installation, canopy work and any battery. Check subsidy eligibility and local requirements before work starts.", margin, y, width, 9.5, muted, 3);
  links("PM Surya Ghar portal", "https://pmsuryaghar.gov.in/", margin, 268);
  links("Rainwater installation guidance", "https://cgwb.gov.in/old_website/Manuals-Guidelines.html", 93, 268);

  page(3, "Shopping & contacts", "What to buy and who to call");
  y = 67;
  for (const group of supplyGroups) {
    text(group.title, margin, y, 10.5, navy, "bold");
    links("Find nearby", mapsSearch(group.query, plan.site), 170, y);
    paragraph(group.items, margin, y + 5, 148, 9, muted, 2);
    y += 16;
  }
  links("Find local carpenters", mapsSearch(carpenterQuery, plan.site), margin, y - 1);
  const contacts = [...new Map(supplyGroups.flatMap(group => publicContacts(plan.site, group.id)).map(contact => [contact.id, contact])).values()];
  if (contacts.length) {
    heading("Public business contacts", y + 12);
    y += 20;
    contacts.forEach((contact, i) => {
      const x = margin + (i % 2) * 89;
      const row = y + Math.floor(i / 2) * 25;
      text(contact.name, x, row, 9.5, navy, "bold");
      paragraph(contact.address || "", x, row + 5, 84, 8.2, muted, 2);
      if (contact.phone) links(contact.phone, "tel:" + contact.phone.replace(/[^+\d]/g, ""), x, row + 15);
      links("Contact page", contact.url, x + 45, row + 15);
    });
    y += Math.ceil(contacts.length / 2) * 25;
  }
  paragraph("Open the local links for current listings and ratings. Call to confirm availability, service area, scope and prices before ordering.", margin, Math.min(y + 6, 267), width, 9.5, muted, 2);
  return doc;
}
