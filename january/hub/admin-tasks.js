/* Central admin task centre. All task access is independently protected by Supabase RLS. */
(function(){
 const db=window.reframeSupabaseClient,root=document.querySelector("#adminTaskList"),completedRoot=document.querySelector("#adminCompletedTaskList");
 const summary=document.querySelector("#adminTaskSummary"),status=document.querySelector("#adminTaskMessage"),dialog=document.querySelector("#adminTaskDialog"),form=document.querySelector("#adminTaskForm");
 if(!db||!root||!dialog||!form)return;
 const $=id=>document.getElementById(id);
 const clientSelect=$("adminTaskClient"),titleInput=$("adminTaskTitle"),categoryInput=$("adminTaskCategory"),dueInput=$("adminTaskDue"),detailsInput=$("adminTaskDetails"),idInput=$("adminTaskId"),save=$("saveAdminTask");
 let clientNames=new Map(),jobEmails=new Map(),jobWording=new Map(),waitingFor=[];
 // Monday to Friday. Bank holidays are not skipped, so a date can be early but never late.
 window.reframeWorkingDaysAfter=(from,days)=>{
  const d=new Date(from);
  while(days>0){d.setDate(d.getDate()+1);if(d.getDay()!==0&&d.getDay()!==6)days--;}
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
 };
 const dateLabel=value=>{
  if(!value)return "No date";
  const days=Math.round((new Date(value+"T12:00:00")-new Date(today()+"T12:00:00"))/86400000);
  if(days===0)return "Today";
  if(days===1)return "By tomorrow";
  const short=new Date(value+"T12:00:00").toLocaleDateString("en-GB",{weekday:days>0&&days<7?"long":undefined,day:"numeric",month:"short"});
  return days<0?"Was due "+short:"By "+short;
 };
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
 async function loadClients(){
  const {data,error}=await db.from("client_access").select("user_id,status").eq("status","active");
  if(error)throw error;
  clientNames=await window.reframeGetClientNames((await window.reframeClientsOnly(data)).map(x=>x.user_id));
  clientSelect.replaceChildren(new Option("General task — no client",""));
  [...clientNames.entries()].sort((a,b)=>a[1].localeCompare(b[1])).forEach(([id,name])=>clientSelect.add(new Option(name,id)));
 }
 function openEditor(task){
  form.reset();idInput.value=task?.id||"";titleInput.value=task?.title||"";categoryInput.value=task?.category||"Other";
  clientSelect.value=task?.user_id||"";dueInput.value=task?.due_date||"";detailsInput.value=task?.details||"";
  $("adminTaskDialogTitle").textContent=task?"Edit task":"Add a task";$("adminTaskFormMessage").textContent="";
  if(!dialog.open)dialog.showModal();titleInput.focus();
 }
 function renderTask(task,done=false){
  const row=el("article","admin-task-row"+(done?" is-completed":""));row.dataset.overdue=!done&&task.due_date&&task.due_date<today()?"true":"false";
  // Jobs the hub creates finish by themselves where it can tell. Emails, calls and your own jobs are ticked off.
  const automatic=task.task_type==="workflow",canTick=!automatic||task.source_key?.startsWith("communication:")||window.reframeTickedByHand(task.source_key);
  const check=el("input","admin-task-check");check.type="checkbox";check.checked=done;check.setAttribute("aria-label",done?"Reopen task":"Mark task complete");
  check.addEventListener("change",()=>updateStatus(task,check.checked?"completed":"open"));
  const main=el("div","admin-task-main");main.append(el("strong",null,task.title));
  const late=!done&&task.due_date&&task.due_date<today();
  if(!done){const due=el("span","admin-task-due"+(late?" is-late":""),dateLabel(task.due_date));row.append(due);}
  if(!automatic&&task.user_id)main.append(el("p","admin-task-notes",clientNames.get(task.user_id)||"Client"));
  if(task.details)main.append(el("p","admin-task-notes",task.details));
  const actions=el("div","admin-task-actions");
  const addOpenAction=(label,handlerName)=>{
   const button=el("button","admin-save",label);button.type="button";
   button.addEventListener("click",async()=>{
    button.disabled=true;button.textContent="Opening…";
    try{
     if(typeof window[handlerName]!=="function")throw new Error("This workspace section is not available.");
     await window[handlerName](task.source_key,task.user_id,task);
    }catch(error){console.error("Could not open task destination:",error);status.textContent="Couldn't open that task destination. You can still find it under Clients.";}
    finally{button.disabled=false;button.textContent=label;}
   });
   actions.append(button);
  };
  if(task.category==="Programme preparation"&&task.source_key?.startsWith("programme-preparation:")&&!done)addOpenAction("Read answers","openAdminProgrammePreparationForTask");
  if(task.source_key?.startsWith("programme-preparation:")&&!done)addOpenAction("Their programme","openAdminProgrammeForTask");
  if(task.source_key?.startsWith("start-date:")&&!done)addOpenAction("Choose date","openAdminProgrammeForTask");
  if(task.source_key?.startsWith("finished:")&&!done){
   const record=el("button","admin-save","Record it");record.type="button";
   record.addEventListener("click",()=>window.showAdminSection?.("adminDataRetention"));actions.append(record);
  }
  const mail=!done&&jobEmails.get(task.source_key);
  if(mail){
   const write=el("a","admin-save","Write the email");write.target="_blank";write.rel="noopener noreferrer";
   write.href="https://mail.google.com/mail/?"+new URLSearchParams({view:"cm",fs:"1",to:mail.to,su:mail.subject,body:mail.body});
   actions.append(write);
  }
  if(task.category==="Client follow-up"&&task.source_key?.startsWith("weekly-checkin-feedback:")&&!done)addOpenAction("Reply","openAdminCheckinForTask");
  if(task.category==="Communication"&&task.source_key?.startsWith("communication:")&&!done)addOpenAction("Open","openAdminCommunicationForTask");
  if(automatic&&task.category==="Progress review"&&!done){
   const openReview=el("button","admin-save","Open review");openReview.type="button";
   openReview.addEventListener("click",async()=>{
    openReview.disabled=true;openReview.textContent="Opening…";
    try{
     if(typeof window.openAdminProgressReviewForTask!=="function")throw new Error("The review workspace is not available.");
     await window.openAdminProgressReviewForTask(task.source_key,task.user_id);
    }catch(error){console.error("Could not open progress review from task:",error);status.textContent="Couldn't open the progress review. You can still find it under Clients.";}
    finally{openReview.disabled=false;openReview.textContent="Open review";}
   });
   actions.append(openReview);
  }
  if(task.category==="Application"){
   const read=el("button","admin-save","Read it");read.type="button";
   read.addEventListener("click",()=>window.showAdminSection?.("adminApplications"));
   actions.append(read);
  }
  const edit=el("button",null,"Edit");edit.type="button";edit.addEventListener("click",()=>openEditor(task));
  const remove=el("button",null,"Delete");remove.type="button";remove.addEventListener("click",async()=>{if(!confirm("Delete this job?"))return;const {error}=await db.from("admin_tasks").delete().eq("id",task.id);if(error){status.textContent="Couldn't delete this task. Please try again.";return;}await load();});
  if(!automatic)actions.append(edit,remove);
  if(canTick)row.prepend(check);else row.classList.add("no-tick");
  row.append(main,actions);return row;
 }
 async function updateStatus(task,next){
  if(task.task_type==="workflow"&&task.source_key?.startsWith("communication:")){
   const communicationId=task.source_key.slice("communication:".length);
   const {error:communicationError}=await db.from("client_communication_tasks").update({status:next==="completed"?"sent":"pending",sent_at:next==="completed"?new Date().toISOString():null}).eq("id",communicationId);
   if(communicationError){status.textContent="Could not update the communication tracker. Please try again.";await load();return;}
  }
  const patch={status:next,completed_at:next==="completed"?new Date().toISOString():null,updated_at:new Date().toISOString()};
  const {error}=await db.from("admin_tasks").update(patch).eq("id",task.id);
  if(error){status.textContent="Couldn't update that task. Please refresh and try again.";await load();return;}
  await window.loadAdminTasks(); // Ticking one step off can bring up the next.
 }
 // Applications are shown straight from their own table, so deleting one leaves no copy of the name here.
 async function applicationJobs(){
  const {data,error}=await db.from("enquiries").select("id,name,created_at,status").eq("status","new");
  if(error)throw error;
  return (data||[]).map(x=>({title:"Reply to "+x.name.trim()+"’s application",category:"Application",task_type:"workflow",status:"open",created_at:x.created_at,due_date:window.reframeWorkingDaysAfter(x.created_at,2)}));
 }
 async function load(){
  status.textContent="";
  try{
   const {data,error}=await db.from("admin_tasks").select("id,task_type,source_key,title,category,details,user_id,due_date,status,created_at,completed_at").order("created_at",{ascending:false});
   if(error)throw error;
   let applications=[];
   try{applications=await applicationJobs();}catch(error){console.error("Could not load applications for Today:",error);status.textContent="New applications couldn’t be added to this list. Please check Applications.";}
   // Names from the website forms are added here, not saved, so deleting a form leaves no copy.
   const tasks=(data||[]).map(x=>({...x,...jobWording.get(x.source_key)})),open=[...applications,...tasks.filter(x=>x.status==="open")],done=tasks.filter(x=>x.status==="completed");
   open.sort((a,b)=>(a.due_date||"9999").localeCompare(b.due_date||"9999")||a.created_at.localeCompare(b.created_at));
   done.sort((a,b)=>(b.completed_at||"").localeCompare(a.completed_at||""));
   const now=open.filter(x=>x.due_date&&x.due_date<=today());
   summary.textContent=now.length?now.length+" for today, "+(open.length-now.length)+" for later":open.length?"Nothing due today":"You’re all caught up";
   window.setAdminCount?.("today",now.length);window.setAdminCount?.("applications",applications.length);
   const percent=tasks.length?Math.round(done.length/tasks.length*100):0;
   $("adminTaskProgress").value=percent;$("adminTaskProgressPercent").textContent=percent+"%";
   $("adminTaskProgressLabel").textContent=done.length+" of "+tasks.length+" jobs finished";
   root.replaceChildren();
   [["For today",now],["Coming up",open.filter(x=>x.due_date>today())],["Whenever you’re ready",open.filter(x=>!x.due_date)]].forEach(([title,list])=>{
    if(list.length)root.append(el("h4","admin-task-group",title),...list.map(x=>renderTask(x)));
   });
   if(!open.length)root.append(el("p","communication-empty","Nothing is waiting for you. Each person’s next step will appear here."));
   if(waitingFor.length){
    const list=el("ul","admin-waiting");list.append(...waitingFor.map(text=>el("li",null,text)));
    root.append(el("h4","admin-task-group","Waiting for"),list);
   }
   completedRoot.replaceChildren(...done.map(x=>renderTask(x,true)));$("adminCompletedCount").textContent="("+done.length+")";
  }catch(error){console.error("Could not load admin tasks:",error);summary.textContent="We couldn't load your jobs. Please refresh the page and try again.";}
 }
 $("openAdminTaskEditor").addEventListener("click",()=>openEditor());
 $("closeAdminTaskEditor").addEventListener("click",()=>dialog.close());
 $("cancelAdminTaskEditor").addEventListener("click",()=>dialog.close());
 dialog.addEventListener("click",event=>{if(event.target===dialog)dialog.close();});
 form.addEventListener("submit",async event=>{
  event.preventDefault();if(!form.reportValidity())return;
  save.disabled=true;save.textContent="Saving…";$("adminTaskFormMessage").textContent="";
  const payload={title:titleInput.value.trim(),category:categoryInput.value,details:detailsInput.value.trim(),user_id:clientSelect.value||null,due_date:dueInput.value||null,updated_at:new Date().toISOString()};
  try{
   const result=idInput.value?await db.from("admin_tasks").update(payload).eq("id",idInput.value):await db.from("admin_tasks").insert(payload);
   if(result.error)throw result.error;
   dialog.close();await load();
  }catch(error){console.error("Could not save admin task:",error);$("adminTaskFormMessage").textContent="We couldn't save that task. Please try again.";}
  finally{save.disabled=false;save.textContent="Save task";}
 });
 $("adminCompletedCount").textContent="(0)";
 async function syncWorkflowTasks(){
  const todayDate= new Date();
  const todayKey=[todayDate.getFullYear(),String(todayDate.getMonth()+1).padStart(2,"0"),String(todayDate.getDate()).padStart(2,"0")].join("-");
  const {data:forms,error:formsError}=await db.from("client_onboarding").select("id,user_id,purchase_id,product_key,submitted_at");
  if(formsError)throw formsError;
  const {data:readiness,error:readinessError}=await db.from("client_programme_readiness").select("purchase_id,is_ready");
  if(readinessError)throw readinessError;
  const readyPurchases=new Set((readiness||[]).filter(x=>x.is_ready).map(x=>x.purchase_id));
  const {data:existing,error:existingError}=await db.from("admin_tasks").select("id,source_key,status").eq("task_type","workflow");
  if(existingError)throw existingError;
  const finished=new Set((existing||[]).filter(x=>x.status==="completed").map(x=>x.source_key));
  const steps=await window.reframeNextSteps({finished,names:clientNames});
  jobEmails=steps.email;jobWording=steps.live;waitingFor=steps.waiting;
  const desired=new Map(steps.jobs.map(job=>[job.source_key,job]));
  (forms||[]).forEach(form=>{
   if(!readyPurchases.has(form.purchase_id)&&!steps.refunded.has(form.purchase_id)){
    const key="programme-preparation:"+form.id;
    desired.set(key,{source_key:key,title:"Write "+(clientNames.get(form.user_id)||"client")+"’s programme",category:"Programme preparation",details:"",user_id:form.user_id,due_date:window.reframeWorkingDaysAfter(form.submitted_at,5)});
   }
  });

  const {data:access,error:accessError}=await db.from("client_access").select("user_id,status").eq("status","active");
  if(accessError)throw accessError;
  const activeIds=[...new Set((access||[]).map(x=>x.user_id).filter(Boolean))];
  const [{data:purchases,error:purchasesError},{data:schedules,error:scheduleError},{data:reviews,error:reviewError},{data:reflections,error:reflectionError},{data:checkins,error:checkinError}]=await Promise.all([
   db.from("client_purchases").select("user_id,product_key,created_at").in("product_key",Object.keys(window.reframePlans)).in("payment_status",["paid","active"]).order("created_at",{ascending:false}),
   db.from("client_programme_schedules").select("user_id,programme_start_date"),
   db.from("client_progress_reviews").select("user_id,period_start,period_end,reflection_reviewed_at"),
   db.from("client_progress_reflections").select("user_id,period_start,updated_at"),
   db.from("client_checkins").select("id,user_id,week_start,support_needed,coach_feedback,created_at")
  ]);
  if(purchasesError)throw purchasesError;if(scheduleError)throw scheduleError;if(reviewError)throw reviewError;if(reflectionError)throw reflectionError;if(checkinError)throw checkinError;

  const dateOnly=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  const periodEndFor=start=>{
   const end=new Date(start+"T12:00:00");end.setDate(end.getDate()+27);
   while(end.getDay()!==0)end.setDate(end.getDate()+1);
   return dateOnly(end);
  };
  activeIds.forEach(uid=>{
   const clientReviews=(reviews||[]).filter(x=>x.user_id===uid).sort((a,b)=>b.period_start.localeCompare(a.period_start));
   const latest=clientReviews[0];
   if(latest){
    const reflection=(reflections||[]).find(x=>x.user_id===uid&&x.period_start===latest.period_start);
    if(reflection&&!latest.reflection_reviewed_at){
     const key="progress-reflection:"+uid+":"+latest.period_start;
     desired.set(key,{source_key:key,title:"Review "+(clientNames.get(uid)||"client")+"'s reflection",category:"Progress review",details:"Mark it completed once you’ve read it.",user_id:uid,due_date:window.reframeWorkingDaysAfter(reflection.updated_at||new Date(),2)});
     return;
    }
    if(!reflection)return; // The client still needs to submit their reflection.
    if(!latest.reflection_reviewed_at)return;
   }
   const start=latest?.period_end?(()=>{const d=new Date(latest.period_end+"T12:00:00");d.setDate(d.getDate()+1);return dateOnly(d);})():(schedules||[]).find(x=>x.user_id===uid)?.programme_start_date;
   if(!start)return;
   const bought=(purchases||[]).find(x=>x.user_id===uid),planEnd=bought&&window.reframePlanEnd(bought.product_key,(schedules||[]).find(x=>x.user_id===uid)?.programme_start_date);
   if(planEnd&&start>=planEnd)return; // Their plan has finished, so there are no more reviews.
   const due=periodEndFor(start);
   if(todayKey>=due){
    const hasCheckins=(checkins||[]).some(x=>x.user_id===uid&&x.week_start>=start&&x.week_start<=due);
    const key="progress-review-due:"+uid+":"+start;
    desired.set(key,{source_key:key,title:(hasCheckins?"Prepare ":"Check ")+(clientNames.get(uid)||"client")+"'s four-week review",category:"Progress review",details:hasCheckins?"Their weekly check-ins are ready for you to look back on.":"There were no check-ins this time, so ask how they’re getting on first.",user_id:uid,due_date:due});
   }
  });

  (checkins||[]).forEach(item=>{
   if(!String(item.coach_feedback||"").trim()){
    const key="weekly-checkin-feedback:"+item.id;
    desired.set(key,{source_key:key,title:"Respond to "+(clientNames.get(item.user_id)||"client")+"'s weekly check-in",category:"Client follow-up",details:item.support_needed?"They’ve asked for some support this week.":"",user_id:item.user_id,due_date:window.reframeWorkingDaysAfter(item.created_at,2)});
   }
  });

  const {data:communications,error:communicationsError}=await db.from("client_communication_tasks").select("id,user_id,communication_type,details,created_at").eq("status","pending");
  if(communicationsError)throw communicationsError;
  (communications||[]).forEach(item=>{
   const key="communication:"+item.id;
   desired.set(key,{source_key:key,title:"Send "+item.communication_type.toLowerCase()+" to "+(clientNames.get(item.user_id)||"client"),category:"Communication",details:item.details||"Tick it off once you’ve sent it.",user_id:item.user_id,due_date:null});
  });

  for(const [key,task] of desired){
   const prior=(existing||[]).find(row=>row.source_key===key);
   if(prior){
    // If the underlying client action is still outstanding, never leave its
    // workflow reminder completed. Reopen it and refresh its details.
    const {error}=await db.from("admin_tasks").update({
     ...task,
     task_type:"workflow",
     status:"open",
     completed_at:null,
     updated_at:new Date().toISOString()
    }).eq("id",prior.id);
    if(error)throw error;
   }else{
    const {error}=await db.from("admin_tasks").insert({...task,task_type:"workflow"});
    if(error)throw error;
   }
  }
  const obsolete=(existing||[]).filter(task=>task.source_key&&!desired.has(task.source_key)&&task.status==="open");
  for(const task of obsolete){
   const {error}=await db.from("admin_tasks").update({status:"completed",completed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",task.id);
   if(error)throw error;
  }
 }
 async function refreshAll(){
  await loadClients();
  try{await syncWorkflowTasks();}
  catch(error){console.error("Could not sync workflow tasks:",error);status.textContent="Your saved tasks are available, but automatic workflow reminders could not refresh. Please check the admin task setup."; }
  await load();
 }
 // One refresh at a time, so two saves close together can't create the same job twice.
 let running=Promise.resolve();
 window.loadAdminTasks=()=>running=running.then(refreshAll,refreshAll);
 window.refreshAdminToday=()=>Promise.all([window.loadAdminTasks(),window.loadAdminOverview?.()]);
})();
