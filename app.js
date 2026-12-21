/* Configure these two values after creating the Supabase project. Never put a service_role key here. */
const SUPABASE_URL = "https://rbuegwfeqpprzkyxiwrg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_FSqQ7VHs3BdNYyHJkzm8iQ_wWEx2Fe_";
const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("DOPLNIT") && !SUPABASE_ANON_KEY.includes("DOPLNIT");
const client = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const $ = (id) => document.getElementById(id);
const authPanel = $("authPanel"), diaryPanel = $("diaryPanel"), setupNotice = $("setupNotice");
let currentUser = null;
let meals = [];

function message(text, error=false){$("authMessage").textContent=text;$("authMessage").style.color=error?"#a23a3a":"#55705e";}
function dateValue(){return $("entryDate").value || new Date().toISOString().slice(0,10);}
function number(id){return Number($(id).value)||0;}
function totals(){
  const t=meals.reduce((a,m)=>{a.kcal+=Number(m.energy_kcal)||0;a.protein+=Number(m.protein_g)||0;a.carbs+=Number(m.carbs_g)||0;a.fat+=Number(m.fat_g)||0;return a;},{kcal:0,protein:0,carbs:0,fat:0});
  $("totalEnergy").textContent=Math.round(t.kcal);$("totalProtein").textContent=t.protein.toFixed(1)+" g";$("totalCarbs").textContent=t.carbs.toFixed(1)+" g";$("totalFat").textContent=t.fat.toFixed(1)+" g";
}
function renderMeals(){
  const list=$("mealList");list.innerHTML="";
  if(!meals.length){list.innerHTML='<p class="muted">Zatím tu nejsou žádné záznamy.</p>';totals();return;}
  meals.forEach(m=>{
    const row=document.createElement("div");row.className="meal-item";
    const left=document.createElement("div"),right=document.createElement("div");right.className="right";
    const title=document.createElement("strong");title.textContent=m.food_name;
    const meta=document.createElement("small");meta.textContent=m.meal_type+" · "+m.grams+" g";
    const energy=document.createElement("strong");energy.textContent=Math.round(m.energy_kcal)+" kcal";
    const del=document.createElement("button");del.className="delete";del.textContent="Smazat";del.addEventListener("click",()=>deleteMeal(m.id));
    left.append(title,meta);right.append(energy,del);row.append(left,right);list.append(row);
  });totals();
}
async function loadMeals(){
  const {data,error}=await client.from("meal_entries").select("*").eq("entry_date",dateValue()).order("created_at");
  if(error){message("Záznamy se nepodařilo načíst: "+error.message,true);return;}
  meals=data||[];renderMeals();
}
async function showSession(session){
  currentUser=session?.user||null;
  authPanel.hidden=!!currentUser;diaryPanel.hidden=!currentUser;setupNotice.hidden=configured;
  if(currentUser){$("welcomeTitle").textContent="Můj den";$("entryDate").value=new Date().toISOString().slice(0,10);await loadMeals();}
}
async function auth(mode){
  if(!client){message("Aplikace ještě není připojená k databázi. Dokončíme nastavení Supabase.",true);return;}
  const email=$("email").value.trim(),password=$("password").value;
  const result=mode==="signup"?await client.auth.signUp({email,password}):await client.auth.signInWithPassword({email,password});
  if(result.error){message(result.error.message,true);return;}
  if(mode==="signup"&&!result.data.session){message("Účet je vytvořený. Pokud je zapnuté potvrzení e-mailu, otevři potvrzovací zprávu.");return;}
  message("Přihlášení proběhlo.");await showSession(result.data.session);
}
$("authForm").addEventListener("submit",e=>{e.preventDefault();auth("login");});
$("signupBtn").addEventListener("click",()=>auth("signup"));
$("logoutBtn").addEventListener("click",async()=>{await client.auth.signOut();await showSession(null);});
$("entryDate").addEventListener("change",loadMeals);
$("mealForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!client||!currentUser)return;
  const factor=number("grams")/100;
  const payload={user_id:currentUser.id,entry_date:dateValue(),food_name:$("foodName").value.trim(),meal_type:$("mealType").value,grams:number("grams"),energy_kcal:number("kcal")*factor,protein_g:number("protein")*factor,carbs_g:number("carbs")*factor,fat_g:number("fat")*factor};
  const {error}=await client.from("meal_entries").insert(payload);
  if(error){message("Uložení se nepodařilo: "+error.message,true);return;}
  $("mealForm").reset();await loadMeals();
});
async function deleteMeal(id){
  if(!client||!currentUser)return;
  const {error}=await client.from("meal_entries").delete().eq("id",id);
  if(error){message("Záznam se nepodařilo smazat: "+error.message,true);return;}
  await loadMeals();
}
if(configured){
  client.auth.getSession().then(({data})=>showSession(data.session));
  client.auth.onAuthStateChange((_event,session)=>{
    // Run database reads after the auth callback releases its internal lock.
    queueMicrotask(()=>{ void showSession(session); });
  });
}else{
  setupNotice.hidden=false;
  message("Nejprve je potřeba dokončit bezpečné připojení databáze.");
}