import type {Search} from "./assistant";

type Rule={
  categories:NonNullable<Search["category"]>[];
  attribute:string;
  source:string;
  reviewed:string;
  direction?:"higher"|"lower";
};
const reviewed="2026-12-20";
const mouse="https://www.logitechg.com/en-us/shop/p/g403-hero-gaming-mouse";
// These sources illustrate concepts only. They are never evidence about a store SKU.
export const expertise={
  dpi:{categories:["mouse"],attribute:"dpi",source:mouse,reviewed},
  weight:{categories:["mouse"],attribute:"weight",direction:"lower",source:mouse,reviewed},
  connections:{categories:["mouse","keyboard","headphones"],attribute:"connections",reviewed,
    source:"https://www.logitech.com/en-us/setup/ergosetup/mouse-setup.html"},
  buttons:{categories:["mouse"],attribute:"buttons",direction:"higher",source:mouse,reviewed},
  layout:{categories:["keyboard"],attribute:"layout",reviewed,
    source:"https://www.keychron.com/blogs/news/how-many-switches-in-a-75-keyboard"},
  switches:{categories:["keyboard"],attribute:"switches",reviewed,source:"https://www.cherry.de/en-us/product/mx-board-3-0s"},
  anc:{categories:["headphones"],attribute:"anc",reviewed,source:"https://support.apple.com/en-gb/108918"},
  battery:{categories:["headphones"],attribute:"battery",direction:"higher",reviewed,source:"https://support.apple.com/en-za/121203"},
} satisfies Record<string,Rule>;

export type Concept=keyof typeof expertise;
export const lessons:Record<Concept,string>={
  dpi:"DPI is a mouse sensitivity setting. A higher setting can move the pointer farther for the same hand movement. A higher maximum alone doesn’t prove better accuracy. Choose a setting you can control.",
  weight:"Mouse weight is measured in grams. If you prefer less mass to move, compare the listed weights. There’s no single ideal weight for everyone.",
  connections:"Connectivity tells you how a device connects. A USB receiver takes up a port. Bluetooth needs a compatible host. Check the exact connection before choosing.",
  buttons:"Programmable buttons can trigger assigned actions, such as shortcuts. Check software support for the actions you need before paying for extra buttons.",
  layout:"Keyboard layout describes how the keys are arranged. A compact 75% board usually saves space by leaving out the separate number pad. Check the keys you actually use.",
  switches:"Switches register key presses. Linear switches travel smoothly without a tactile bump. A switch label alone can’t tell you how loud the whole keyboard will be.",
  anc:"Active noise cancellation (ANC) uses microphones and counter-sound to reduce outside noise. It doesn’t guarantee silence.",
  battery:"Battery life is the listed time between charges. Settings, usage and the environment can change how long a charge lasts for you.",
};

const names:Record<string,Concept>={
  dpi:"dpi","mouse dpi":"dpi","mouse weight":"weight",connectivity:"connections","programmable buttons":"buttons",
  "keyboard layout":"layout","keyboard layouts":"layout","keyboard switches":"switches","keyboard switch types":"switches",
  "switch types":"switches",anc:"anc","active noise cancellation":"anc","battery life":"battery",
};

// No product reference, no advice generation and no implied purchase intent.
export function curated(message:string):Concept|undefined {
  const text=message.toLowerCase().replace(/[?!.]$/,"").replace(/\s+/g," ").replace(/ please$/,"");
  if (/^does (?:a )?(?:higher|more) (?:maximum )?dpi (?:automatically )?(?:improve (?:my )?accuracy|make me more accurate)$/.test(text)) return "dpi";
  const key=/^(?:what is|what's|what are|(?:please )?explain|what does) (?:a |an )?([a-z ]+?)(?: mean| in simple terms)?$/.exec(text)?.[1];
  if (key && Object.hasOwn(names,key)) return names[key];
}
export function education(message:string) {
  const text=message.toLowerCase().replace(/[?!.]$/,"").replace(/\s+/g," ").replace(/ please$/,"");
  const concept=curated(message);
  if (concept) return lessons[concept];
  const key=/^(?:what is|what's|what are|(?:please )?explain|what does) (?:a |an )?([a-z ]+?)(?: mean| in simple terms)?$/.exec(text)?.[1];
  if (!key) return;
  // Leave possible item, cart, listing and compatibility questions to their own routes.
  if (/^(?:polling rate|impedance|oled|ips|refresh rate|latency|ram|vram)$/.test(key) ||
      /^(?:explain|what does) /.test(text) && !/\b(?:the|of|this|that|my|its|it|one|cart|basket|product|option|result|price|you)\b/.test(key))
    return "I don’t have a reviewed explanation for that yet. I can explain DPI, connectivity or battery life.";
}
