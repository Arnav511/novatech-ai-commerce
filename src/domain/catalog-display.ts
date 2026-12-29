// Q4. Display values shared with the browser must not pull in the catalog schemas.
export const purposeNames: Record<string,string> = {
  gaming:"Gaming", programming:"Coding", study:"Studying", office:"Productivity",
  "content creation":"Content creation", "data entry":"Data entry", meetings:"Meetings",
  commuting:"Commuting", music:"Music",
};

export function formatPrice(paise:bigint) {
  return "₹"+(paise/100n).toLocaleString("en-IN")+"."+(paise%100n).toString().padStart(2,"0");
}
