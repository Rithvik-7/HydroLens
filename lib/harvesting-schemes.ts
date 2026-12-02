import type { PlanningLocation } from "./weather";

type Source = { label: string; url: string };
type Scheme = {
  id: "bengaluru" | "delhi" | "pune";
  authority: string;
  title: string;
  description: string;
  nextStep: string;
  sources: Source[];
};

export const NATIONAL_PROGRAM = {
  title: "Catch the Rain",
  authority: "Ministry of Jal Shakti",
  description: "The 2026 Jal Sanchay Jan Bhagidari campaign coordinates community rainwater harvesting and groundwater recharge with state and local authorities. Ask your local authority about projects or support in your area.",
  source: { label: "Ministry announcement", url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2295541&lang=2&reg=48" },
};

const bangalore: Scheme = {
  id: "bengaluru",
  authority: "Bengaluru · BWSSB",
  title: "Rainwater harvesting requirements",
  description: "Section 225 of the Greater Bengaluru Governance Act refers building projects to the BWSSB Act and its rainwater harvesting rules. Section 72A specifies a 108 m² site threshold for proposed buildings. Existing buildings have separate provisions starting at 216 m² of site area. Check the plot area on your property record. The roof area entered here sizes the collection system.",
  nextStep: "Ask BWSSB which storage or recharge requirements apply to your property and whether it offers any current local support. The plan assigns no automatic payment for compliance.",
  sources: [
    { label: "Greater Bengaluru Act, §225", url: "https://www.indiacode.nic.in/bitstream/123456789/21664/1/36_of_2025_%28e%29.pdf" },
    { label: "BWSSB amendment, section 72A", url: "https://prsindia.org/files/bills_acts/acts_states/karnataka/1964/1964KR36.pdf#page=84" },
    { label: "BWSSB portal", url: "https://mybwssb.org/home" },
  ],
};
const delhi: Scheme = {
  id: "delhi",
  authority: "National Capital Territory · Delhi Jal Board",
  title: "Water bill rebate and installation assistance",
  description: "Delhi’s 2025–26 Economic Survey reports a 10% water bill rebate for DJB consumers with a functioning rainwater harvesting system on plots of 100 m² or more. The 2022 DJB charter also lists installation assistance of up to ₹25,000 for plots from 100 m² to under 500 m² and up to ₹50,000 from 500 m², capped at half of eligible installation cost.",
  nextStep: "Ask Delhi Jal Board to confirm current grant terms and availability before spending. Check the inspection and adequacy certificate requirements for the rebate.",
  sources: [
    { label: "Delhi Economic Survey, §10.3–10.4", url: "https://delhiplanning.delhi.gov.in/sites/default/files/2026-03/economic_survey_english_0.pdf" },
    { label: "DJB Charter, financial assistance", url: "https://delhijalboard.delhi.gov.in/sites/default/files/Jalboard/pdf_files/citizen_s_charter_2022.pdf" },
    { label: "DJB rainwater harvesting cell", url: "https://delhijalboard.delhi.gov.in/doit/tab-content/rain-water-harvesting" },
  ],
};
const pune: Scheme = {
  id: "pune",
  authority: "Pune · Pune Municipal Corporation",
  title: "Residential property tax rebate",
  description: "PMC lists a 5% concession on eligible municipal taxes for one qualifying project such as rainwater harvesting, and 10% in total for two qualifying projects. The tax base excludes water and government taxes.",
  nextStep: "Check your eligible tax amount and the payment deadline with PMC. Its portal lists a rainwater harvesting application form.",
  sources: [
    { label: "PMC concession rules", url: "https://propertytax.punecorporation.org/faq.html" },
    { label: "PMC forms", url: "https://propertytax.punecorporation.org/index.aspx" },
  ],
};

export function localScheme({ name, region }: PlanningLocation): Scheme | undefined {
  const city = name.trim().toLowerCase();
  const state = region.trim().toLowerCase();
  if (["bengaluru", "bangalore"].includes(city) && state === "karnataka") return bangalore;
  if (["delhi", "new delhi"].includes(city) && state.includes("delhi")) return delhi;
  if (city === "pune" && state === "maharashtra") return pune;
}

export function schemeSearch({ name, region }: PlanningLocation) {
  const url = new URL("https://www.google.com/search");
  url.searchParams.set("q", [name, region, "rooftop rainwater harvesting government subsidy rebate property tax water bill",
    "(site:gov.in OR site:nic.in OR site:punecorporation.org OR site:mybwssb.org)"].filter(Boolean).join(" "));
  return url.href;
}

export function potentialSchemeBenefit(city: "delhi" | "pune", plotArea: number, eligibleCost: number, eligibleAnnualAmount: number, twoPuneProjects = false) {
  if (city === "pune") return { grant: 0, rebate: eligibleAnnualAmount * (twoPuneProjects ? .10 : .05) };
  if (plotArea < 100) return null;
  return { grant: Math.min(eligibleCost * .5, plotArea < 500 ? 25_000 : 50_000), rebate: eligibleAnnualAmount * .1 };
}
