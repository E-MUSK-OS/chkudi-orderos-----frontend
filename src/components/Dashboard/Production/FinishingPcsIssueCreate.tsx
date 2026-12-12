"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, FileText, Plus, Printer, Save, Search, Shirt, SlidersHorizontal, Trash2, User, UserPlus, X } from "lucide-react";
import { createPortal } from "react-dom";
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import LedgerBookModal from "@/components/Dashboard/OfflineSales/SalesChallan/components/LedgerBookModal";
import { Party } from "@/components/Dashboard/OfflineSales/SalesChallan/types/challan.types";
import { finishingPcsIssueService, type PcsIssuePayload, type PcsIssueSource } from "./services/finishingPcsIssue.service";
const card="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]";
const field="h-10 w-full rounded-xl border border-[#E7E0D2] dark:border-white/10 bg-white dark:bg-[#080B11] px-3 text-sm text-slate-900 dark:text-white outline-none focus:border-[#E8C16D]";
type Detail={id:string;size:string;
pendingQty:number;
pastQty:number;
reqQty:number;
issueQty:number;
remark:string;selected:boolean};
type Material={sku:string;width:string;gsm:string;avgConsumption:number;totalIssueQty:number;requiredQty:number;partyAvailableStock:number;realStock:number;availableStock:number};
const today=()=>{const d=new Date();
return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
export default function FinishingPcsIssueCreate(){ const router=useRouter();
 const params=useSearchParams();
 const scan=params.get("mode")==="scan";
 const [options,setOptions]=useState<{id:string;
partyName:string;
mobile:string;
address:string}[]>([]);
const [sources,setSources]=useState<PcsIssueSource[]>([]);
const [sourceId,setSourceId]=useState("");
const [processOptions,setProcessOptions]=useState<string[]>([]);const [users,setUsers]=useState<Array<{id:string;name:string}>>([]);
 const [existingIssues,setExistingIssues]=useState<Array<{previousRecordId?:string;
pcsDetails:Array<Record<string,unknown>>}>>([]);
 const [fpiNo,setFpiNo]=useState("");
 const [preparedBy,setPreparedBy]=useState("");
 const [issueDate,setIssueDate]=useState(today());
 const [previousProcess,setPreviousProcess]=useState("");
const [processName,setProcessName]=useState("");
const [worksiteType,setWorksiteType]=useState("In House");
 const [lotNo,setLotNo]=useState("");
const [productSku,setProductSku]=useState("");
const [partyId,setPartyId]=useState("");
const [expDate,setExpDate]=useState("");
 const sourceType=scan?"By Scan":"Manual";
 const [details,setDetails]=useState<Detail[]>([]);
const [appliedDetailIds,setAppliedDetailIds]=useState<string[]>([]);
const [appliedSizeSignature,setAppliedSizeSignature]=useState("");
const [materials,setMaterials]=useState<Material[]>([]);
const [issueBy,setIssueBy]=useState("");
const [checkedBy,setCheckedBy]=useState("");
const remarks="";
const [saving,setSaving]=useState(false);
const [partyDrawerOpen,setPartyDrawerOpen]=useState(false);
const [ledgerModalOpen,setLedgerModalOpen]=useState(false);
const [sourceSearch,setSourceSearch]=useState("");
const [processModalOpen,setProcessModalOpen]=useState(false);
const [processDraft,setProcessDraft]=useState("");
useEffect(()=>{const frame=requestAnimationFrame(()=>setPartyDrawerOpen(true));return()=>cancelAnimationFrame(frame);},[]);
 useEffect(()=>{let active=true;
finishingPcsIssueService.getAll().then(d=>{if(active){setFpiNo(d.nextFpiNo);
setPreparedBy(d.preparedBy);
setOptions(d.parties||[]);
setSources(d.returns||[]);
setProcessOptions(d.processOptions||[]);setUsers(d.users||[]);
setExistingIssues(d.issues||[]);
}}).catch(e=>toast.error(e instanceof Error?e.message:"Failed to load issue details"));
return()=>{active=false;
};
},[]);
 const party=options.find(p=>p.id===partyId);
const selectedDetails=useMemo(()=>details.filter(r=>r.selected),[details]);
const sizeSelectionSignature=useMemo(()=>JSON.stringify(selectedDetails.map(({id,size,pendingQty})=>[id,size,pendingQty])),[selectedDetails]);
const sizeSelectionApplied=selectedDetails.length>0&&appliedSizeSignature===sizeSelectionSignature;
const activeDetails=useMemo(()=>details.filter(row=>appliedDetailIds.includes(row.id)),[details,appliedDetailIds]);
const pastTotal=useMemo(()=>selectedDetails.reduce((n,r)=>n+(Number(r.pastQty)||0),0),[selectedDetails]);
const reqTotal=useMemo(()=>selectedDetails.reduce((n,r)=>n+(Number(r.reqQty)||0),0),[selectedDetails]);
const total=useMemo(()=>activeDetails.reduce((n,r)=>n+(Number(r.issueQty)||0),0),[activeDetails]);
const getPendingSourceQty=(source:PcsIssueSource)=>Math.max(0,Number(source.returnQty||0)-existingIssues.filter(issue=>issue.previousRecordId===source.id).reduce((sum,issue)=>sum+(issue.pcsDetails||[]).reduce((rowSum,row)=>rowSum+(Number(row.issueQty)||0),0),0));
 const clearSourceSelection=()=>{setSourceId("");setPreviousProcess("");setLotNo("");setProductSku("");setDetails([]);setAppliedDetailIds([]);setAppliedSizeSignature("");};
 const selectSource=(id:string)=>{if(!id){clearSourceSelection();return;}setSourceId(id);
const source=sources.find(s=>s.id===id);
if(!source)return;
setPreviousProcess(source.processName||"");
setWorksiteType(source.worksiteType||"In House");
setLotNo(source.lotNo||String(source.lots?.[0]?.lotNo||""));
setProductSku(source.productSku||String(source.lots?.[0]?.productSku||""));
const sourcePartyId=source.partyId||options.find(p=>p.partyName===source.partyName)?.id||"";
if(sourcePartyId)setPartyId(sourcePartyId);
const bySize=new Map<string,number>();
for(const b of source.bundles||[]){const size=String(b.size||"-");
bySize.set(size,(bySize.get(size)||0)+(Number(b.returnQty??b.qty)||0));
}const used=new Map<string,number>();
for(const issue of existingIssues.filter(x=>x.previousRecordId===id))for(const row of issue.pcsDetails||[]){const size=String(row.size||"-");
used.set(size,(used.get(size)||0)+(Number(row.issueQty)||0));
}setAppliedDetailIds([]);setAppliedSizeSignature("");setDetails(Array.from(bySize,([size,available])=>{const pastQty=used.get(size)||0;
const pendingQty=Math.max(0,available-pastQty);
return {id:`${id}:${size}`,size,pendingQty,pastQty,reqQty:pendingQty,issueQty:pendingQty,remark:"",selected:true};
}));
};
 const handleDrawerSourceSelect=(id:string)=>{if(sourceId===id){clearSourceSelection();return;}selectSource(id);setProcessDraft(processName);setProcessModalOpen(true);};
 const handlePartyChange=(id:string)=>{const currentSource=sources.find(s=>s.id===sourceId);const currentSourcePartyId=currentSource?.partyId||options.find(p=>p.partyName===currentSource?.partyName)?.id;if(currentSource&&currentSourcePartyId!==id)clearSourceSelection();setPartyId(id);if(!id)return;const selectedParty=options.find(p=>p.id===id);const matching=sources.filter(source=>(source.partyId===id||(!source.partyId&&!!selectedParty?.partyName&&source.partyName===selectedParty.partyName))&&(!source.worksiteType||source.worksiteType===worksiteType)&&getPendingSourceQty(source)>0);if(matching.length===1)handleDrawerSourceSelect(matching[0].id);};
 const handleWorksiteChange=(value:string)=>{const currentSource=sources.find(s=>s.id===sourceId);if(currentSource&&currentSource.worksiteType&&currentSource.worksiteType!==value)clearSourceSelection();setWorksiteType(value);};
 const submit=async()=>{if(!processName.trim())return toast.error("Select the process for this issue.");
if(!partyId)return toast.error("Select a party.");
if(!sizeSelectionApplied)return toast.error("Click OK to apply your selected sizes.");
if(!activeDetails.length||total<=0)return toast.error("Add at least one size with an issue quantity.");
  setSaving(true);
try{const payload:PcsIssuePayload={fpiNo,previousRecordId:sourceId,issueDate,expDate:expDate||null,previousProcess,processName,worksiteType,sourceType,lotNo,productSku,partyId,partyName:party?.partyName||"",partyMobile:party?.mobile||"",partyAddress:party?.address||"",sizeDetails:activeDetails.map(({size,pendingQty})=>({size,pendingQty})),pcsDetails:activeDetails.map(({size,pendingQty,pastQty,reqQty,issueQty,remark,selected})=>({size,pendingQty,pastQty,reqQty,issueQty,remark,selected})),materials,qty:total,preparedBy,issueBy,checkedBy,remarks,status:"Open"};
const record=await finishingPcsIssueService.create(payload);
toast.success(`Saved ${record.fpiNo}`);
router.push("/dashboard/production/in-house/finishing/issue/pcs-wise");
}catch(e){toast.error(e instanceof Error?e.message:"Could not save finishing pcs issue");
}finally{setSaving(false);
}};
 const sourceDropdownOptions=[{value:"",label:"Select source return..."},...sources.map(s=>({value:s.id,label:`${s.pfrNo} · ${s.processName||"Previous process"} · ${s.lotNo||"Lot"}`}))];
const processDropdownOptions=[{value:"",label:"Select..."},...processOptions.map(value=>({value,label:value}))];
const partyDropdownOptions=options.map(p=>({value:p.id,label:p.partyName}));
const userDropdownOptions=[{value:"",label:"Select ..."},...users.map(u=>({value:u.name,label:u.name}))];
const worksiteOptions=[{value:"In House",label:"In House"},{value:"Out Side",label:"Out Side"}];
const drawerSourceRows=useMemo(()=>{const query=sourceSearch.trim().toLowerCase();return sources.filter(source=>(!partyId||(!source.partyId&&!source.partyName)||source.partyId===partyId||source.partyName===party?.partyName)&&(!source.worksiteType||source.worksiteType===worksiteType)&&(!query||[source.pfrNo,source.lotNo,source.processName].some(value=>String(value||"").toLowerCase().includes(query))));},[sources,partyId,party?.partyName,worksiteType,sourceSearch]);
return <DashboardLayout title="Pcs Issue [ Finishing ]">
{processModalOpen&&typeof document!=="undefined"&&createPortal(<div className="fixed inset-0 z-[9000] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]" onClick={()=>setProcessModalOpen(false)}>
<section role="dialog" aria-modal="true" aria-labelledby="finishing-pcs-process-dialog-title" onClick={event=>event.stopPropagation()} className="w-full max-w-xl overflow-visible rounded-2xl border border-[#E7E0D2] bg-white shadow-2xl dark:border-white/[0.1] dark:bg-[#171A22]">
<header className="flex items-center justify-between border-b border-[#E7E0D2] px-5 py-4 dark:border-white/[0.08]"><h2 id="finishing-pcs-process-dialog-title" className="text-lg font-extrabold text-[#0A0E1A] dark:text-white">Select Process</h2><button type="button" onClick={()=>setProcessModalOpen(false)} aria-label="Close process selection" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.06]"><X className="h-5 w-5"/></button></header>
<div className="space-y-2 px-5 py-5"><label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Select Process</label><ThemeSelectDropdown value={processDraft} onChange={setProcessDraft} options={processDropdownOptions} placeholder="Select..." usePortal className="w-full" buttonClassName="h-11 w-full justify-between rounded-xl border-[#E7E0D2] bg-white text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white" menuClassName="min-w-[260px]"/></div>
<footer className="flex justify-end gap-2 px-5 pb-5"><button type="button" onClick={()=>setProcessModalOpen(false)} className="h-9 rounded-xl border border-[#E7E0D2] bg-slate-100 px-4 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:border-white/[0.1] dark:bg-[#292b31] dark:text-white dark:hover:bg-[#34363d]">Cancel</button><button type="button" onClick={()=>{setProcessName(processDraft);setProcessModalOpen(false);}} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#E8C16D] px-4 text-xs font-bold text-[#0A0E1A] hover:bg-[#f0cd83]"><Check className="h-3.5 w-3.5"/>OK</button></footer>
</section>
</div>,document.body)}
<main className="space-y-4 font-sans min-w-0 w-full text-slate-900 dark:text-white">  <header className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-5 md:p-7 shadow-sm">
<div className="flex flex-wrap items-center justify-between gap-3">
<div className="flex items-center gap-3">
<h1 className="text-lg font-black tracking-tight text-[#0A0E1A] dark:text-white min-[425px]:text-xl">Pcs Issue [ Finishing ]</h1>
</div>
<div className="flex flex-wrap items-center gap-2">
<button type="button" onClick={()=>router.push("/dashboard/production/in-house/finishing/issue/pcs-wise")} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E8C16D] bg-[#FFF9EC] px-3 text-xs font-bold text-[#0A0E1A] dark:border-[#E8C16D]/40 dark:bg-[#1A160E] dark:text-[#E8C16D]">
<ArrowLeft className="h-3.5 w-3.5"/>Back to List</button>
<span className="whitespace-nowrap rounded-xl border border-[#E8C16D] bg-[#FFF9EC] px-3.5 py-2 font-mono text-xs font-bold text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">{fpiNo||"FPI/—"}</span>
<DatePicker allowInput value={issueDate} onChange={(_,str)=>setIssueDate(str||today())} placeholder="YYYY-MM-DD" dateFormat="yyyy-MM-dd" className="w-auto" buttonClassName="h-9 rounded-xl border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"/>
</div>
</div>
</header>  <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
<div className="flex flex-wrap items-center justify-between gap-3">
<div className="flex flex-wrap items-center gap-4">
<label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-400">Select Past Process<ThemeSelectDropdown value={sourceId} onChange={selectSource} options={sourceDropdownOptions} placeholder="Select source return..." className="w-60" usePortal buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white" menuClassName="w-full"/>
</label>
<label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-400">Select Process<ThemeSelectDropdown value={processName} onChange={setProcessName} options={processDropdownOptions} placeholder="Select..." className="w-44" usePortal buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white" menuClassName="w-full"/>
</label>
</div>
<button type="button" onClick={()=>setPartyDrawerOpen(true)} className="ml-auto flex items-center gap-3 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] px-3 py-1.5 transition-colors hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:hover:bg-[#1F1A0E]">
<span className="grid h-8 w-8 place-items-center rounded-xl border border-[#E7E0D2] bg-white text-slate-400 dark:border-white/[0.08] dark:bg-[#080B11]">
<Shirt className="h-4 w-4"/>
</span>{[{label:"SKU",value:productSku||"-"},{label:"Category",value:"-"},{label:"Ref. Party",value:party?.partyName||"-"},{label:"Brand",value:"-"},{label:"Worksite",value:worksiteType}].map(item=>
<span key={item.label} className="hidden text-left leading-tight sm:block">
<span className="block text-[9px] text-slate-500">{item.label}</span>
<span className="block max-w-[80px] truncate text-[11px] font-bold text-[#0A0E1A] dark:text-white">{item.value}</span>
</span>)}<span className="text-left leading-tight">
<span className="block text-[9px] text-slate-500">Party</span>
<span className="block max-w-[120px] truncate text-[11px] font-bold text-[#B88728] underline underline-offset-2 dark:text-[#E8C16D]">{party?.partyName||"Select Party"}</span>
</span>
</button>
</div>
</section><div className={`relative min-w-0 w-full overflow-x-clip ${partyDrawerOpen ? "min-h-[calc(100vh-235px)] sm:min-h-[580px]" : ""}`}><section className="grid min-h-[520px] grid-cols-1 gap-3">
<div className="space-y-3">   <div className={scan?"grid grid-cols-1":"grid gap-3 xl:grid-cols-[minmax(260px,0.85fr)_minmax(0,1.75fr)]"}>
{!scan&&<>
<div className={`${card} flex min-w-0 flex-col p-4 sm:p-5 shadow-sm space-y-3`}>
<h2 className="text-sm font-bold text-[#0A0E1A] dark:text-white">Size Detail.</h2>
<div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
<table className="w-full min-w-[420px] text-sm">
<thead className="sticky top-0 z-10 border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
<tr><th className="w-12 px-3 py-2.5 text-center">No.</th><th className="w-10 px-2.5 text-center"><input type="checkbox" aria-label="Select all sizes" checked={details.length>0&&details.every(row=>row.selected)} onChange={e=>setDetails(rows=>rows.map(row=>({...row,selected:e.target.checked})))}/></th><th className="px-2.5 py-2.5">Size.</th><th className="px-3 py-2.5 text-right">Pending Qty.</th></tr>
</thead>
<tbody>{details.length===0?<tr>
<td colSpan={4} className="h-52 text-center text-slate-400"><div className="flex flex-col items-center justify-center gap-2"><span className="grid h-11 w-11 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><FileText className="h-5 w-5"/></span><span>No batch found</span></div></td>
</tr>:details.map((r,i)=>
<tr key={i} className="border-t border-[#E7E0D2] dark:border-white/10">
<td className="px-3 py-2">{i+1}</td><td className="px-2 py-2 text-center"><input type="checkbox" checked={r.selected} aria-label={`Select size ${r.size}`} onChange={e=>setDetails(v=>v.map((x,j)=>j===i?{...x,selected:e.target.checked}:x))}/></td>
<td className="px-3 py-2">
<input value={r.size} onChange={e=>setDetails(v=>v.map((x,j)=>j===i?{...x,size:e.target.value}:x))} placeholder="Size" className={field}/>
</td>
<td className="px-3 py-2">
<input type="number" min="0" value={r.pendingQty} onChange={e=>setDetails(v=>v.map((x,j)=>j===i?{...x,pendingQty:Number(e.target.value)}:x))} className={field}/>
</td>
</tr>)}</tbody>
<tfoot><tr className="border-t border-[#E7E0D2] bg-[#FEFAEE]/70 dark:border-white/10 dark:bg-[#080B11]"><td colSpan={3} className="px-3 py-2.5 text-right text-xs font-semibold text-slate-600 dark:text-slate-300">Pending total</td><td className="px-3 py-2.5 text-right text-xs font-bold text-[#0A0E1A] dark:text-white">{details.filter(r=>r.selected).reduce((n,r)=>n+r.pendingQty,0)}</td></tr></tfoot>
</table>
</div>
<div className="flex justify-end"><button type="button" onClick={()=>{setAppliedDetailIds(selectedDetails.map(row=>row.id));setAppliedSizeSignature(sizeSelectionSignature);}} disabled={selectedDetails.length===0||sizeSelectionApplied} className="inline-flex h-8 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-bold text-slate-600 transition-colors hover:border-[#E8C16D]/50 hover:bg-[#FFF3D6] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.1] dark:bg-[#252932] dark:text-slate-300 dark:hover:bg-[#332a18]"><Plus className="h-3.5 w-3.5"/>OK</button></div>
</div></>}
    <div className={`${card} flex min-w-0 flex-col p-4 sm:p-5 shadow-sm space-y-3`}>
<div className="flex items-center justify-between gap-3"><h2 className="text-sm font-bold text-[#0A0E1A] dark:text-white">Pcs Detail.</h2></div>
<div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
<table className="w-full min-w-[500px] text-sm">
<thead className="sticky top-0 z-10 border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
<tr>{["No.","Size.","Past Qty.","Req. Qty.","Issue Qty.","Remark",""].map(x=>
<th className={`px-2 py-3 ${x===""?"w-12 text-center":"text-left"}`} key={x||"print"}>{x||<button type="button" title="Print Pcs details" aria-label="Print Pcs details" onClick={()=>window.print()} className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E7E0D2] bg-white text-slate-600 hover:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#171A22] dark:text-slate-300"><Printer className="h-3.5 w-3.5"/></button>}</th>)}</tr>
</thead>
<tbody>{activeDetails.length===0?<tr>
<td colSpan={7} className={`${scan?"h-[200px]":"h-52"} text-center text-slate-400`}><div className="flex flex-col items-center justify-center gap-2"><span className="grid h-11 w-11 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><FileText className="h-5 w-5"/></span><span>No data available</span></div></td>
</tr>:details.map((r,i)=>({row:r,index:i})).filter(({row})=>appliedDetailIds.includes(row.id)).map(({row:r,index:i})=>
<tr key={i} className="border-t border-[#E7E0D2] dark:border-white/10">
<td className="px-2 py-2 text-center text-slate-500">{i+1}</td><td className="px-2 py-2"><input value={r.size} onChange={e=>setDetails(v=>v.map((x,j)=>j===i?{...x,size:e.target.value}:x))} placeholder="Size" className={field}/>
</td>
<td className="px-2 py-2">
<input type="number" min="0" value={r.pastQty} onChange={e=>setDetails(v=>v.map((x,j)=>j===i?{...x,pastQty:+e.target.value}:x))} className={field}/>
</td>
<td className="px-2 py-2">
<input type="number" min="0" value={r.reqQty} onChange={e=>setDetails(v=>v.map((x,j)=>j===i?{...x,reqQty:+e.target.value}:x))} className={field}/>
</td>
<td className="px-2 py-2">
<input type="number" min="0" max={r.reqQty||undefined} value={r.issueQty} onChange={e=>setDetails(v=>v.map((x,j)=>j===i?{...x,issueQty:+e.target.value}:x))} className={field}/>
</td>
<td className="px-2 py-2">
<input value={r.remark} onChange={e=>setDetails(v=>v.map((x,j)=>j===i?{...x,remark:e.target.value}:x))} className={field}/>
</td>
<td>
<button title="Remove size" onClick={()=>setDetails(v=>v.filter((_,j)=>j!==i))} className="p-2 text-rose-400">
<Trash2 className="h-4 w-4"/>
</button>
</td>
</tr>)}</tbody>
<tfoot>
<tr className="border-t border-[#E7E0D2] dark:border-white/10">
<td colSpan={2}/>
<td className="px-2 py-2 text-right font-bold">{pastTotal}</td>
<td className="px-2 py-2 text-right font-bold">{reqTotal}</td>
<td className="px-2 py-2 text-right font-bold">{total}</td>
<td colSpan={2}/>
</tr>
</tfoot>
</table>
</div>
</div>
</div>   <div className={`${card} flex min-w-0 flex-col p-4 sm:p-5 shadow-sm space-y-3`}>
<div className="flex items-center justify-between gap-3"><h2 className="text-sm font-bold text-[#0A0E1A] dark:text-white">Required Material Estimate.</h2><button onClick={()=>setMaterials(v=>[...v,{sku:"",width:"",gsm:"",avgConsumption:0,totalIssueQty:0,requiredQty:0,partyAvailableStock:0,realStock:0,availableStock:0}])} className="inline-flex items-center gap-1 rounded-lg border border-[#E7E0D2] dark:border-white/10 px-3 py-1.5 text-xs">
<Plus className="h-3.5 w-3.5"/>Add material</button>
</div>
<div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
<table className="w-full min-w-[1250px] text-sm">
<thead className="sticky top-0 z-10 border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
<tr>{["No.","Material SKU.","Width.","GSM.","Avg Consumption Qty.","Total Issue Qty.","Required Qty.","Party Available Stock.","Real Stock.","Available Stock.",""].map(x=>
<th className="px-3 py-3 text-left" key={x}>{x}</th>)}</tr>
</thead>
<tbody>{materials.length===0?<tr>
<td colSpan={11} className="h-40 text-center text-slate-400"><div className="flex flex-col items-center justify-center gap-2"><span className="grid h-11 w-11 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><FileText className="h-5 w-5"/></span><span>No material estimates added</span></div></td>
</tr>:materials.map((m,i)=>
<tr key={i} className="border-t border-[#E7E0D2] dark:border-white/10"><td className="px-3 py-2 text-center">{i+1}</td>{(["sku","width","gsm","avgConsumption","totalIssueQty","requiredQty","partyAvailableStock","realStock","availableStock"] as const).map(k=>
<td className="px-2 py-2" key={k}>
<input type={k.includes("Qty")||k==="avgConsumption"?"number":"text"} value={m[k]} onChange={e=>setMaterials(v=>v.map((x,j)=>j===i?{...x,[k]:k==="sku"||k==="width"||k==="gsm"?e.target.value:+e.target.value}:x))} className={field}/>
</td>)}<td>
<button title="Remove material" onClick={()=>setMaterials(v=>v.filter((_,j)=>j!==i))} className="p-2 text-rose-400">
<Trash2 className="h-4 w-4"/>
</button>
</td>
</tr>)}</tbody>
</table>
</div>
</div>  </div>
</section>  <footer className={`${card} mt-4 flex flex-wrap items-center justify-between gap-3 p-3.5 shadow-sm sm:p-4`}>
<label className="flex items-center gap-2 whitespace-nowrap text-xs font-bold text-slate-700 dark:text-slate-300">Prepared By.<input value={preparedBy} onChange={e=>setPreparedBy(e.target.value)} className={`${field} h-9 w-36 sm:w-44`}/>
</label>
<label className="flex items-center gap-2 whitespace-nowrap text-xs font-bold text-slate-700 dark:text-slate-300">Issue By.<ThemeSelectDropdown value={issueBy} onChange={setIssueBy} options={userDropdownOptions} placeholder="Select ..." className="w-36 sm:w-44" usePortal buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white" menuClassName="w-full"/>
</label>
<label className="flex items-center gap-2 whitespace-nowrap text-xs font-bold text-slate-700 dark:text-slate-300">Checked By.<ThemeSelectDropdown value={checkedBy} onChange={setCheckedBy} options={userDropdownOptions} placeholder="Select ..." className="w-36 sm:w-44" usePortal buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white" menuClassName="w-full"/>
</label>
<label className="flex items-center gap-2 whitespace-nowrap text-xs font-bold text-slate-700 dark:text-slate-300">Exp. Required Date.<DatePicker allowInput value={expDate} onChange={(_,str)=>setExpDate(str||"")} placeholder="Date" dateFormat="yyyy-MM-dd" className="w-36 sm:w-40" buttonClassName="h-9 w-full rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"/>
</label>
<span className="ml-auto text-sm">Total: <b>{total}</b>
</span>
<button disabled={saving} onClick={()=>void submit()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#E8C16D] px-5 font-bold text-slate-950 disabled:opacity-50">
<Save className="h-4 w-4"/>{saving?"Saving…":"Save"}</button>
</footer>  <div className={`absolute inset-0 z-30 rounded-2xl bg-black/10 backdrop-blur-sm transition-opacity duration-300 dark:bg-black/60 sm:rounded-3xl ${partyDrawerOpen?"opacity-100 pointer-events-auto":"opacity-0 pointer-events-none"}`} onMouseDown={()=>setPartyDrawerOpen(false)}/>
<aside className={`absolute top-0 right-0 bottom-0 z-40 flex w-full max-w-lg flex-col transform overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl transition-transform duration-300 ease-in-out dark:border-white/[0.08] dark:bg-[#0B0E14] sm:max-w-xl sm:rounded-3xl sm:p-5 ${partyDrawerOpen?"translate-x-0 pointer-events-auto":"translate-x-full pointer-events-none"}`} onMouseDown={e=>e.stopPropagation()}>
<div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pb-4">
<h2 className="whitespace-nowrap text-sm font-black tracking-tight text-slate-900 dark:text-white sm:text-lg">Party Details</h2>
<div className="ml-auto flex shrink-0 items-center gap-2">
<span className="whitespace-nowrap text-[11px] font-semibold text-slate-500 dark:text-slate-400 sm:text-xs">Worksite Type</span>
<ThemeSelectDropdown value={worksiteType} onChange={handleWorksiteChange} options={worksiteOptions} className="w-28 sm:w-32" usePortal buttonClassName="h-9 w-full justify-between rounded-xl border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-white/[0.1] dark:bg-[#171C28] dark:text-white" menuClassName="w-full"/>
<button type="button" onClick={()=>setPartyDrawerOpen(false)} aria-label="Close party details" className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/[0.06] dark:hover:text-white">
<X className="h-4 w-4"/>
</button>
</div>
</div>
<div className="flex-1 space-y-4 overflow-y-auto custom-scrollbar pb-5">
<section className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 dark:border-white/[0.08] dark:bg-[#121620]">
<div className="flex items-center gap-2">
<span className="whitespace-nowrap text-xs font-bold text-slate-900 dark:text-white">Select Master</span>
<ThemeSelectDropdown value={partyId} onChange={handlePartyChange} options={[{value:"",label:"Select party..."},...partyDropdownOptions]} placeholder="Select..." className="min-w-0 flex-1" searchable usePortal buttonClassName="h-9 w-full justify-between rounded-xl border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white" menuClassName="w-full"/>
<button type="button" onClick={()=>setLedgerModalOpen(true)} title="Add Master / Party" className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-[#B88728] hover:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-[#E8C16D]"><UserPlus className="h-3.5 w-3.5"/></button>
</div>
<div className="flex items-stretch gap-3">
<div className="flex min-h-[88px] w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-400 dark:border-white/[0.08] dark:bg-[#080B11]"><User className="h-6 w-6"/></div>
<div className="grid min-w-0 flex-1 grid-cols-2 gap-2 text-xs">
<div className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 dark:border-white/[0.08] dark:bg-[#080B11]"><div className="text-[10px] text-slate-400">Name</div><div className="truncate font-bold text-slate-900 dark:text-white">{party?.partyName||"—"}</div></div>
<div className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 dark:border-white/[0.08] dark:bg-[#080B11]"><div className="text-[10px] text-slate-400">Mobile</div><div className="truncate font-bold text-slate-900 dark:text-white">{party?.mobile||"—"}</div></div>
<div className="col-span-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 dark:border-white/[0.08] dark:bg-[#080B11]"><div className="text-[10px] text-slate-400">Address</div><div className="line-clamp-2 font-semibold text-slate-900 dark:text-white">{party?.address||"—"}</div></div>
</div>
</div>
</section>
{partyId&&<section className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-3 dark:border-white/[0.08] dark:bg-[#121620]">
<div className="flex items-center gap-2">
<div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"/><input value={sourceSearch} onChange={e=>setSourceSearch(e.target.value)} placeholder="Global search..." className="h-8 w-full rounded-full border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"/></div>
<div title="Filter source returns by worksite" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-400 dark:border-white/[0.1] dark:bg-[#080B11]"><SlidersHorizontal className="h-3.5 w-3.5"/></div>
</div>
<div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-[#080B11]">
<div className="max-h-64 overflow-y-auto custom-scrollbar"><table className="w-full border-collapse text-left text-xs">
<thead className="sticky top-0 z-10 border-b border-slate-200 bg-[#FEFAEE] text-[11px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#0F1626] dark:text-[#E8C16D]"><tr><th className="w-10 px-2.5 py-2 text-center">No.</th><th className="w-12 px-2 py-2 text-center">Select.</th><th className="px-2.5 py-2">Return No.</th><th className="px-2.5 py-2">Source.</th><th className="px-2.5 py-2 text-right">Pending PCS.</th></tr></thead>
<tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">{drawerSourceRows.length===0?<tr><td colSpan={5} className="py-8 text-center text-xs text-slate-400">No source returns available</td></tr>:drawerSourceRows.map((source,index)=>{const checked=sourceId===source.id;return <tr key={source.id} onClick={()=>handleDrawerSourceSelect(source.id)} className={`cursor-pointer transition-colors ${checked?"bg-[#FFF9EC] dark:bg-[#1A160E]":"hover:bg-[#FFF9EC]/50 dark:hover:bg-white/[0.03]"}`}><td className="px-2.5 py-2 text-center text-slate-500">{index+1}</td><td className="px-2 py-2 text-center"><button type="button" role="checkbox" aria-checked={checked} onClick={e=>{e.stopPropagation();handleDrawerSourceSelect(source.id);}} aria-label={`Select return ${source.pfrNo}`} className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#B9C7D8] bg-white text-[#7890B1] transition hover:border-[#B88728] dark:border-white/[0.2] dark:bg-[#080B11] dark:text-[#E8C16D]">{checked&&<Check className="h-3 w-3"/>}</button></td><td className="px-2.5 py-2 font-semibold text-slate-900 dark:text-white"><div>{source.lotNo||source.pfrNo}</div><div className="text-[9px] text-slate-400">{source.pfrNo}</div></td><td className="px-2.5 py-2 text-slate-500 dark:text-slate-400">{source.processName||"Previous process"}</td><td className="px-2.5 py-2 text-right font-mono font-semibold text-slate-900 dark:text-white">{getPendingSourceQty(source)}</td></tr>;})}</tbody>
</table></div>
</div>
</section>}
</div>
</aside></div> </main>
<LedgerBookModal isOpen={ledgerModalOpen} onClose={()=>setLedgerModalOpen(false)} onPartyCreated={(newParty:Party)=>{const formatted={id:newParty.id,partyName:newParty.partyName,mobile:newParty.phone||"",address:[newParty.addressLine1,newParty.addressLine2,newParty.city,newParty.state].filter(Boolean).join(", ")};setOptions(prev=>[...prev,formatted]);setPartyId(formatted.id);setLedgerModalOpen(false);}}/>
</DashboardLayout>;
}
