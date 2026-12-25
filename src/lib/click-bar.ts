/**
 * A thin bar at the top of the window from a click on one of our links until the next page is there (2026-12-25, DECISIONS.md "A
 * click answers at once"). Links are not fetched ahead (cost), so for 0.2 to 1 s after a click, more on a slow line, nothing on the
 * screen said it had worked.
 *
 * Inline in <head>, no library: it works before the page's scripts have loaded. The bar only appears after 120 ms, so a quick page
 * never flashes it. It is fixed and takes no space. A click that opens the quick view, a menu or a new tab draws nothing.
 */
export const CLICK_BAR_ID = "click-bar";

export const CLICK_BAR_SCRIPT = `(function(){try{
var d=document,w=window,bar=null,timer=0,poll=0,from="";
var page=function(u){return u.split("#")[0]};
var stop=function(){clearTimeout(timer);clearInterval(poll);timer=poll=0;if(bar){bar.remove();bar=null}};
var draw=function(){
bar=d.createElement("div");bar.id="${CLICK_BAR_ID}";bar.setAttribute("aria-hidden","true");
var calm=w.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
bar.style.cssText="position:fixed;top:0;left:0;height:3px;width:100%;z-index:2147483000;pointer-events:none;background:rgb(var(--brand));transform-origin:0 50%;transform:scaleX("+(calm?1:.08)+");transition:"+(calm?"none":"transform 8s cubic-bezier(.05,.7,.1,1)");
d.documentElement.appendChild(bar);
if(!calm){bar.getBoundingClientRect();bar.style.transform="scaleX(.92)"}
};
var start=function(){
stop();from=page(location.href);var at=Date.now();
timer=setTimeout(draw,120);
poll=setInterval(function(){if(page(location.href)!==from||Date.now()-at>20000)stop()},50);
};
addEventListener("click",function(e){
var t=e.target,a=t&&t.closest&&t.closest("a[href]");
if(!a||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.hasAttribute("download")||(a.target&&a.target!=="_self"))return;
if(a.origin!==location.origin||page(a.href)===page(location.href))return;
var b=t.closest("button,input,select,label,[role=button]");if(b&&a.contains(b))return;
var seen=0;
a.addEventListener("click",function(x){if(seen++||x!==e||x.defaultPrevented)return;start()},{capture:true,once:true});
},true);
addEventListener("pageshow",stop);addEventListener("popstate",stop);
}catch(e){}})();`;
