const SUPABASE_URL = "https://rbuegwfeqpprzkyxiwrg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_FSqQ7VHs3BdNYyHJkzm8iQ_wWEx2Fe_";
const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("DOPLNIT") && !SUPABASE_ANON_KEY.includes("DOPLNIT");
const client = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const $ = (id) => document.getElementById(id);
const authPanel = $("authPanel"), diaryPanel = $("diaryPanel"), setupNotice = $("setupNotice");
let currentUser = null;
let meals = [];
let selectedProduct = null;
let editingMealId = null;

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
    const unit=m.quantity_unit||"g";
    const meta=document.createElement("small");meta.textContent=m.meal_type+" · "+m.grams+" "+unit;
    const nutrition=document.createElement("small");
    nutrition.className="meal-nutrition";
    nutrition.textContent="Bílkoviny "+(Number(m.protein_g)||0).toFixed(1)+" g · Sacharidy "+(Number(m.carbs_g)||0).toFixed(1)+" g · Tuky "+(Number(m.fat_g)||0).toFixed(1)+" g";
    const energy=document.createElement("strong");energy.textContent=Math.round(Number(m.energy_kcal)||0)+" kcal";
    const edit=document.createElement("button");edit.className="edit";edit.textContent="Upravit";edit.addEventListener("click",()=>editMeal(m));
    const del=document.createElement("button");del.className="delete";del.textContent="Smazat";del.addEventListener("click",()=>deleteMeal(m.id));
    left.append(title,meta,nutrition);right.append(energy,edit,del);row.append(left,right);list.append(row);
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
async function auth(){
  if(!client){message("Aplikace ještě není připojená k databázi.",true);return;}
  const email=$("email").value.trim(),password=$("password").value;
  const result=await client.auth.signInWithPassword({email,password});
  if(result.error){message(result.error.message,true);return;}
  message("Přihlášení proběhlo.");await showSession(result.data.session);
}
$("authForm").addEventListener("submit",e=>{e.preventDefault();auth();});
$("logoutBtn").addEventListener("click",async()=>{await client.auth.signOut();await showSession(null);});
$("entryDate").addEventListener("change",loadMeals);

function nutrientValue(n, keys){
  for(const key of keys){
    const raw=n?.[key];
    if(raw===null||raw===undefined||raw==="")continue;
    const value=Number(raw);
    if(Number.isFinite(value)&&value>=0)return value;
  }
  return null;
}
function productNutrition(product, unit){
  const n=product?.nutriments||{};
  const suffix=unit==="ml"?"_100ml":"_100g";
  const fallbackSuffix="_100g";
  const read=(base)=>{
    const exact=nutrientValue(n,[base+suffix,base+"_value"+suffix]);
    if(exact!==null)return {value:exact,fallback:false};
    if(unit==="ml"){
      const fallback=nutrientValue(n,[base+fallbackSuffix,base+"_value"+fallbackSuffix]);
      if(fallback!==null)return {value:fallback,fallback:true};
    }
    return {value:null,fallback:false};
  };
  const readEnergy=()=>{
    const kcal=read("energy-kcal");
    if(kcal.value!==null)return kcal;
    const kj=read("energy-kj");
    const legacyKj=kj.value===null?read("energy"):kj;
    return legacyKj.value!==null?{value:legacyKj.value/4.184,fallback:legacyKj.fallback}:{value:null,fallback:false};
  };
  const kcal=readEnergy();
  const protein=read("proteins");
  const carbs=read("carbohydrates");
  const fat=read("fat");
  return {
    kcal:kcal.value,
    protein:protein.value,
    carbs:carbs.value,
    fat:fat.value,
    approximate:[kcal,protein,carbs,fat].some(item=>item.fallback)
  };
}
function applySelectedProduct(){
  if(!selectedProduct)return;
  const unit=$("quantityUnit").value, values=productNutrition(selectedProduct,unit);
  $("foodName").value=[selectedProduct.product_name,selectedProduct.brands].filter(Boolean).join(" – ").slice(0,100);
  $("kcal").value=values.kcal===null?"":Number(values.kcal.toFixed(1));
  $("protein").value=values.protein===null?"":Number(values.protein.toFixed(1));
  $("carbs").value=values.carbs===null?"":Number(values.carbs.toFixed(1));
  $("fat").value=values.fat===null?"":Number(values.fat.toFixed(1));
  document.querySelectorAll(".basisUnit").forEach(el=>el.textContent=unit);
  $("basisUnitEnergy").textContent=unit;
  const missing=Object.entries(values).filter(([k,v])=>!["approximate"].includes(k)&&v===null).map(([k])=>({kcal:"energie",protein:"bílkoviny",carbs:"sacharidy",fat:"tuky"}[k]));
  $("nutrientFields").hidden=!missing.length;
  $("manualNutritionBtn").hidden=!missing.length;
  $("searchStatus").textContent=missing.length
    ?"U části údajů databáze chybí hodnoty na 100 "+unit+": "+missing.join(", ")+". Doplň chybějící údaje podle obalu. Aplikace je nebude tiše ukládat jako nulu."
    :values.approximate
      ?"Databáze nemá některé hodnoty na 100 ml, proto byly převzaty z údajů na 100 g jako orientační odhad. U mléka je výsledek přibližný; zkontroluj ho podle obalu."
      :"Výrobek vybrán. Všechny hodnoty jsou převzaty z databáze pro 100 "+unit+". Zkontroluj je podle obalu.";
}
$("quantityUnit").addEventListener("change",applySelectedProduct);
$("manualNutritionBtn").addEventListener("click",()=>{
  $("nutrientFields").hidden=false;
  $("manualNutritionBtn").hidden=true;
  $("searchStatus").textContent="Doplň výživové hodnoty na 100 g/ml podle obalu. Hodnotu 0 zadej výslovně, pokud živina není obsažena.";
});

