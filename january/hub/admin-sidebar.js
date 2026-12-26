/* The admin hub's places: Today, Applications, Clients, Recipes and Business, with Settings beside Sign out. */
(function(){
 const nav=document.getElementById("adminPlacesNav"),panel=document.getElementById("adminPanel");
 if(!nav||!panel)return;
 const places=[...panel.querySelectorAll(".admin-place")],links=[...document.querySelectorAll("[data-place-link]")];
 const isAdmin=()=>document.body.classList.contains("hub-admin-mode");
 const fromAddress=()=>{const name=location.hash.replace("#hub-","");return places.some(x=>x.dataset.place===name)?name:"today";};

 function show(name){
  if(!isAdmin())return;
  window.showClientHubSection?.("adminPanel");
  places.forEach(place=>place.hidden=place.dataset.place!==name);
  links.forEach(link=>link.dataset.placeLink===name?link.setAttribute("aria-current","page"):link.removeAttribute("aria-current"));
 }
 // The address remembers the place, so Back and refreshing the page both work.
 function go(name){
  if(location.hash!=="#hub-"+name)history.pushState(null,"","#hub-"+name);
  show(name);
 }
 links.forEach(link=>link.addEventListener("click",event=>{event.preventDefault();go(link.dataset.placeLink);}));
 window.addEventListener("popstate",()=>show(fromAddress()));

 // Opens whichever place holds a section, unfolds it and moves to it.
 window.showAdminSection=id=>{
  const section=document.getElementById(id),place=section?.closest(".admin-place");
  if(!place)return;
  go(place.dataset.place);
  const group=section.closest("details");if(group)group.open=true;
  (group||section).scrollIntoView({block:"start"});
 };
 panel.addEventListener("click",event=>{
  const link=event.target.closest('a[href^="#admin"]');
  if(link){event.preventDefault();window.showAdminSection(link.getAttribute("href").slice(1));return;}
  const view=event.target.closest("[data-client-view]");
  if(view)window.showClientHubSection?.(view.dataset.clientView);
 });
 window.setAdminCount=(name,count)=>{
  const badge=nav.querySelector('[data-count="'+name+'"]');
  badge.textContent=count;badge.hidden=!count;
 };
 window.startAdminPlaces=()=>{
  nav.hidden=false;document.querySelector(".admin-settings-link").hidden=false;
  document.getElementById("adminTodayDate").textContent=new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"});
  show(fromAddress());
 };
})();
