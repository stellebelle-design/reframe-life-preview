/* Admin-only business page. Income comes from Stripe through the hub-admin function,
   which checks for an admin itself. Client numbers come from the same records as the rest of the hub. */
(function(){
 const db=window.reframeSupabaseClient,income=document.getElementById("businessIncome"),people=document.getElementById("businessClients"),january=document.getElementById("businessJanuary"),refresh=document.getElementById("refreshBusiness");
 if(!db||!income||!people||!january||!refresh)return;
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
 const pounds=pence=>new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP",minimumFractionDigits:pence%100?2:0}).format(pence/100);
 const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
 const figure=(value,label,hint)=>{const card=el("div","business-figure");card.append(el("strong",null,value),el("span",null,label));if(hint)card.append(el("small",null,hint));return card;};
 const figures=(...cards)=>{const grid=el("div","business-figures");grid.append(...cards);return grid;};
 const kept=m=>m.received-m.refunded;

 function showIncome(data){
  const thisMonth=dateKey(new Date()).slice(0,7),none={received:0,refunded:0,fees:0};
  const now=data.months.find(m=>m.month===thisMonth)||none;
  const total=data.months.reduce((sum,m)=>({received:sum.received+m.received,refunded:sum.refunded+m.refunded,fees:sum.fees+m.fees}),none);
  const afterFees=m=>pounds(kept(m)-m.fees)+" after Stripe’s fees";
  income.replaceChildren();
  if(!data.live)income.append(el("p","business-note","These are practice payments, not real money. Stripe is still in test mode."));
  income.append(figures(
   figure(pounds(kept(now)),"This month",afterFees(now)),
   figure(pounds(kept(total)),"Since you started",afterFees(total))));
  if(data.months.length){
   const table=el("table","business-table"),head=el("tr");
   ["Month","Paid to you","Refunded","Stripe’s fees","Left"].forEach(title=>{const th=el("th",null,title);th.scope="col";head.append(th);});
   const thead=el("thead"),body=el("tbody");thead.append(head);
   data.months.forEach(m=>{
    const row=el("tr"),name=el("th",null,new Date(m.month+"-15T12:00:00").toLocaleDateString("en-GB",{month:"short",year:"numeric"}));name.scope="row";
    row.append(name,...[m.received,m.refunded,m.fees,kept(m)-m.fees].map(x=>el("td",null,pounds(x))));body.append(row);
   });
   table.append(thead,body);
   const scroll=el("div","business-scroll");scroll.append(table);income.append(scroll);
  }
  income.append(el("p","business-small","Payments taken through Stripe, with refunds taken off. This is before tax and your other costs."));
 }

 // Where each coaching client is now. Bought again after finishing: the old start date no longer counts.
 function stage(purchase,start,endedAt){
  const bought=dateKey(new Date(purchase.created_at)),today=dateKey(new Date());
  if(endedAt&&endedAt>=bought&&endedAt<=today)return "finished";
  if(!["paid","active"].includes(purchase.payment_status))return "finished";
  if(!start)return "waiting";
  const end=window.reframePlanEnd(purchase.product_key,start);
  if(end<bought||start>today)return "waiting";
  return today>=end?"finished":"coaching";
 }
 async function showClients(){
  const [purchases,schedules,ended]=await Promise.all([
   db.from("client_purchases").select("user_id,product_key,payment_status,created_at").order("created_at",{ascending:false}),
   db.from("client_programme_schedules").select("user_id,programme_start_date"),
   db.rpc("get_client_retention_schedule")
  ]);
  [purchases,schedules,ended].forEach(r=>{if(r.error)throw r.error;});
  const rows=(await window.reframeClientsOnly(purchases.data)).filter(x=>x.user_id);
  const starts=new Map((schedules.data||[]).map(x=>[x.user_id,x.programme_start_date]));
  const ends=new Map((ended.data||[]).filter(x=>x.coaching_ended_at).map(x=>[x.user_id,String(x.coaching_ended_at).slice(0,10)]));
  const latest=new Map();
  rows.filter(x=>window.reframePlans[x.product_key]&&x.payment_status!=="refunded").forEach(x=>{if(!latest.has(x.user_id))latest.set(x.user_id,x);});
  const count={coaching:0,waiting:0,finished:0},byPlan={};
  latest.forEach((x,id)=>{const now=stage(x,starts.get(id),ends.get(id));count[now]++;if(now!=="finished")byPlan[x.product_key]=(byPlan[x.product_key]||0)+1;});
  const oneOff=rows.filter(x=>x.product_key==="personalised_programme"&&x.payment_status==="paid").length;
  people.replaceChildren(figures(
   figure(count.coaching,"Being coached now"),
   figure(count.waiting,"Waiting to start",count.waiting?"Paid, but not started yet":""),
   figure(count.finished,"Finished")));
  const list=el("dl","business-plans");
  Object.entries(window.reframePlans).forEach(([key,plan])=>list.append(el("dt",null,plan.name),el("dd",null,byPlan[key]||0)));
  list.append(el("dt",null,"One-off programmes sold"),el("dd",null,oneOff));
  people.append(el("h4","admin-task-group","on each plan"),list);
 }

 async function showJanuary(coaching,programme){
  const section=january.closest("section");
  section.hidden=Date.now()>=Date.UTC(2027,1,1);
  if(section.hidden)return;
  const {data,error}=await db.from("enquiries").select("id").eq("status","accepted").eq("january_price",true);
  if(error)throw error;
  const offered=(data||[]).length,left=x=>figure(Math.max(0,x.max-x.used),"Places left","Out of "+x.max);
  const missing=text=>el("p","business-note",text+" Paid places will show here once the offer is set up in Stripe.");
  january.replaceChildren(
   el("h4","admin-task-group","coaching, 4 and 8 weeks"),
   coaching?.max?figures(left(coaching),figure(coaching.used,"Paid"),figure(offered,"Offered by you","Not everyone you offer it to will have paid yet"))
    :missing("You’ve offered the January price to "+offered+" of 5 people."),
   el("h4","admin-task-group","one-off programme"),
   programme?.max?figures(left(programme),figure(programme.used,"Paid")):missing("There are 10 places at £25."));
 }

 const failed=(root,text)=>error=>{console.error("Business page:",error);root.replaceChildren(el("p","business-note",text));};
 async function load(){
  refresh.disabled=true;
  let coaching=null,programme=null;
  await Promise.all([
   (async()=>{
    const {data,error}=await db.functions.invoke("hub-admin",{body:{action:"income"}});
    if(error)throw error;
    if(!Array.isArray(data?.months))throw new Error("No figures were returned.");
    showIncome(data);coaching=data.january;programme=data.programme;
   })().catch(failed(income,"Your income couldn’t be loaded just now, so no figures are shown. You can still see it in Stripe.")),
   showClients().catch(failed(people,"Your client numbers couldn’t be loaded just now. Please press Refresh."))
  ]);
  await showJanuary(coaching,programme).catch(failed(january,"The January places couldn’t be loaded just now. Please press Refresh."));
  refresh.disabled=false;
 }
 refresh.addEventListener("click",load);
 window.loadAdminBusiness=load;
})();