function renderFoodResults(products){
  const box=$("foodResults");box.innerHTML="";
  if(!products.length){box.hidden=true;$("searchStatus").textContent="Nic vhodného jsme nenašli. Zkus přesnější název nebo údaje vyplň ručně.";return;}
  products.slice(0,8).forEach(product=>{
    const btn=document.createElement("button");btn.type="button";btn.className="food-result";
    const name=document.createElement("strong");name.textContent=product.product_name||"Neznámý výrobek";
    const brand=document.createElement("small");brand.textContent=[product.brands,product.quantity].filter(Boolean).join(" · ")||"Bez značky";
    btn.append(name,brand);
    btn.addEventListener("click",()=>{
      selectedProduct=product;applySelectedProduct();box.hidden=true;
    });
    box.append(btn);
  });
  box.hidden=false;$("searchStatus").textContent="Vyber správný výrobek ze seznamu. Údaje zkontroluj podle obalu.";
}
async function searchFood(){
  const term=$("foodSearch").value.trim();
  if(term.length<2){$("searchStatus").textContent="Zadej alespoň dva znaky.";return;}
  $("searchFoodBtn").disabled=true;
  $("searchStatus").textContent="Hledám především české potraviny a nápoje…";
  $("foodResults").hidden=true;
  selectedProduct=null;
  try{
    const fields="product_name,product_name_cs,generic_name,generic_name_cs,brands,quantity,nutriments,code,languages_tags,countries_tags";
    const params=new URLSearchParams({
      search_terms:term,search_simple:"1",action:"process",json:"1",
      page_size:"30",fields,lc:"cs",cc:"cz",sort_by:"unique_scans_n"
    });
    let data=null,lastError=null;
    for(const host of ["https://world.openfoodfacts.org","https://world.openfoodfacts.net"]){
      try{
        const response=await fetch(host+"/cgi/search.pl?"+params.toString(),{
          method:"GET",mode:"cors",headers:{"Accept":"application/json"}
        });
        if(!response.ok)throw new Error("Databáze odpověděla chybou "+response.status+".");
        data=await response.json();
        if(data&&Array.isArray(data.products))break;
        throw new Error("Databáze vrátila neplatnou odpověď.");
      }catch(error){lastError=error;data=null;}
    }
    if(!data)throw lastError||new Error("Databáze není dostupná.");
    const normalizeText=value=>(value||"").toString().normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLocaleLowerCase("cs").trim();
    const searchTerm=normalizeText(term);
    const normalized=(data.products||[]).map(p=>{
      const primaryName=p.product_name_cs||p.product_name||p.generic_name_cs||p.generic_name||"";
      const names=[p.product_name_cs,p.product_name,p.generic_name_cs,p.generic_name].filter(Boolean);
      const brandNames=(p.brands||"").split(",").map(normalizeText).filter(Boolean);
      const isBrandSearch=brandNames.some(brand=>brand===searchTerm||brand.includes(searchTerm));
      const cleanNames=names.map(name=>{
        let clean=normalizeText(name);
        // Open Food Facts sometimes prepends the retailer's brand (e.g. "Rohlik.cz")
        // to an unrelated product name. Do not treat that prefix as the food name.
        if(isBrandSearch){
          for(const brand of brandNames){
            const escaped=brand.replace(/[.*+?^${}()|[\]\\]/g,"\\    const normalized=(data.products||[]).map(p=>{
      const primaryName=p.product_name_cs||p.product_name||p.generic_name_cs||p.generic_name||"";
      const names=[p.product_name_cs,p.product_name,p.generic_name_cs,p.generic_name].filter(Boolean);
      return {
        ...p,
        product_name:primaryName,
        _nameMatch:names.some(name=>normalizeText(name).includes(searchTerm)),
        _csName:!!(p.product_name_cs||p.generic_name_cs),
        _csLanguage:(p.languages_tags||[]).some(tag=>tag==="en:cs"||tag==="cs"),
        _czCountry:(p.countries_tags||[]).some(tag=>tag==="en:czech-republic"||tag==="cs:cesko")
      };
    });
    const nameMatches=normalized.filter(p=>p._nameMatch);
    const candidates=nameMatches.length?nameMatches:normalized;");
            clean=clean.replace(new RegExp("^"+escaped+"\\.cz(?:\\s+|$)"),"").trim();
          }
        }
        return clean;
      });
      return {
        ...p,
        product_name:primaryName,
        _nameMatch:cleanNames.some(name=>name.includes(searchTerm)),
        _csName:!!(p.product_name_cs||p.generic_name_cs),
        _csLanguage:(p.languages_tags||[]).some(tag=>tag==="en:cs"||tag==="cs"),
        _czCountry:(p.countries_tags||[]).some(tag=>tag==="en:czech-republic"||tag==="cs:cesko")
      };
    });
    // Never fall back to brand-only matches: a food search must match the product name.
    const candidates=normalized.filter(p=>p._nameMatch);
    const unique=new Map();
    candidates.forEach(p=>{
      if(!p.product_name)return;
      const n=productNutrition(p,"g");
      if(!Object.values(n).some(value=>value!==null))return;
      const key=p.code||[p.product_name,p.brands,p.quantity].join("|");
      const previous=unique.get(key);
      const score=(p._nameMatch?10:0)+(p._czCountry?4:0)+(p._csLanguage?3:0)+(p._csName?5:0);
      const previousScore=previous?(previous._nameMatch?10:0)+(previous._czCountry?4:0)+(previous._csLanguage?3:0)+(previous._csName?5:0):-1;
      if(!previous||score>previousScore)unique.set(key,p);
    });
    const products=[...unique.values()].sort((a,b)=>{
      const score=p=>(p._nameMatch?10:0)+(p._csName?5:0)+(p._czCountry?4:0)+(p._csLanguage?3:0);
      return score(b)-score(a);
    });
    renderFoodResults(products);
  }catch(error){
    $("searchStatus").textContent="Vyhledávání se teď nepodařilo. Zkus to prosím znovu za chvíli.";
  }finally{$("searchFoodBtn").disabled=false;}
}
$("searchFoodBtn").addEventListener("click",searchFood);
$("foodSearch").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();searchFood();}});
$("foodName").addEventListener("input",()=>{selectedProduct=null;});

