// Shared display vocabulary. Purchase authorization has its own narrower grammar.
export const ordinals=["first","second","third","fourth","fifth"];
export const counts=["zero","one","two","three","four","five","six","seven","eight","nine","ten",
  "eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen","twenty"];

export function rankNumber(before:string,word:string) {
  if (!/^(?:number|option|result|item)$/.test(before)) return;
  if (/^\d+$/.test(word)) return Number(word);
  if (counts.includes(word)) return counts.indexOf(word);
}

export function normalizeRanks(s:string) {
  return s.toLowerCase().replace(/\brunner[- ]up\b/g,"second")
    .replace(/\b(\d+)(?:st|nd|rd|th)\b|#(\d+)/g,(_,n,k)=>"number "+(n??k));
}

// Extracting cues is useful for reconciliation, never sufficient for routing.
export function positions(words:string[]) {
  return words.flatMap((word,i)=>{
    const n=ordinals.indexOf(word);
    if (n>=0) return [n+1];
    const rank=rankNumber(words[i-1],word);
    return rank===undefined?[]:[rank];
  });
}

// Consume the whole noun phrase, including the optional display noun.
// Bare cardinal numbers can be quantities. Accept only well-formed numeric ordinals.
export function completeRank(phrase:string) {
  const subject=phrase.replace(/^the /,"");
  const numeric=/^(1st|2nd|3rd|[45]th)(?: one| option| item| product| result)?$/.exec(subject);
  if (numeric) return Number(numeric[1][0]);
  if (/\d+(?:st|nd|rd|th)\b/.test(subject)) return;
  const label=normalizeRanks(subject);
  const words=label.split(" ");
  const ordinal=ordinals.indexOf(words[0]);
  if (ordinal>=0 && (words.length===1 || words.length===2 && /^(one|option|item|product|result)$/.test(words[1])))
    return ordinal+1;
  const numbered=/^(?:(?:option|result|item) )?number (\w+)$/.exec(label);
  if (numbered) return rankNumber("number",numbered[1]);
  if (words.length===2) return rankNumber(words[0],words[1]);
}
