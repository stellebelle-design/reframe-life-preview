// Made-up people only
// Try-out copy only: stands in for the real database. It has no connection to the real hub, and refreshing resets it.
window.REFRAME_SUPABASE_CONFIG={url:"demo",publishableKey:"demo"};
(()=>{
const pageLoaded=new Promise(r=>addEventListener('load',r));
const d=n=>{const x=new Date(Date.now()+n*864e5);return x.toISOString().slice(0,10)}, t=n=>new Date(Date.now()+n*864e5).toISOString();
const mon=k=>{const x=new Date();x.setDate(x.getDate()-((x.getDay()+6)%7)-7*k);return x.toISOString().slice(0,10)};
const P=[["u1","Maya Hughes","coaching_6_month","active",-40],["u2","Priya Shah","coaching_8_week","paid",-20],["u3","Tom Ellis","coaching_4_week","paid",-13],["u4","Hannah Cole","coaching_12_week","paid",-2]];
const q=(n,g)=>({full_name:n,age:"27",goal:g,training_days:"3",equipment:"Commercial gym",sleep:"7 hours",food_preferences:"Vegetarian",biggest_barrier:"Finding time after work"});
const daysAgo=t2=>t(-t2),application=(id,days,values)=>({id,created_at:daysAgo(days),question:"",is_adult:true,status:"new",decided_at:null,accepted_plan:null,january_price:false,...values});
const sunday=()=>{const x=new Date();x.setDate(x.getDate()-(x.getDay()||7));x.setHours(18);return x.toISOString()};
const T={
admin_users:[{user_id:"demo-admin"}],
client_access:[{user_id:"demo-admin",status:"active"},...P.map(p=>({user_id:p[0],status:"active"})),{user_id:"u5",status:"active"}],
client_purchases:[...P.map(p=>({id:"p"+p[0],user_id:p[0],product_key:p[2],payment_status:p[3],created_at:t(p[4]-3)})),{id:"pu5",user_id:"u5",product_key:"coaching_4_week",payment_status:"paid",created_at:t(-1)}],
client_onboarding:P.map(p=>({id:"o"+p[0],purchase_id:"p"+p[0],user_id:p[0],product_key:p[2],responses:q(p[1],"Feel stronger and more consistent"),health_responses:{details:"None to mention"},health_information_consent:true,health_information_consented_at:t(p[4]-2),submitted_at:t(p[4]-1)})),
client_programme_readiness:P.slice(0,3).map(p=>({purchase_id:"p"+p[0],user_id:p[0],is_ready:true})),
client_programme_schedules:P.slice(0,3).map(p=>({user_id:p[0],programme_start_date:d(p[4])})),
client_checkins:[["u1",1],["u2",1],["u3",1],["u1",2],["u2",2],["u1",3]].map(([u,k],i)=>({id:"c"+i,user_id:u,created_at:sunday(),week_start:mon(k),energy:4,mood:3,confidence:4,consistency:3,wins:"Got to the gym twice and cooked on Sunday",support_needed:i<2?"Ideas for quick lunches":"",coach_feedback:k===1&&u!=="u3"?"":"Lovely week, well done."})),
client_progress_reviews:[],client_progress_reflections:[],client_communication_tasks:[{id:"m1",user_id:"u4",communication_type:"Welcome message",details:"",status:"pending",created_at:t(-2)}],
admin_tasks:[{id:"t1",task_type:"manual",title:"Video call with Priya",category:"Other",user_id:"u2",due_date:d(1),status:"open",created_at:t(-1),details:""}],
enquiries: [
        application("demo-1", 1, {
          name: "Example Person One", email: "one@example.com", plan: "coaching_4_week",
          goal: "I’d like to feel stronger and more confident using the weights area.",
          normal_week: "I work Monday to Friday and I’m free most evenings after six.",
          exercise: "I enjoy walking and swimming. I don’t enjoy running.",
          question: "Can I do some of the sessions at home?"
        }),
        application("demo-2", 0, {
          name: "Example Person Two", email: "two@example.com", plan: "not_sure",
          goal: "I want a routine that I can keep up around my shifts.",
          normal_week: "My shifts change every week, so some weeks I only have two free days.",
          exercise: "I like classes with friends. I don’t like long sessions."
        }),
        application("demo-3", 6, {
          name: "Example Person Three", email: "three@example.com", plan: "coaching_8_week",
          goal: "Building up to my first pull-up.", normal_week: "Three free evenings.", exercise: "I enjoy weights.",
          status: "accepted", decided_at: daysAgo(5), accepted_plan: "coaching_8_week", january_price: true
        })
      ],
recipes:["Berry overnight oats","Harissa chickpeas","Lemon salmon"].map((r,i)=>({id:"r"+i,title:r,category:"lunch",is_published:true,ingredients:["a"],instructions:["b"]}))};
let idn=0;
function Q(n){let f=[],op="s",pl,one=0,ord=[],conf;const o={select(){return o},eq(k,v){f.push(r=>r[k]===v);return o},in(k,v){f.push(r=>v.includes(r[k]));return o},order(k,a){ord.push([k,a?.ascending!==false]);return o},limit(){return o},maybeSingle(){one=1;return o},single(){one=1;return o},insert(p){op="i";pl=p;return o},update(p){op="u";pl=p;return o},upsert(p,c){op="x";pl=p;conf=c?.onConflict.split(",");return o},delete(){op="d";return o},
then(a,b){let t=T[n]||(T[n]=[]),r;const m=x=>f.every(g=>g(x));if(op==="s")r=t.filter(m).slice();if(op==="u"){r=t.filter(m);r.forEach(x=>Object.assign(x,pl))}if(op==="i"){r=[{id:"n"+idn++,created_at:new Date().toISOString(),status:"open",...pl}];t.push(...r)}if(op==="x"){let e=t.find(x=>conf.every(k=>x[k]===pl[k]));if(e)Object.assign(e,pl);else t.push(e={id:"n"+idn++,created_at:new Date().toISOString(),...pl});r=[e]}if(op==="d"){r=t.filter(m);T[n]=t.filter(x=>!m(x))}
ord.reverse().forEach(([k,asc])=>r.sort((x,y)=>String(x[k]).localeCompare(String(y[k]))*(asc?1:-1)));return pageLoaded.then(()=>({data:one?(r[0]||null):r,error:null})).then(a,b)}};return o}
const s={user:{id:"demo-admin",email:"demo@example.com"}};
const madeUpPeople=()=>({clients:[["u1","Maya Hughes"],["u2","Priya Shah"],["u3","Tom Ellis"],["u4","Hannah Cole"],["u5","Ella Frost"],["u6","Grace Lin"]].map(([user_id,name])=>({user_id,name,email:name.split(" ")[0].toLowerCase()+"@example.com"})),
applications:T.enquiries.filter(x=>x.status==="accepted").map(x=>({id:x.id,paid:false}))});
// Made-up income that matches the made-up clients: [pounds, days ago, refunded?]
function madeUpMonths(){const months={};[[99,43],[99,13],[219,23],[119,16],[309,5],[119,1],[30,30],[30,28],[30,28,true]].forEach(([p,ago,back])=>{
const x=new Date(Date.now()-ago*864e5),k=x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0"),m=months[k]||(months[k]={month:k,received:0,refunded:0,fees:0});
if(back)m.refunded+=p*100;else{m.received+=p*100;m.fees+=Math.round(p*1.5+20);}});return Object.values(months).sort((a,b)=>b.month.localeCompare(a.month));}
T.client_access.push({user_id:"u6",status:"active"});
T.client_purchases.push({id:"pu6",user_id:"u6",product_key:"personalised_programme",payment_status:"paid",created_at:t(-30)},{id:"pu7",user_id:"u6",product_key:"personalised_programme",payment_status:"refunded",created_at:t(-28)});
T.client_onboarding.push({id:"ou6",purchase_id:"pu6",user_id:"u6",product_key:"personalised_programme",responses:q("Grace Lin","Learn a simple gym routine"),health_responses:{details:"None to mention"},health_information_consent:true,health_information_consented_at:t(-29),submitted_at:t(-29)});
T.client_programme_readiness.push({purchase_id:"pu6",user_id:"u6",is_ready:true,updated_at:t(-25)});
window.supabase={createClient:()=>({from:Q,rpc:async(name,v)=>{const t=T.retention||(T.retention=[]);if(name==="record_client_coaching_end")t.push({user_id:v.p_user_id,coaching_ended_at:v.p_coaching_ended_at});return{data:t,error:null}},functions:{invoke:async (name,options)=>({data:options?.body?.action==="people"?madeUpPeople():options?.body?.action==="income"?{live:true,january:{used:0,max:5},programme:{used:0,max:10},months:madeUpMonths()}:{copy:null},error:null})},storage:{from:()=>({})},auth:{getSession:async()=>({data:{session:s}}),getUser:async()=>({data:{user:s.user}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({}),signInWithPassword:async()=>({data:{session:s}})}})};
})();
document.addEventListener("DOMContentLoaded", () => {
  const banner = document.createElement("p");
  banner.textContent = "Try-out copy with made-up people. Nothing here changes your real hub.";
  banner.style.cssText = "margin:0;padding:12px 20px;background:#D9CFB4;color:#17160F;text-align:center;font-size:1rem";
  document.body.prepend(banner);
});
