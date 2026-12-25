/**
 * A page outlives a script file that fails to load (2026-12-25, DECISIONS.md "One lost script file blanked the page for Google").
 *
 * The server sends every page whole, but React wipes it when one of its script files does not arrive: a file the root layout needs
 * leaves an empty <body>, one the page needs leaves the "Something went wrong" page. Googlebot drops files all the time (2 of 48 in
 * its own live test of a product page, which came out blank); a phone on a bad connection does too.
 *
 * This inline script does nothing until a /_next/ script fails. Then it keeps a copy of the page as the server sent it and puts it
 * back if the page is wiped. Links work as plain links. It never looks at who is visiting: every browser gets the same.
 * src/app/error.tsx draws the kept <main> (`keptMain`) for a failure below the root layout.
 */
export const KEPT_KEY = "__keptPage";

export const KEEP_PAGE_SCRIPT = `(function(){try{
var d=document,w=window,kept=null,puts=0;
var take=function(){var b=d.body,m=b&&b.querySelector("main");if(m&&m.querySelector("h1")){kept=b.innerHTML;w.${KEPT_KEY}=m.innerHTML}};
var check=function(){var b=d.body;if(kept&&b&&!b.querySelector("main")&&puts<3){puts++;b.innerHTML=kept}};
var on=false;
addEventListener("error",function(e){var t=e.target;
if(on||!t||t.tagName!=="SCRIPT"||(t.src||"").indexOf("/_next/")<0)return;on=true;
take();
if(d.readyState==="loading")d.addEventListener("DOMContentLoaded",take);
new MutationObserver(function(){setTimeout(check,50)}).observe(d.documentElement,{childList:true,subtree:true});
},true);
}catch(e){}})();`;

/** The <main> the server sent, when a script file failed on this page; null otherwise. */
export function keptMain(): string | null {
  if (typeof window === "undefined") return null;
  const kept = (window as unknown as Record<string, unknown>)[KEPT_KEY];
  return typeof kept === "string" && kept ? kept : null;
}
