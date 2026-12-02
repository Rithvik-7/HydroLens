export const supplyGroups = [
  { id: "pipes", title: "Pipes, gutters & fittings", items: "Gutters, downpipes, elbows, couplers, pipe clamps and sealant.", query: "rainwater gutter PVC pipe fittings hardware shops" },
  { id: "tank", title: "Tank & filtration", items: "Covered tank, leaf screen, first-flush diverter, filter, valves and screened overflow.", query: "rainwater harvesting filters and water tank suppliers" },
  { id: "hardware", title: "Sheets & fasteners", items: "Flashings, roofing sheets where needed, corrosion-resistant screws, washers and approved anchors.", query: "roofing sheets and fasteners hardware suppliers" },
  { id: "plumber", title: "Rainwater installers", items: "A rainwater specialist or plumber to connect the roof drains, tank and non-drinking water outlets.", query: "rainwater harvesting installation plumber" },
  { id: "structure", title: "Fabrication & carpentry", items: "An engineer and fabricator for the canopy frame, and a carpenter for optional seating or decking.", query: "steel canopy fabricator and roofing contractor" },
  { id: "solar", title: "Solar installers", items: "Panels, compatible inverter, mounting rails, electrical protection and optional battery backup.", query: "residential rooftop solar installation company" },
] as const;

export type SupplyGroup = (typeof supplyGroups)[number]["id"];
export const carpenterQuery = "carpenters and outdoor deck builders";
export type Business = {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  url: string;
  rating?: number;
  reviewCount?: number;
  attributions?: { provider: string; uri?: string }[];
};
export type SupplierArea = {
  city: string;
  region: string;
  area: string;
  pin?: { latitude: number; longitude: number };
};

export function areaLabel(area: SupplierArea) {
  return [area.area, area.city, area.region].filter(Boolean).join(", ");
}

export function mapsSearch(query: string, area: SupplierArea) {
  const location = area.pin
    ? `near ${area.pin.latitude.toFixed(5)},${area.pin.longitude.toFixed(5)}`
    : `in ${areaLabel(area)}`;
  return "https://www.google.com/maps/search/?" + new URLSearchParams({ api: "1", query: `${query} ${location}` });
}

export function directoryEndpoint() {
  if (["localhost", "127.0.0.1"].includes(window.location.hostname)) return "/api/suppliers";
  return (process.env.NEXT_PUBLIC_ADVISOR_API_URL || "https://hydrolens-advisor-rithvik7.onrender.com") + "/api/suppliers";
}

type PublicContact = Business & { groups: SupplyGroup[]; area: string; aliases: string[] };
const bengaluruContacts: PublicContact[] = [
  { id: "vishnu", groups: ["pipes", "tank"], name: "Sri Vishnu Sanitary Center", area: "K.R. Market", aliases: ["560002", "market", "sjp", "s p road", "city market", "chickpet"], address: "5 Shanta Palace, SJP Cross Road, Bengaluru 560002", phone: "+91 97311 48541", url: "https://dealer.sintexonline.com/sintex-sri-vishnu-sanitary-center-container-supplier-bus-stand-bengaluru-566758/Home" },
  { id: "rainy", groups: ["tank", "plumber"], name: "Rainy Filters / Farmland", area: "Banashankari", aliases: ["560070", "banashankari", "padmanabhanagar"], address: "260, 27th Cross, Banashankari 2nd Stage, Bengaluru 560070", phone: "+91 99966 64458", url: "https://shop.rainyfilters.com/pages/contact" },
  { id: "rn", groups: ["plumber"], name: "RN Enviro Solutions", area: "Attibele", aliases: ["562107", "attibele", "anekal", "bommasandra"], address: "Ramachandra Nagara, Attibele Industrial Area, Bengaluru 562107", phone: "+91 88848 08068", url: "https://rnrainwater.com/contact-us/" },
  { id: "roofmyworld", groups: ["hardware", "structure"], name: "RoofMyWorld", area: "Peenya", aliases: ["560058", "peenya", "dasarahalli", "jalahalli"], address: "27A, 3rd Main, Peenya 1st Stage, Bengaluru 560058", phone: "+91 77600 30099", url: "https://roofmyworld.com/contact?source=product-finder" },
  { id: "ma-fasteners", groups: ["hardware"], name: "M.A Enterprises", area: "S.P. Road", aliases: ["560002", "market", "sp road", "s p road", "chickpet"], address: "SP Road Cross, City Market, Bengaluru 560002", phone: "+91 97438 04552", url: "https://maenterprisesblr.com/contact" },
  { id: "solarsoch", groups: ["solar"], name: "Solarsoch", area: "Koramangala", aliases: ["560095", "koramangala", "ejipura"], address: "404D, KHB Colony, 5th Block, Koramangala, Bengaluru 560095", phone: "+91 96196 13720", url: "https://www.solarsoch.com/" },
];

export function publicContacts(area: SupplierArea, group: SupplyGroup) {
  if (!/^(bengaluru|bangalore)$/i.test(area.city.trim())) return [];
  const query = area.area.toLowerCase().replaceAll(".", "");
  const matchesArea = (contact: PublicContact) => contact.aliases.some(alias => query.includes(alias));
  return bengaluruContacts.filter(contact => contact.groups.includes(group))
    .sort((a, b) => Number(matchesArea(b)) - Number(matchesArea(a)))
    .map(contact => ({ ...contact, local: matchesArea(contact) }));
}
