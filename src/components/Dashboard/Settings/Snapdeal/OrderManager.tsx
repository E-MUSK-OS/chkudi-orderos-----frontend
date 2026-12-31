"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { request, name, type Seller } from "./settings";

type Line={suborderCode:string;siReferenceCode?:string;siStatusCode?:string;orderCode?:string;supc:string;skuCode?:string;
  productName?:string;price:number|string;cancelled?:boolean;completed?:boolean;cancellationReason?:string;
  item?:{sellerSku:string;productName:string}};
type Parcel={packageReferenceCode:string;invoiceNumber?:string;manifestCode?:string;items:Line[];
  mode?:string;awbNo?:string;order?:{status:string;trackingId?:string;fulfillmentChannel:string}};
type Listing={orders?:Parcel[];packages?:Parcel[];more?:boolean;sheets?:{code:string;status:string;count:number}[];
  poll?:{intervalMinutes:number|null};config?:{fulfilmentModes:{fulfilmentModelCode:string}[]}};
type Result={downloadLink?:string;handOverCode?:string;pending?:boolean};
const feeds=["Imported","New","Pending","Processing","Completed","Cancelled","Handovers"];
const control="max-w-full min-w-0 rounded-xl border border-[#BAAA93]/70 bg-white px-3 py-2 dark:bg-[#273138]";
const writable=["DROPSHIP","ONESHIP","OCPLUS","VENDOR_SELF"];
const labels:Record<string,string>={invoice:"Set invoice",imei:"Set IMEI or serial",tracking:"Update tracking",outOfStock:"Mark out of stock",print:"Print invoice and label",reprint:"Reprint documents",delivered:"Confirm delivery",handover:"Create or add to handover",printHandover:"Print handover",reprintHandover:"Reprint handover"};
const fields:Record<string,string[]>={invoice:["invoiceCode"],imei:["suborderCode","value"],outOfStock:["suborderCode"],tracking:["courierName","trackingNumber","trackingLink"],delivered:["comment"],handover:["handOverCode"]};
type Target={mode:string;parcel?:Parcel;sheet?:string;actions:string[]};

