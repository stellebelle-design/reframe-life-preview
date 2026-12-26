/* Works out the next step for each person, from accepting them to the end of their plan.
   Today (admin-tasks.js) shows the result. Steps clear by themselves where the hub can tell,
   and are ticked off where it can't: emails sent from Gmail, and calls. */
(function(){
 const db=window.reframeSupabaseClient;
 if(!db)return;
 const site="https://www.reframelifecoaching.co.uk/";
 const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
 const today=()=>dateKey(new Date());
 const addDays=(from,days)=>{const d=new Date(String(from).length===10?from+"T12:00:00":from);d.setDate(d.getDate()+days);return dateKey(d);};
 const shortDate=value=>new Date(String(value).length===10?value+"T12:00:00":value).toLocaleDateString("en-GB",{day:"numeric",month:"short"});
 const longDate=value=>new Date(value+"T12:00:00").toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"});
 const workingDays=(from,days)=>window.reframeWorkingDaysAfter(from,days);
 const signOff="\n\nEstelle\nReframe Life Coaching";
 const januaryOpen=()=>Date.now()<Date.UTC(2027,1,1);

 // These jobs stay finished once ticked. Others reopen while the work is still waiting.
 window.reframeTickedByHand=key=>/^(payment-reminder|plan-end|welcome|questionnaire-reminder|first-call|carry-on):/.test(key||"");

 const emails={
  payment(name,item){
   const usable=item.accepted_plan&&(!item.january_price||januaryOpen());
   const link=site+"checkout.html?product="+item.accepted_plan+(item.january_price?"&offer=january":"");
   return {subject:"Your place with Reframe Life Coaching",body:"Hi "+name+",\n\nI just wanted to check my last email reached you. I’d still love to coach you.\n\n"+
    (usable?"If you’d like to go ahead, you can read the details and pay here:\n"+link+"\n\n":"If you’d like to go ahead, reply to this email and I’ll send you the details.\n\n")+
    "There’s no rush, and if now isn’t the right time, that’s completely fine. If you have any questions, just reply."+signOff};
  },
  welcome(name,oneOff,hasForm){
   return {subject:"Welcome to Reframe Life Coaching",body:"Hi "+name+",\n\nWelcome, I’m so pleased you’re here.\n\n"+
    (hasForm?"Thank you for filling in your questionnaire. I’ll read it carefully and build everything around you.":"The first step is your questionnaire, so I can build everything around you. You can fill it in here, using the login you made when you paid:\n"+site+"onboarding.html")+
    "\n\nI’ll send your "+(oneOff?"programme":"plan")+" within five working days of getting your answers."+signOff};
  },
  questionnaire(name){
   return {subject:"Your Reframe Life questionnaire",body:"Hi "+name+",\n\nWhen you have ten quiet minutes, could you fill in your questionnaire? I need it before I can start on your programme:\n"+site+"onboarding.html\n\nUse the login you made when you paid. If anything isn’t working or you’re not sure what to write, just reply and I’ll help."+signOff};
  },
  call(name){
   return {subject:"Shall we book your first call?",body:"Hi "+name+",\n\nYour plan is ready, so let’s book our first video call and go through it together.\n\nWhich days and times usually suit you? Send me two or three and I’ll pick one."+signOff};
  },
  carryOn(name,end){
   return {subject:"What would you like to do next?",body:"Hi "+name+",\n\nYour plan finishes on "+longDate(end)+", and I’ve loved working with you.\n\nI’d like to hear how you’re feeling about it all, and whether you’d like to carry on. If you would, I’ll go through the options with you. If you’d rather carry on by yourself, that’s great too."+signOff};
  },
  planEnd(name){return {subject:"Your request to end your plan",body:"Hi "+name+",\n\nThank you for letting me know. I’m confirming that I’ve received your request to end your plan.\n\nYour end date is: \nAnything to be refunded: "+signOff};}
 };

 // Emails and payments live outside the tables this page can read, so an admin-only function matches them.
 let peopleCache=null,peopleAt=0;
 window.reframePeople=()=>{
  if(!peopleCache||Date.now()-peopleAt>60000){
   peopleAt=Date.now();
   peopleCache=db.functions.invoke("hub-admin",{body:{action:"people"}}).then(({data,error})=>{
    if(error)throw error;
    if(!Array.isArray(data?.clients)||!Array.isArray(data?.applications))throw new Error("No people were returned.");
    return data;
   }).catch(error=>{console.error("Could not match emails and payments:",error);peopleCache=null;return null;});
  }
  return peopleCache;
 };

 /* Saved titles say "[client]"; admin-tasks.js puts the name in when it draws the list.
    finished: keys of jobs already done. names: Map of client id to name.
    Returns jobs to save, emails to offer, wording that must not be saved, who we're waiting for, and refunded purchases. */
 window.reframeNextSteps=async({finished,names})=>{
  const jobs=[],email=new Map(),live=new Map(),waiting=[];
  const [purchases,forms,readiness,schedules,messages,ended,accepted,endRequests,checkins,people]=await Promise.all([
   db.from("client_purchases").select("id,user_id,product_key,payment_status,created_at").order("created_at",{ascending:false}),
   db.from("client_onboarding").select("purchase_id,submitted_at"),
   db.from("client_programme_readiness").select("purchase_id,is_ready,updated_at"),
   db.from("client_programme_schedules").select("user_id,programme_start_date"),
   db.from("client_communication_tasks").select("user_id,communication_type,status,created_at"),
   db.rpc("get_client_retention_schedule"),
   db.from("enquiries").select("id,name,email,accepted_plan,january_price,decided_at").eq("status","accepted"),
   db.from("plan_end_requests").select("id,name,email,message,created_at"),
   db.from("client_checkins").select("user_id,created_at"),
   window.reframePeople()
  ]);
  [purchases,forms,readiness,schedules,messages,ended,accepted,endRequests,checkins].forEach(r=>{if(r.error)throw r.error;});
  const add=(key,job,mail)=>{jobs.push({source_key:key,details:"",user_id:null,...job});if(mail)email.set(key,mail);};
  const first=name=>name.trim().split(/\s+/)[0];

  // Someone has asked to end their plan. The website promises an answer within 24 hours.
  (endRequests.data||[]).forEach(x=>{
   const key="plan-end:"+x.id;
   live.set(key,{title:"Reply to "+x.name.trim()+", who wants to end their plan",details:x.message.trim()||"They didn’t add a message."});
   if(!finished.has(key))add(key,{title:"Reply to a request to end a plan",category:"Client follow-up",due_date:addDays(x.created_at,1)},{to:x.email,...emails.planEnd(first(x.name))});
  });

  // Accepted, not paid yet.
  const match=new Map((people?.applications||[]).map(x=>[x.id,x]));
  (accepted.data||[]).forEach(x=>{
   if(match.get(x.id)?.paid)return;
   const key="payment-reminder:"+x.id,remindOn=workingDays(x.decided_at,3);
   live.set(key,{title:"Send "+x.name.trim()+" a gentle reminder",details:people
    ?"Accepted on "+shortDate(x.decided_at)+" and not paid yet. If they paid with a different email, they’ll be under Clients, so tick this off."
    :"The hub couldn’t check payments just now. Look in Stripe first."});
   if(!finished.has(key)&&today()>=remindOn)add(key,{title:"Send a gentle payment reminder",category:"Communication",due_date:remindOn},{to:x.email,...emails.payment(first(x.name),x)});
   else if(people&&today()<=addDays(x.decided_at,30))waiting.push(x.name.trim()+" to pay. You accepted them on "+shortDate(x.decided_at)+".");
  });

  // Paid clients: one next step each, for their latest purchase.
  const contact=new Map((people?.clients||[]).map(x=>[x.user_id,x.email]));
  const form=new Map((forms.data||[]).map(x=>[x.purchase_id,x])),ready=new Map((readiness.data||[]).filter(x=>x.is_ready).map(x=>[x.purchase_id,x]));
  const starts=new Map((schedules.data||[]).map(x=>[x.user_id,x.programme_start_date]));
  const ends=new Map((ended.data||[]).filter(x=>x.coaching_ended_at).map(x=>[x.user_id,String(x.coaching_ended_at).slice(0,10)]));
  const seen=new Set();
  (await window.reframeClientsOnly(purchases.data)).forEach(x=>{
   // A client can have a one-off programme as well as coaching, so each kind is followed separately.
   const plan=window.reframePlans[x.product_key],kind=x.user_id+(plan?":coaching":":"+x.id);
   if(!x.user_id||!["paid","active"].includes(x.payment_status)||seen.has(kind))return;
   seen.add(kind);
   const name=names.get(x.user_id)||"New client",hello=/^New client/.test(name)?"there":first(name),to=contact.get(x.user_id)||"",bought=dateKey(new Date(x.created_at));
   if(ends.get(x.user_id)>=bought&&ends.get(x.user_id)<=today())return;
   const next=(step,job,mail)=>add(step+":"+x.id,{user_id:x.user_id,...job,title:job.title.replace(name,"[client]")},mail&&{to,...mail});
   const answered=form.get(x.id),shared=ready.get(x.id);

   if(!shared){
    const messagesSent=(messages.data||[]).filter(m=>m.user_id===x.user_id&&m.communication_type==="Welcome message"&&dateKey(new Date(m.created_at))>=bought);
    if(!finished.has("welcome:"+x.id)&&!messagesSent.length){
     next("welcome",{title:"Send "+name+" a welcome message",category:"Communication",due_date:workingDays(x.created_at,2),
      details:answered?"":"They’ve paid. Their questionnaire isn’t in yet, and the email asks for it."},emails.welcome(hello,!plan,!!answered));
    }else if(!answered){
     const remindOn=workingDays(x.created_at,3);
     if(!finished.has("questionnaire-reminder:"+x.id)&&today()>=remindOn)next("questionnaire-reminder",{title:"Ask "+name+" for their questionnaire",category:"Communication",due_date:remindOn,details:"You can’t start their programme without it."},emails.questionnaire(hello));
     else waiting.push(name+" to fill in their questionnaire. They paid on "+shortDate(x.created_at)+".");
    }
    return; // Writing the programme is its own job, added in admin-tasks.js when the questionnaire arrives.
   }
   if(!plan)return; // One-off programmes are finished once shared.

   const saved=starts.get(x.user_id),savedEnd=saved&&window.reframePlanEnd(x.product_key,saved),start=savedEnd&&savedEnd>=bought?saved:null;
   if(!start){next("start-date",{title:"Choose "+name+"’s start date",category:"Programme preparation",due_date:workingDays(shared.updated_at||new Date(),2),details:"Their check-ins, reviews and calendar begin from this date."});return;}
   const end=savedEnd;
   if(today()>=end&&finished.has("carry-on:"+x.id)){
    next("finished",{title:"Record that "+name+" has finished",category:"Business admin",due_date:addDays(end,7),details:"Their plan ended on "+shortDate(end)+". Skip this until you know they aren’t carrying on."});return;
   }
   if(today()>=addDays(end,-7)&&!finished.has("carry-on:"+x.id)){
    next("carry-on",{title:"Ask "+name+" if they’d like to carry on",category:"Client follow-up",due_date:end,details:"Their plan finishes on "+shortDate(end)+"."},emails.carryOn(hello,end));return;
   }
   // Once check-ins are coming in, the first call is behind them.
   const underway=(checkins.data||[]).some(c=>c.user_id===x.user_id&&dateKey(new Date(c.created_at))>=start);
   if(today()<end&&!underway&&!finished.has("first-call:"+x.id))next("first-call",{title:"Book "+name+"’s first call",category:"Client follow-up",due_date:start>today()?start:workingDays(shared.updated_at||new Date(),2),details:"Tick this off once it’s booked."},emails.call(hello));
  });
  const refunded=new Set((purchases.data||[]).filter(x=>x.payment_status==="refunded").map(x=>x.id));
  return {jobs,email,live,waiting,refunded};
 };
})();