function resetMealEditor(){
  editingMealId=null;
  $("mealForm").reset();
  $("mealFormTitle").textContent="Přidat jídlo";
  $("mealFormEyebrow").textContent="NOVÝ ZÁZNAM";
  const saveButton=$("mealForm").querySelector('button[type="submit"]');
  saveButton.textContent="Uložit jídlo";
  saveButton.classList.remove("is-saving","is-saved","is-error");
  $("cancelEditBtn").hidden=true;
  $("foodResults").hidden=true;
  $("nutrientFields").hidden=true;
  $("manualNutritionBtn").hidden=false;
  selectedProduct=null;
  document.querySelectorAll(".basisUnit").forEach(el=>el.textContent="g");
  $("basisUnitEnergy").textContent="g";
}
function editMeal(meal){
  editingMealId=meal.id;
  $("mealFormTitle").textContent="Upravit jídlo";
  $("mealFormEyebrow").textContent="ÚPRAVA ZÁZNAMU";
  $("foodName").value=meal.food_name||"";
  $("mealType").value=meal.meal_type||"Jiné";
  $("quantity").value=meal.grams??"";
  $("quantityUnit").value=meal.quantity_unit||"g";
  const amount=Number(meal.grams)||0;
  const factor=amount>0?100/amount:0;
  $("kcal").value=((Number(meal.energy_kcal)||0)*factor).toFixed(1);
  $("protein").value=((Number(meal.protein_g)||0)*factor).toFixed(1);
  $("carbs").value=((Number(meal.carbs_g)||0)*factor).toFixed(1);
  $("fat").value=((Number(meal.fat_g)||0)*factor).toFixed(1);
  document.querySelectorAll(".basisUnit").forEach(el=>el.textContent=$("quantityUnit").value);
  $("basisUnitEnergy").textContent=$("quantityUnit").value;
  const saveButton=$("mealForm").querySelector('button[type="submit"]');
  saveButton.textContent="Uložit změny";
  saveButton.classList.remove("is-saving","is-saved","is-error");
  $("cancelEditBtn").hidden=false;
  $("nutrientFields").hidden=true;
  $("manualNutritionBtn").hidden=false;
  $("searchStatus").textContent="Uprav údaje a ulož změny. Výživové hodnoty jsou zachovány podle původního záznamu.";
  $("mealForm").scrollIntoView({behavior:"smooth",block:"start"});
}
$("cancelEditBtn").addEventListener("click",resetMealEditor);
$("mealForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const status=$("searchStatus");
  const saveButton=$("mealForm").querySelector('button[type="submit"]');
  const setSaveState=(state,label)=>{
    saveButton.classList.remove("is-saving","is-saved","is-error");
    if(state)saveButton.classList.add(state);
    saveButton.textContent=label;
  };
  if(!client||!currentUser){
    status.textContent="Nejsi přihlášená. Přihlas se prosím znovu.";
    setSaveState("is-error","Chyba při ukládání");
    return;
  }
  const foodName=$("foodName").value.trim();
  const amount=number("quantity");
  const unit=$("quantityUnit").value;
  if(!foodName||!Number.isFinite(amount)||amount<=0){
    status.textContent="Vyber potravinu a zadej její množství.";
    setSaveState("is-error","Zkontroluj údaje");
    return;
  }
  const nutrientIds=["kcal","protein","carbs","fat"];
  const missingNutrients=nutrientIds.filter(id=>$(id).value.trim()===""||!Number.isFinite(Number($(id).value))||Number($(id).value)<0);
  if(missingNutrients.length){
    $("nutrientFields").hidden=false;
    $("manualNutritionBtn").hidden=true;
    status.textContent="Nelze uložit: chybí "+missingNutrients.map(id=>({kcal:"energie",protein:"bílkoviny",carbs:"sacharidy",fat:"tuky"}[id])).join(", ")+". Doplň hodnoty na 100 "+unit+" podle obalu; pokud je hodnota nulová, zadej 0.";
    setSaveState("is-error","Doplň hodnoty");
    return;
  }
  const factor=amount/100;
  const payload={
    user_id:currentUser.id,
    entry_date:dateValue(),
    food_name:foodName,
    meal_type:$("mealType").value,
    grams:amount,
    quantity_unit:unit,
    energy_kcal:number("kcal")*factor,
    protein_g:number("protein")*factor,
    carbs_g:number("carbs")*factor,
    fat_g:number("fat")*factor
  };
  saveButton.disabled=true;
  setSaveState("is-saving","Ukládám…");
  status.textContent="Ukládám jídlo do deníku…";
  try{
    const result=editingMealId
      ?await client.from("meal_entries").update(payload).eq("id",editingMealId).eq("user_id",currentUser.id).select("id").maybeSingle()
      :await client.from("meal_entries").insert(payload);
    const {data:updatedRow,error}=result;
    if(error|| (editingMealId&&!updatedRow)){
      status.textContent=error?.message&&error.message.includes("quantity_unit")
        ?"Databáze ještě nemá připravenou jednotku g/ml. Je potřeba dokončit aktualizaci databáze."
        :(!updatedRow&&editingMealId?"Záznam se nepodařilo upravit. Zkontroluj prosím přihlášení a zkus to znovu.":"Jídlo se nepodařilo uložit: "+(error?.message||"neznámá chyba"));
      setSaveState("is-error","Neuloženo – zkusit znovu");
      return;
    }
    const wasEditing=!!editingMealId;
    resetMealEditor();
    status.textContent=wasEditing
      ?"Změny jídla byly úspěšně uloženy."
      :"Jídlo bylo úspěšně uloženo do denního záznamu.";
    setSaveState("is-saved",wasEditing?"Změny uloženy ✓":"Uloženo ✓");
    await loadMeals();
  }catch(error){
    status.textContent="Při ukládání nastala chyba: "+(error?.message||"zkus to prosím znovu.");
    setSaveState("is-error","Neuloženo – zkusit znovu");
  }finally{
    saveButton.disabled=false;
  }
});
$("mealForm").addEventListener("input",()=>{
  const saveButton=$("mealForm").querySelector('button[type="submit"]');
  saveButton.classList.remove("is-saving","is-saved","is-error");
  if(editingMealId)saveButton.textContent="Uložit změny";
  else saveButton.textContent="Uložit jídlo";
});
async function deleteMeal(id){
  if(!client||!currentUser)return;
  const {error}=await client.from("meal_entries").delete().eq("id",id);
  if(error){message("Záznam se nepodařilo smazat: "+error.message,true);return;}
  await loadMeals();
}
if(configured){
  client.auth.getSession().then(({data})=>showSession(data.session));
  client.auth.onAuthStateChange((_event,session)=>{queueMicrotask(()=>{void showSession(session);});});
}else{
  setupNotice.hidden=false;message("Nejprve je potřeba dokončit bezpečné připojení databáze.");
}