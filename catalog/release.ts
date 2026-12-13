import {six} from "./six";

export const releaseVersion = "nova-catalog-v1";
const USB = ["USB"];
const BT = ["Bluetooth"];
const wireless = ["Bluetooth", "receiver"];
type Option = [sku:string, color:string, price:string, stock:number];

function product(key:string, category:string, name:string, description:string, useCases:string[],
  specs:Record<string,unknown>, options:Option[]) {
  const categoryName = category === "mice" ? "Mouse" : category === "keyboards" ? "Keyboard" : "Headphones";
  return {
    key, category, name, model:key, brand:"Demo Lab", synthetic:true,
    source:"Synthetic "+releaseVersion, reviewedOn:"2026-12-13",
    description, functionText:description, useCases, specs,
    images:[{assetPath:"/products/placeholder.svg",alt:categoryName+" category illustration for "+name,
      approved:true,rightsRef:"project-original-placeholder"}],
    variants:options.map(([sku,color,price,stock])=>({sku,price,stock,currency:"INR",active:true,specs:{color}})),
  };
}
function keyboard(key:string,name:string,layout:string,switches:string,connections:string[],backlight:boolean,
  description:string,purposes:string[],options:Option[]) {
  return product(key,"keyboards",name,description,purposes,{layout,switches,connections,backlight,arrowKeys:true},options);
}
function mouse(key:string,name:string,connections:string[],weight:number,dpi:number,buttons:number,handedness:string,
  quietClicks:boolean|string,description:string,purposes:string[],options:Option[]) {
  return product(key,"mice",name,description,purposes,{connections,weight,dpi,buttons,handedness,quietClicks},options);
}
function headphones(key:string,name:string,connections:string[],form:string,microphone:boolean,anc:boolean,
  battery:number|string,description:string,purposes:string[],options:Option[]) {
  return product(key,"headphones",name,description,purposes,{connections,form,microphone,anc,battery},options);
}

export const releaseCatalog = [...six,
  keyboard("K101","Base Deck","full","membrane",USB,false,
    "A wired number pad and dedicated arrow keys for spreadsheets and note taking.",["office","study"],[["KB-BASE","black","899.00",18]]),
  keyboard("K102","Signal 75","75%","linear",USB,true,
    "Compact wired board with separate arrow keys and illuminated legends.",["programming","gaming"],[["KB-SIGNAL","blue","2699.00",5],["KB-SIGNAL-W","white","2900.00",0]]),
  keyboard("K103","Paper 75","75%","membrane",BT,false,
    "Compact Bluetooth board with arrow keys for carrying between classes.",["study"],[["KB-PAPER","white","1999.00",7]]),
  keyboard("K104","Coda Full","full","linear",["USB","Bluetooth"],true,
    "Full-size board with arrow keys and a number pad for editing timelines and entering shortcut values.",["content creation","programming"],[["KB-CODA","black","6500.00",3]]),
  keyboard("K105","Keyline Full","full","membrane",wireless,false,
    "Full-size wireless board with arrow keys for a shared work desk.",["office"],[["KB-KEYLINE","black","3000.00",4]]),
  keyboard("K106","Vector 75","75%","linear",["USB","receiver"],true,
    "Compact board with arrow keys and a receiver for a dedicated gaming desk.",["gaming"],[["KB-VECTOR","red","5499.00",0]]),
  keyboard("K107","Margin 75","75%","membrane",USB,false,
    "A simple USB board with arrow keys for programming at a small desk.",["programming","study"],[["KB-MARGIN","black","1499.00",2]]),
  keyboard("K108","Studio Deck","full","linear",["USB","Bluetooth"],true,
    "Full-size board with illuminated arrow keys and a number pad for video editing shortcuts.",["content creation"],[["KB-STUDIO","white","9499.00",1],["KB-STUDIO-B","black","9999.00",0]]),

  mouse("M101","Note Point",USB,80,1200,0,"both",true,
    "Symmetrical wired mouse with quiet switches for shared study rooms.",["study","office"],[["MS-NOTE","black","699.00",20]]),
  mouse("M102","Left Arc",BT,87,3200,2,"left",false,
    "Left-handed Bluetooth mouse with two programmable side buttons.",["office"],[["MS-LEFT","blue","2499.00",2]]),
  mouse("M103","Aim 54",["USB","receiver"],54,26000,4,"right",false,
    "Lightweight mouse with four programmable buttons for game controls.",["gaming"],[["MS-AIM","white","5899.00",1],["MS-AIM-R","red","6499.00",0]]),
  mouse("M104","Hush 70",wireless,70,2400,0,"both",true,
    "Quiet-switch wireless mouse for lecture notes and everyday browsing.",["study","office"],[["MS-HUSH","white","1799.00",9]]),
  mouse("M105","Cut 96",USB,96,8000,7,"right",false,
    "Seven programmable buttons for editing and timeline shortcuts.",["content creation"],[["MS-CUT","black","3199.00",3]]),
  mouse("M106","Float 82",BT,82,3200,2,"both","unknown",
    "Symmetrical Bluetooth mouse with two programmable buttons.",["office"],[["MS-FLOAT","blue","2199.00",4]]),
  mouse("M107","Sprint 48",["receiver"],48,30000,4,"right",false,
    "Lightweight receiver mouse with four programmable controls.",["gaming"],[["MS-SPRINT","black","7999.00",0]]),
  mouse("M108","Frame 88",wireless,88,12000,6,"right",true,
    "Quiet switches and six shortcuts for a shared editing desk.",["content creation","office"],[["MS-FRAME","black","5999.00",4],["MS-FRAME-W","white","6299.00",1]]),

  headphones("H101","Campus Wire",["3.5mm"],"on-ear",true,false,"inapplicable",
    "Wired on-ear headset with a microphone for online classes.",["study","meetings"],[["HP-CAMPUS","black","899.00",10]]),
  headphones("H102","Focus 32",BT,"over-ear",true,true,32,
    "Bluetooth headset with a microphone and active noise cancellation for study breaks and calls.",["study","meetings"],[["HP-FOCUS","blue","3999.00",3],["HP-FOCUS-W","white","4299.00",0]]),
  headphones("H103","Edit Monitor",["3.5mm"],"over-ear",false,false,"inapplicable",
    "Wired listening headphones for reviewing recordings and editing audio.",["content creation","music"],[["HP-EDIT","black","2999.00",4]]),
  headphones("H104","Commuter Lite",BT,"on-ear",true,false,"unknown",
    "Lightweight Bluetooth headset for calls and music. Battery duration is unrecorded.",["commuting","music"],[["HP-LITE","white","2399.00",8]]),
  headphones("H105","Team USB",USB,"over-ear",true,false,"inapplicable",
    "Wired USB headset with a boom microphone for team chat.",["gaming","meetings"],[["HP-TEAM","black","2799.00",2]]),
  headphones("H106","Quiet 55",BT,"over-ear",true,true,55,
    "Wireless over-ear headset with active noise cancellation and a microphone.",["commuting","music"],[["HP-QUIET","black","8999.00",1],["HP-QUIET-W","white","9299.00",4]]),
  headphones("H107","Talk Desk",USB,"on-ear",true,false,"inapplicable",
    "Wired on-ear USB headset with microphone for calls.",["office","meetings"],[["HP-TALKDESK","blue","1999.00",5]]),
  headphones("H108","Arena Air",["receiver"],"over-ear",true,false,24,
    "Wireless over-ear headset with a microphone for team chat.",["gaming"],[["HP-ARENA","red","6499.00",0]]),
];
