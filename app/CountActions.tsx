"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {today} from "../lib/shared";
import {campaignFrom,validPost} from "../lib/creative";
import { stages,blockers,originGroup, screens, labels, type Metric } from "../lib/metrics";
let queue: Metric[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
function flush() {
  clearTimeout(timer);
  if (!queue.length) return;
  const events = queue.splice(0, 30);
  void fetch("/api/movva", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "track", events }),
    credentials: "omit",
    keepalive: true,
  }).catch(() => {});
}
export function optedOut(){
  return (
    navigator.doNotTrack === "1" ||
    (navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl
  );
}
const sourceKey="movva:organic";
function countPost(campaign:string,event:"visit"|"return7"){
  void fetch("/api/movva",{method:"POST",headers:{"Content-Type":"application/json"},
    credentials:"omit",keepalive:true,body:JSON.stringify({action:"organicMetric",campaign,event})}).catch(()=>{});
}
export function creativeSource(onEntry=false){
  if(optedOut())return null;
  const link=onEntry?campaignFrom(location.search):null;
  try{
    const [old,at]=(sessionStorage.getItem(sourceKey)||"").split(":");
    const current=Date.now()-Number(at)<1800000?validPost(old):null;
    if(link&&link!==current){
      sessionStorage.setItem(sourceKey,link+":"+Date.now());
      countPost(link,"visit");
    }
    return link||current;
  }catch{return null}
}
export function registeredVia(campaign:string){
  if(optedOut())return;
  try{localStorage.setItem(sourceKey,campaign+":"+today())}catch{}
}
function returns(){
  if(optedOut()||document.hidden)return;
  try{
    const day=today(), key="movva:firstDay";
    const [post,signup]=(localStorage.getItem(sourceKey)||"").split(":");
    const age=(Date.parse(day)-Date.parse(signup))/86400000;
    if(validPost(post)&&age>=7){
      localStorage.removeItem(sourceKey);
      if(age===7)countPost(post,"return7");
    }
    const first=localStorage.getItem(key);
    if(!first){localStorage.setItem(key,day);track("firstDevice");return}
    const days=(Date.parse(day)-Date.parse(first))/86400000;
    if((days===7||days===30)&&!localStorage.getItem(key+days)){
      localStorage.setItem(key+days,"1");
      track(days===7?"return7":"return30");
    }
  }catch{/* Não medir retornos quando o armazenamento está bloqueado. */}
}
// Keep the visit in this tab only. The server receives counters, never a session ID.
let visit:{day:string;at:number;seen:Metric[]}|undefined;
export function step(key:keyof typeof stages|keyof typeof blockers){
  if(optedOut()) return;
  const now=Date.now(),day=today();
  if(!visit){
    try{visit=JSON.parse(sessionStorage.getItem("movva:steps")||"null")}catch{}
  }
  if(!visit || visit.day!==day || now-visit.at>=1800000 || !Array.isArray(visit.seen)) visit={day,at:now,seen:[]};
  visit.at=now;
  const order=Object.keys(stages) as Metric[];
  const through=order.indexOf(key);
  // A restored/autofilled form may submit without firing input.
  for(const metric of through<0?[key]:order.slice(0,through+1)){
    if(!visit.seen.includes(metric)){visit.seen.push(metric);track(metric)}
  }
  try{sessionStorage.setItem("movva:steps",JSON.stringify(visit))}catch{}
}
export function track(metric: Metric) {
  if(optedOut())return;
  queue.push(metric);
  if (queue.length === 1) timer = setTimeout(flush, 900);
  if (queue.length >= 30) flush();
}
export function useScreen(tab: number) {
  useEffect(() => {
    const id = setTimeout(() => {
      if (screens[tab]) track(screens[tab]);
    }, 150);
    return () => clearTimeout(id);
  }, [tab]);
}
let entered = false;
export default function CountActions() {
  const path = usePathname();
  useEffect(() => {
    if (!path || path.startsWith("/admin")) return;
    const page = (
      {
        "/organizadora": "organizer",
        "/parceiros": "partner",
        "/patrocinar": "proposal",
        "/contato": "contact",
        "/desafio": "shared",
      } as Record<string, Metric>
    )[path];
    const id = setTimeout(() => {
      returns();
      if (!entered) {
        creativeSource(true);
        entered = true;
        track(
          originGroup(
            new URLSearchParams(location.search).get("utm_source"),
            document.referrer,
            location.hostname,
          ),
        );
        track(
          matchMedia("(display-mode: standalone)").matches ||
            (navigator as Navigator & { standalone?: boolean }).standalone
            ? "standalone"
            : /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ||
                (navigator.maxTouchPoints > 1 &&
                  navigator.platform === "MacIntel")
              ? "mobile"
              : "desktop",
        );
      }
      if (page) track(page);
    }, 160);
    function observe(e: Event) {
      const el =
        e.target instanceof Element
          ? e.target.closest<HTMLElement>("[data-metric]")
          : null;
      if (!el || !e.isTrusted) return;
      const key = el.dataset.metric as Metric;
      if (!Object.hasOwn(labels, key)) return;
      if (
        el.matches("select,input")
          ? e.type !== "change" || !(el as HTMLInputElement).value.trim()
          : e.type !== "click"
      )
        return;
      if (el.tagName === "SUMMARY" && el.parentElement?.hasAttribute("open"))
        return;
      track(key);
    }
    function hide() {
      if (document.hidden) flush();
      else returns();
    }
    document.addEventListener("click", observe, true);
    document.addEventListener("change", observe, true);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", flush);
    return () => {
      clearTimeout(id);
      document.removeEventListener("click", observe, true);
      document.removeEventListener("change", observe, true);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [path]);
  return null;
}
