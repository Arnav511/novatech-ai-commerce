// Fictional training catalog. Stable keys are independent of display names.
const image = (name: string) => ({
  assetPath: "/products/placeholder.svg",
  alt: `Illustration pending for ${name}`,
  approved: true,
  rightsRef: "project-original-placeholder",
});

function model(key: string, category: string, name: string, description: string,
  functionText: string, useCases: string[], specs: Record<string, unknown>,
  options: [string, string, string, number][]) {
  return {
    key, category, name, model: key, brand: "Demo Lab", synthetic: true,
    source: "Synthetic M2 fixture", reviewedOn: "2026-12-10",
    description, functionText, useCases, specs, images: [image(name)],
    variants: options.map(([sku, color, price, stock]) => ({
      sku, price, stock, currency: "INR", active: true, specs: { color },
    })),
  };
}

export const six = [
  model("K75", "keyboards", "Orbit 75", "Compact mechanical keyboard with arrow keys.",
    "Backlit keys for late-night coding.", ["programming", "gaming"],
    { layout: "75%", switches: "linear", connections: ["USB", "Bluetooth"], backlight: true },
    [["KB-BLUE","blue","3299.50",2],["KB-BLACK","black","4299.00",1],["KB-RED","red","2999.00",0]]),
  model("K100", "keyboards", "Ledger Full", "Full keyboard with a number pad.",
    "Enter spreadsheet figures using dedicated number keys.", ["office", "data entry"],
    { layout: "full", switches: "membrane", connections: ["USB"], backlight: false },
    [["KB-FULL","black","1199.00",12]]),
  model("M60", "mice", "Swift 60", "Lightweight wired mouse with six programmable buttons.",
    "Map repeated gaming commands to side buttons.", ["gaming"],
    { connections: ["USB"], handedness: "right", weight: 60, dpi: 16000, buttons: 6 },
    [["MS-SWIFT","black","2299.00",5],["MS-SNOW","white","2499.00",0]]),
  model("M92", "mice", "Desk Glide", "Wireless mouse with a symmetrical shell.",
    "Switch between a Bluetooth laptop and a receiver-connected desktop.", ["office", "study"],
    { connections: ["Bluetooth","receiver"], handedness: "both", weight: 92, dpi: 2400, buttons: 0 },
    [["MS-DESK","blue","1299.50",8]]),
  model("H10", "headphones", "Classroom Talk", "Wired headset with a boom mic.",
    "Speak during online classes without charging a battery.", ["study", "meetings"],
    { connections: ["3.5mm"], form: "on-ear", microphone: true, anc: false, battery: "inapplicable" },
    [["HP-TALK","black","1599.00",4]]),
  model("H40", "headphones", "Transit 40", "Wireless headphones with active noise cancellation.",
    "Reduce background noise during travel.", ["commuting", "music"],
    { connections: ["Bluetooth"], form: "over-ear", microphone: false, anc: true, battery: 40 },
    [["HP-TRAVEL","white","5999.00",0]]),
];