export default function OrderManager({seller,close}:{seller:Seller;close:()=>void}) {
  const base="/marketplace-accounts/snapdeal/"+seller.id+"/orders";
  const [feed,setFeed]=useState("Imported");
  const [mode,setMode]=useState("");
  const [modes,setModes]=useState<string[]>([]);
  const [page,setPage]=useState(1);
  const [sheet,setSheet]=useState("");
  const [version,reload]=useState(0);
  const [listing,setListing]=useState<Listing>();
  const [interval,setIntervalValue]=useState(0);
  const [target,setTarget]=useState<Target>();
  const [action,setAction]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [link,setLink]=useState("");

  useEffect(()=>{
    let live=true;
    async function load(){
      setError(""); setListing(undefined);
      try{
        const q=new URLSearchParams({page:String(page)});
        let path="";
        if(feed==="Handovers"){
          if(!mode)return;
          q.set("mode",mode); if(sheet)q.set("handOverCode",sheet);
          path="/handovers";
        }else if(feed!=="Imported"){
          q.set("feed",feed.toLowerCase());path="/live";
        }
        const data=await request<Listing>(base+path+"?"+q);
        if(!live)return;
        setListing(data);
        if(feed==="Imported"){
          setIntervalValue(data.poll?.intervalMinutes||0);
          setModes(data.config?.fulfilmentModes.map(r=>r.fulfilmentModelCode)||[]);
        }
      }catch(e){if(live)setError(e instanceof Error?e.message:"Could not load orders.");}
    }
    void load();
    return ()=>{live=false};
  },[base,feed,mode,sheet,page,version]);

  async function send(path:string,body:object,message:string){
    setError("");setLink("");setBusy(true);
    try{
      const data=await request<Result>(base+path,path==="/polling"?"PATCH":"POST",body);
      if(data?.downloadLink)setLink(data.downloadLink);
      toast.success(message+(data?.handOverCode?" "+data.handOverCode:"")+(data?.pending?" More pages remain. Resume with Sync orders.":""));
      setTarget(undefined); reload(v=>v+1);
    }catch(e){setError(e instanceof Error?e.message:"Request failed.");}
    finally{setBusy(false);}
  }
  function choose(value:Target){
    setError(""); setLink(""); setTarget(value);setAction(value.actions[0]);
  }
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!target)return;
    const input=Object.fromEntries(new FormData(event.currentTarget));
    if(!input.handOverCode)delete input.handOverCode;
    const body={...input,action,confirm:true,mode:target.mode,
      ...(target.parcel?{packageReferenceCode:target.parcel.packageReferenceCode}:{handOverCode:target.sheet}),
      ...(action==="handover"&&{packed:true}),
      ...(action==="reprint"&&sheet&&{source:"handover",handOverCode:sheet}),
      ...(action==="reprint"&&(feed==="Completed"||target.parcel?.items.every(i=>i.completed))&&{source:"completed"})};
    void send("/actions",body,"Snapdeal accepted the action.");
  }
  function actions(p:Parcel,m:string){
    if(!writable.includes(m))return [];
    const all=(...states:string[])=>p.items.every(i=>!i.cancelled&&states.includes(i.siStatusCode||""));
    const result:string[]=[];
    if(all("PFF"))result.push("print","invoice","imei","outOfStock",...(m==="VENDOR_SELF"?["tracking"]:[]));
    if(all("PRNT","MFG","AHOS","ASTN","BARP","SHP","FFD"))result.push("reprint");
    if(all(m==="OCPLUS"?"BARP":"PRNT"))result.push("handover");
    if(m==="VENDOR_SELF"&&all("SHP"))result.push("delivered");
    return result;
  }
  const rows=listing?.orders||listing?.packages;
  return <Modal open size="4xl" title="Snapdeal orders" description={name(seller)+" · "+seller.connection?.environment}
    onClose={()=>{if(!busy)close()}}>
    <div className="space-y-4 py-2 text-sm">
      {error&&<p role="alert" className="rounded-xl bg-red-500/10 p-3 text-red-700 dark:text-red-300">{error} {target && "Check Snapdeal before retrying."}</p>}
      {link&&<a href={link} target="_blank" rel="noreferrer" className="block font-bold underline">Open Snapdeal document</a>}
      {target?<form onSubmit={submit} className="grid gap-4">
        <strong>{target.mode} · {target.parcel?.packageReferenceCode||target.sheet}</strong>
        <label className="grid gap-2">Seller action
          <select className={control} value={action} onChange={e=>setAction(e.target.value)}>
            {target.actions.map(key=><option key={key} value={key}>{labels[key]}</option>)}
          </select>
        </label>
        <fieldset key={action} disabled={busy} className="grid gap-3">
          {fields[action]?.map(key=><label key={key} className="grid gap-1">
            {key==="handOverCode"?"Handover code (leave empty to create)":key==="value"?"IMEI or serial number":key.replace(/([A-Z])/g," $1")}
            {key==="suborderCode"?<select className={control} name={key} required>
              {target.parcel?.items.map(i=><option key={i.suborderCode}>{i.suborderCode}</option>)}
            </select>:<input className={control} type={key==="trackingLink"?"url":"text"} autoComplete="off" name={key} required={key!=="handOverCode"}/>}
          </label>)}
          <label className="flex items-start gap-2"><input type="checkbox" required className="mt-1"/>
            {action==="handover"?"I have packed the order and completed any required barcode steps.":action==="outOfStock"?"Mark this suborder out of stock. Snapdeal may charge a penalty.":"Confirm this action on Snapdeal. Printing can change the order state."}</label>
        </fieldset>
        <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" fullWidth={false} disabled={busy} onClick={()=>{setError("");setTarget(undefined)}}>Cancel</Button>
          <Button fullWidth={false} loading={busy} type="submit">{labels[action]}</Button></div>
      </form>:<>
        <div className="flex flex-wrap gap-3">
          <select aria-label="Order view" className={control} value={feed} onChange={e=>{setFeed(e.target.value);setSheet("");setPage(1);setLink("")}}>
            {feeds.map(f=><option key={f}>{f}</option>)}
          </select>
          {feed==="Handovers"&&<select aria-label="Handover mode" className={control} value={mode} onChange={e=>{setMode(e.target.value);setSheet("");setPage(1)}}>
            <option value="">Select mode</option>{writable.filter(m=>!modes.length||modes.includes(m)).map(m=><option key={m}>{m}</option>)}
          </select>}
          {sheet&&<button className="underline" onClick={()=>setSheet("")}>Back to handovers</button>}
          <button className="ml-auto underline" onClick={()=>reload(v=>v+1)}>Refresh</button>
        </div>
        {feed==="Imported"&&<details className="rounded-xl border border-[#BAAA93]/50 p-4">
          <summary className="cursor-pointer font-semibold">Polling, cancellation history and notifications</summary>
          <div className="mt-4 grid gap-4">
          <p>Seller modes · {modes.join(", ")||"Run order sync to load seller configuration"}</p>
          <form className="flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();void send("/polling",{intervalMinutes:interval||null},"Polling saved.")}}>
            <label className="grid gap-1">Polling interval in minutes (0 turns polling off)
              <input type="number" min="0" max="1440" required className={control} value={interval} onChange={e=>setIntervalValue(Number(e.target.value))}/>
            </label>
            <Button size="sm" fullWidth={false} disabled={busy||!listing}>Save polling</Button>
          </form>
          <form className="flex flex-wrap items-end gap-2" onSubmit={e=>{
            e.preventDefault();const form=new FormData(e.currentTarget);
            const from=Date.parse(String(form.get("from")));const to=Date.parse(String(form.get("to")));
            if(from>=to||to>Date.now())return setError("Select a past time range in chronological order.");
            void send("/backfill",{from,to},"Cancellation history checked.");
          }}>
            {["from","to"].map(k=><label key={k} className="grid gap-1 capitalize">{k} (local time)<input className={control} type="datetime-local" name={k} required/></label>)}
            <Button size="sm" fullWidth={false} disabled={busy}>Backfill cancellations</Button>
          </form>
          <div className="flex flex-wrap gap-2">{[true,false].map(enabled=><Button key={String(enabled)} size="sm" variant="outline" fullWidth={false} disabled={busy}
            onClick={()=>{if(window.confirm((enabled?"Subscribe to":"Unsubscribe from")+" seller notifications on Snapdeal?"))void send("/notifications",{enabled},"Notification preference saved.")}}>{enabled?"Subscribe":"Unsubscribe"}</Button>)}</div>
          </div>
        </details>}
        {feed==="Processing"&&<p>Printed orders (PRNT). See Handovers for packed and transferred packages.</p>}
        {feed==="Completed"&&<p>Includes in-transit and fulfilled packages. Missing delivery status is left unconfirmed.</p>}
        {!listing&&!error&&<p role="status">{feed==="Handovers"&&!mode?"Choose a fulfillment mode.":"Loading orders…"}</p>}
        {listing&&!(rows?.length||listing.sheets?.length)&&<p className="py-6 text-center">No matching records.</p>}
        {listing?.sheets?.map(s=><div key={s.code} className="flex flex-wrap items-center gap-2 rounded-xl border border-[#BAAA93]/40 p-3">
          <button className="underline" onClick={()=>setSheet(s.code)}>{s.code}</button>
          <span>{s.status} · {s.count} packages</span>
          <Button size="sm" fullWidth={false} variant="outline" onClick={()=>choose({mode,sheet:s.code,actions:[["CLOSED","PRINTED"].includes(s.status)?"reprintHandover":"printHandover"]})}>Documents</Button>
        </div>)}
        {rows?.map(p=>{
          const m=p.mode||p.order?.fulfillmentChannel?.replace(/_MODEL$/,"")||"";
          const available=actions(p,m);
          return <article key={p.packageReferenceCode} className="space-y-3 break-words rounded-2xl border border-[#BAAA93]/40 p-4">
            <div className="flex flex-wrap items-center gap-3"><strong>{p.packageReferenceCode}</strong><span>{m} · {p.order?.status||feed}</span>
              {available.length>0&&<Button size="sm" className="ml-auto" fullWidth={false} variant="outline" onClick={()=>choose({mode:m,parcel:p,actions:available})}>Actions</Button>}</div>
            <p>AWB {p.awbNo||p.order?.trackingId||"—"} · Invoice {p.invoiceNumber||"—"} · Handover {p.manifestCode||"—"}</p>
            {p.items.map(i=><div key={i.suborderCode} className="border-t border-[#BAAA93]/30 pt-2">
              <p className="font-semibold">{i.productName||i.item?.productName} · {i.siStatusCode||"Status unavailable"}</p>
              <p>Order {i.orderCode||"—"} · Suborder {i.suborderCode} · SUPC {i.supc} · SKU {i.skuCode||i.item?.sellerSku}</p>
              {i.cancellationReason&&<p>{i.cancellationReason}</p>}
            </div>)}
          </article>
        })}
        {!sheet&&<div className="flex items-center justify-between">
          <button disabled={page===1||!listing} className="p-2 disabled:opacity-40" onClick={()=>setPage(page-1)}>Previous</button>
          <span>Page {page}</span><button disabled={!listing?.more&&listing?.sheets?.length!==10} className="p-2 disabled:opacity-40" onClick={()=>setPage(page+1)}>Next</button>
        </div>}
      </>}
    </div>
  </Modal>
}
