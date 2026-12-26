const SUPABASE_URL = "https://rbuegwfeqpprzkyxiwrg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_FSqQ7VHs3BdNYyHJkzm8iQ_wWEx2Fe_";
const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("DOPLNIT") && !SUPABASE_ANON_KEY.includes("DOPLNIT");
const client = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const $ = (id) => document.getElementById(id);
const authPanel = $("authPanel"), diaryPanel = $("diaryPanel"), setupNotice = $("setupNotice");
let currentUser = null;
let meals = [];
let activities = [];
let selectedProduct = null;
let editingMealId = null;
let editingMealMetadata = null;
let editingActivityId = null;


function productPackageImage(product){
  const candidate=product?.image_front_url||product?.image_front_small_url||product?.image_url||"";
  return /^https?:\/\//i.test(candidate)?candidate:"";
}
function productRetailer(product){
  const raw=[product?.stores, ...(Array.isArray(product?.stores_tags)?product.stores_tags:[])].filter(Boolean).join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const matches=[
    ["BILLA",/\bbilla\b/], ["PENNY",/\bpenny\b/], ["Albert",/\balbert\b/],
    ["Kaufland",/\bkaufland\b/], ["Lidl",/\blidl\b/]
  ].filter(([,re])=>re.test(raw)).map(([name])=>name);
  return [...new Set(matches)].join(", ");
}
function mealImageForEntry(meal){return meal?.product_image_url||foodImageForName(meal?.food_name||"");}
function foodImageForName(name){
  const value=(name||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("cs").replace(/[^a-z0-9]+/g," ").trim();
  // Jeden centrální obrázek pro všechny názvové varianty stejného jídla.
  // Specifická česká jídla mají přednost před obecnými skupinami surovin.
  const dishes=[
    {match:/svickova/,url:"https://upload.wikimedia.org/wikipedia/commons/1/1f/Sv%C3%AD%C4%8Dkov%C3%A1_s_knedl%C3%ADky.jpg"},
    {match:/rizek|schnitzel/,url:"https://upload.wikimedia.org/wikipedia/commons/6/6b/Schnitzel_platter.jpg"},
    {match:/gulas/,url:"https://upload.wikimedia.org/wikipedia/commons/4/4c/Hospodsky_gulasek.jpg"},
    {match:/smazeny syr|smazak/,url:"https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c4/SMAZENY_SYR_2020.jpg/1280px-SMAZENY_SYR_2020.jpg"},
    {match:/smazeny kvetak|smazeny kvetacek/,url:"https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=900&h=650&fit=crop"},
    {match:/chlebicek|jednohubk|oblozeny chleb/,url:"https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e0/Open_sandwiches_2014_CR_1.jpg/1280px-Open_sandwiches_2014_CR_1.jpg"},
    {match:/aspik/,url:"https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Oblo%C5%BEen%C3%BD_aspik_ve_form%C4%9B.jpg/1280px-Oblo%C5%BEen%C3%BD_aspik_ve_form%C4%9B.jpg"},
    {match:/oblozene vejce|rusk[e]? vejce/,url:"https://thumb.wikimedia.org/wikipedia/commons/thumb/3/34/Rusk%C3%A9_vejce_dom%C3%A1c%C3%AD_v%C3%BDroba_10.jpg/1280px-Rusk%C3%A9_vejce_dom%C3%A1c%C3%AD_v%C3%BDroba_10.jpg"},
    {match:/vlassky salat/,url:"https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Vla%C5%A1sk%C3%BD_sal%C3%A1t_oblo%C5%BEen%C3%BD_01.jpg/1280px-Vla%C5%A1sk%C3%BD_sal%C3%A1t_oblo%C5%BEen%C3%BD_01.jpg"},
    {match:/bramborovy salat/,url:"https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Bramborov%C3%BD_sal%C3%A1t_-_detail.jpg/1280px-Bramborov%C3%BD_sal%C3%A1t_-_detail.jpg"},
    {match:/vajecna pomazanka/,url:"https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Vaje%C4%8Dn%C3%A1_pomaz%C3%A1nka_v_misce_I.jpg/1280px-Vaje%C4%8Dn%C3%A1_pomaz%C3%A1nka_v_misce_I.jpg"},
    {match:/tlacenka/,url:"https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/Tla%C4%8Denka_s_cibul%C3%AD%2C_octem_a_pep%C5%99em_06.jpg/1280px-Tla%C4%8Denka_s_cibul%C3%AD%2C_octem_a_pep%C5%99em_06.jpg"},
    {match:/utopenec|utopenci/,url:"https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/Utopenci.jpeg/1280px-Utopenci.jpeg"},
    {match:/koprova omacka/,url:"https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Koprov%C3%A1_om%C3%A1%C4%8Dka_s_vejcem_a_va%C5%99en%C3%BDm_bramborem_-_detail.jpg/1280px-Koprov%C3%A1_om%C3%A1%C4%8Dka_s_vejcem_a_va%C5%99en%C3%BDm_bramborem_-_detail.jpg"},
    {match:/rajska omacka/,url:"https://upload.wikimedia.org/wikipedia/commons/thumb/c/cf/Hov%C4%9Bz%C3%AD_maso%2C_rajsk%C3%A1_om%C3%A1%C4%8Dka%2C_houskov%C3%A9_knedl%C3%ADky.jpg/1280px-Hov%C4%9Bz%C3%AD_maso%2C_rajsk%C3%A1_om%C3%A1%C4%8Dka%2C_houskov%C3%A9_knedl%C3%ADky.jpg"},
    {match:/svickova/,url:"https://upload.wikimedia.org/wikipedia/commons/1/1f/Sv%C3%AD%C4%8Dkov%C3%A1_s_knedl%C3%ADky.jpg"},
    {match:/sekan[aá]|karbanat|masova koule/,url:"https://images.unsplash.com/photo-1544025162-d76694265947?w=900&h=650&fit=crop"},
    {match:/palacink|livanc|lievanc/,url:"https://images.unsplash.com/photo-1528207776546-365bb710ee93?w=900&h=650&fit=crop"},
    {match:/rizoto/,url:"https://images.unsplash.com/photo-1476124369491-e7addf5db371?w=900&h=650&fit=crop"},
    {match:/pizza/,url:"https://images.unsplash.com/photo-1513104890138-7c749659a591?w=900&h=650&fit=crop"},
    {match:/lasagn/,url:"https://images.unsplash.com/photo-1574894709920-11b28e7367e3?w=900&h=650&fit=crop"}
  ];
  const dish=dishes.find(item=>item.match.test(value));
  if(dish)return dish.url;
  // Společné fotografie běžných potravin a skupin jídel.
  const groups=[
    {match:/jabl|apple/,url:"https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=900&h=650&fit=crop"},
    {match:/banan/,url:"https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=900&h=650&fit=crop"},
    {match:/hrus|pear/,url:"https://images.unsplash.com/photo-1514756331096-242fdeb70d4a?w=900&h=650&fit=crop"},
    {match:/pomeran|citrus|mandar|citron/,url:"https://images.unsplash.com/photo-1547514701-42782101795e?w=900&h=650&fit=crop"},
    {match:/jahod|boruv|malin|ostruz|hroz|ovoce|ovocny salat/,url:"https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=900&h=650&fit=crop"},
    {match:/rajce|rajc|okurk|paprik|mrkev|brokol|kvetak|zelenin|salat/,url:"https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=900&h=650&fit=crop"},
    {match:/brambor|hranol|knedl/,url:"https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=900&h=650&fit=crop"},
    {match:/chleb|rohl|hous|toast|baget|peciv|sendvic/,url:"https://images.unsplash.com/photo-1509440159596-0249088772ff?w=900&h=650&fit=crop"},
    {match:/vejce|omelet|vajec/,url:"https://images.unsplash.com/photo-1525351484163-7529414344d8?w=900&h=650&fit=crop"},
    {match:/jogurt|tvaroh|mleko|syr|maslo|smetan/,url:"https://images.unsplash.com/photo-1488477181946-6428a0291777?w=900&h=650&fit=crop"},
    {match:/kure|hovezi|veprov|kruta|maso|slanina|sunka|klobas/,url:"https://images.unsplash.com/photo-1544025162-d76694265947?w=900&h=650&fit=crop"},
    {match:/testovin|spaghet|nudl|makaron/,url:"https://images.unsplash.com/photo-1473093295043-cdd812d0e601?w=900&h=650&fit=crop"},
    {match:/pol[ei]vk|vyvar|kremova/,url:"https://images.unsplash.com/photo-1547592180-85f173990554?w=900&h=650&fit=crop"},
    {match:/ryb|losos|tunak/,url:"https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=900&h=650&fit=crop"},
    {match:/orech|mandle|arasid|semink/,url:"https://images.unsplash.com/photo-1508061253366-f7da158b6d46?w=900&h=650&fit=crop"}
  ];
  return groups.find(item=>item.match.test(value))?.url||"https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=900&h=650&fit=crop";
}

function message(text, error=false){$("authMessage").textContent=text;$("authMessage").style.color=error?"#a23a3a":"#55705e";}
function dateValue(){return $("entryDate").value || new Date().toISOString().slice(0,10);}
function updateSelectedDateLabel(){
  const label=$("selectedDateLabel");
  const input=$("entryDate");
  if(!label||!input)return;
  const value=input.value||new Date().toISOString().slice(0,10);
  const date=new Date(value+"T00:00:00");
  label.textContent=date.toLocaleDateString("cs-CZ",{day:"numeric",month:"long",year:"numeric"});
}
function number(id){return Number($(id).value)||0;}
function kcalToKj(value){const numeric=sourceNumber(value);return numeric===null?"—":Math.round(numeric*4.184).toLocaleString("cs-CZ");}
function aggregateMealNutrition(entries){
  const fields={kcal:"energy_kcal",protein:"protein_g",carbs:"carbs_g",fat:"fat_g",fiber:"fiber_g"};
  const result={count:entries.length};
  for(const [key,field] of Object.entries(fields)){
    const known=entries.map(item=>sourceNumber(item?.[field])).filter(value=>value!==null);
    result[key]=known.length?known.reduce((sum,value)=>sum+value,0):null;
    result[key+"Count"]=known.length;
    result[key+"Complete"]=known.length===entries.length;
  }
  return result;
}
function formatNutrientTotal(value,knownCount,totalCount,unit,precision=1){
  if(knownCount===0||value===null||value===undefined)return "—";
  return Number(value).toFixed(precision)+" "+unit+(knownCount<totalCount?"*":"");
}
function nutritionDataStatus(knownCount,totalCount){
  if(totalCount<=0||knownCount<=0)return "missing";
  return knownCount<totalCount?"partial":"complete";
}
function updateNutrientCardStatus(id,knownCount,totalCount){
  const element=$(id);
  if(!element)return;
  const state=nutritionDataStatus(knownCount,totalCount);
  element.className="macro-data-status status-"+state;
  element.textContent=state==="complete"?"Údaje úplné":state==="partial"?"Částečné údaje":"Bez údajů";
}
function evaluateNutrientMood(key,t){
  if(!t||t.count===0)return {state:"missing",emoji:"😶",label:"Bez záznamů"};
  const knownCount=t[key+"Count"];
  if(!knownCount)return {state:"missing",emoji:"😶",label:"Bez údajů"};
  if(!t[key+"Complete"])return {state:"partial",emoji:"😶",label:"Neúplná data"};
  if(!t.kcalComplete||!(t.kcal>0))return {state:"missing",emoji:"😶",label:"Nelze vyhodnotit"};
  const ranges={
    protein:{value:t.protein*4/t.kcal*100,min:10,max:20},
    carbs:{value:t.carbs*4/t.kcal*100,min:45,max:65},
    fat:{value:t.fat*9/t.kcal*100,min:20,max:35},
    fiber:{value:t.fiber/(t.kcal/1000),min:10,max:20}
  };
  const range=ranges[key];
  if(!range||!Number.isFinite(range.value))return {state:"missing",emoji:"😶",label:"Nelze vyhodnotit"};
  if(range.value>=range.min&&range.value<=range.max)return {state:"good",emoji:"😀",label:"V orientačním rozmezí"};
  const distance=range.value<range.min?range.min-range.value:range.value-range.max;
  if(distance<=(range.max-range.min)*0.1)return {state:"near",emoji:"😐",label:"Blízko hranice"};
  return {state:"outside",emoji:"🙁",label:"Mimo orientační rozmezí"};
}
function updateNutrientMood(id,key,t){
  const element=$(id);
  if(!element)return;
  const result=evaluateNutrientMood(key,t);
  element.className="macro-mood mood-"+result.state;
  element.replaceChildren(createCalendarFace(result.state,0));
  const label=document.createElement("span");label.textContent=result.label;element.append(label);
  element.setAttribute("aria-label",result.label);
}
function totals(){
  const t=aggregateMealNutrition(meals);
  const energy=kcalToKj(t.kcal)+(t.kcalCount<t.count?"*":"");
  $("totalEnergy").textContent=energy;$("totalIntake").textContent=energy;
  $("totalProtein").textContent=formatNutrientTotal(t.protein,t.proteinCount,t.count,"g");
  $("totalCarbs").textContent=formatNutrientTotal(t.carbs,t.carbsCount,t.count,"g");
  $("totalFat").textContent=formatNutrientTotal(t.fat,t.fatCount,t.count,"g");
  $("totalFiber").textContent=formatNutrientTotal(t.fiber,t.fiberCount,t.count,"g");
  updateNutrientCardStatus("proteinDataStatus",t.proteinCount,t.count);
  updateNutrientCardStatus("carbsDataStatus",t.carbsCount,t.count);
  updateNutrientCardStatus("fatDataStatus",t.fatCount,t.count);
  updateNutrientCardStatus("fiberDataStatus",t.fiberCount,t.count);
  updateNutrientMood("proteinMood","protein",t);
  updateNutrientMood("carbsMood","carbs",t);
  updateNutrientMood("fatMood","fat",t);
  updateNutrientMood("fiberMood","fiber",t);
  updateNutritionGauge(t);
  updateEnergyGauge(t.kcalComplete?t.kcal:null);
}
function evaluateDailyBalance(t,expenditure){
  if(!t||t.count===0)return {state:"missing",message:"Zatím nejsou záznamy jídel pro vyhodnocení."};
  const required=["kcal","protein","carbs","fat"];
  const incomplete=required.filter(key=>!t[key+"Complete"]);
  if(incomplete.length){
    const names={kcal:"energie",protein:"bílkovin",carbs:"sacharidů",fat:"tuků"};
    return {state:"partial",message:"Vyhodnocení je orientační – chybí úplné údaje o "+incomplete.map(key=>names[key]).join(", ")+". Doplň údaje u potravin."};
  }
  if(!(Number.isFinite(expenditure)&&expenditure>0&&t.kcal>0)){
    return {state:"missing",message:"Pro porovnání příjmu, výdeje a aktivit chybí údaje z dospělého profilu."};
  }
  const proteinShare=t.protein*4/t.kcal*100;
  const carbsShare=t.carbs*4/t.kcal*100;
  const fatShare=t.fat*9/t.kcal*100;
  const deviations=[
    {value:proteinShare,min:10,max:20},
    {value:carbsShare,min:45,max:65},
    {value:fatShare,min:20,max:35}
  ];
  if(t.fiberComplete&&t.fiber!==null)deviations.push({value:t.fiber/(t.kcal/1000),min:10,max:20});
  const macroDeviation=Math.max(...deviations.map(r=>r.value<r.min?(r.min-r.value)/(r.max-r.min):r.value>r.max?(r.value-r.max)/(r.max-r.min):0));
  const energyDeviation=Math.abs(t.kcal-expenditure)/expenditure;
  const energyScore=energyDeviation<=0.1?0:energyDeviation<=0.2?0.25:energyDeviation<=0.35?0.75:1;
  const score=Math.max(macroDeviation,energyScore);
  if(score===0)return {state:"good",message:"Příjem, odhad výdeje, aktivita a poměr živin jsou v orientačním rozmezí."};
  if(score<=0.25)return {state:"near",message:"Bilance se blíží hranici orientačního rozmezí. Sleduj vývoj v dalších dnech."};
  if(score<=0.75)return {state:"warning",message:"Některá část denní bilance se výrazněji odchyluje od orientačního rozmezí."};
  return {state:"outside",message:"Denní bilance je mimo orientační rozmezí. Zkontroluj záznamy, porce i zaznamenané aktivity."};
}
function updateNutritionGauge(t){
  const ring=document.querySelector(".gauge-status-ring"),label=$("nutritionGaugeStatus");
  if(!ring||!label)return;
  const focus=personalSettings?.focus||"regularity";
  const mealTypes=new Set(meals.map(item=>item.meal_type));
  const distinctFoods=new Set(meals.map(item=>(item.food_name||"").trim().toLocaleLowerCase("cs")).filter(Boolean));
  const minutes=activities.reduce((sum,item)=>sum+(Number(item.duration_minutes)||0),0);
  const fields=["kcal","protein","carbs","fat"],completeCount=fields.filter(key=>t?.[key+"Complete"]).length;
  const complete=!!t?.count&&completeCount===fields.length;
  let message="";
  if(!t?.count)message="Zatím nemáš zapsaná jídla. Po přidání záznamů se zde zobrazí přehled podle tvého osobního zaměření.";
  else if(focus==="regularity"){
    const categories=["Snídaně","Svačina","Oběd","Odpolední svačina","Večeře","2. večeře"],logged=categories.filter(type=>mealTypes.has(type));
    message="Pravidelnost: zapsáno "+logged.length+" ze 6 kategorií jídel. "+(logged.length?"Zaznamenané: "+logged.join(", ")+". ":"")+(complete?"Hlavní výživové údaje u jídel jsou vyplněné.":"U části jídel chybí některé výživové údaje.");
  }else if(focus==="variety")message="Pestrost: dnes máš zaznamenáno "+distinctFoods.size+" různých "+(distinctFoods.size===1?"potravinu":distinctFoods.size>=2&&distinctFoods.size<=4?"potraviny":"potravin")+". Přehled ukazuje pouze zapsané názvy, nehodnotí automaticky jejich kvalitu. "+(complete?"Hlavní výživové údaje jsou vyplněné.":"U části jídel chybí některé výživové údaje.");
  else if(focus==="composition")message="Skladba živin: "+["protein","carbs","fat"].map((key,i)=>["Bílkoviny","Sacharidy","Tuky"][i]+": "+(t?.[key+"Complete"]?t[key].toFixed(1)+" g":"neúplné údaje")).join(" · ")+". Níže najdeš také potraviny s největším příspěvkem k celkovým tukům.";
  else if(focus==="balance")message="Vyvážené stravování a pohyb: v přehledu níže najdeš živiny včetně vlákniny, pestrost jídel a zaznamenaný pohyb. Zobrazují se jen dostupné údaje.";
  else if(focus==="fitness")message="Kondice a pohyb: dnes máš zaznamenáno "+activities.length+" "+(activities.length===1?"aktivitu":"aktivity")+" v délce "+minutes+" min. Jídla a jejich živiny můžeš sledovat vedle pohybových záznamů.";
  else message="Přehled návyků: dnes máš zaznamenáno "+t.count+" "+(t.count===1?"jídlo":t.count>=2&&t.count<=4?"jídla":"jídel")+". Hlavní výživové údaje jsou "+completeCount+" ze 4 položek úplné.";
  const state=!t?.count?"missing":complete?"good":"partial";
  const styles={good:{color:"#249b69",text:"#207b58"},partial:{color:"#e0a13b",text:"#a96c20"},missing:{color:"#b8becb",text:"#788196"}},style=styles[state];
  ring.style.setProperty("stroke",style.color,"important");label.textContent=message;label.style.color=style.text;
}

function basalEnergy(p){
  const age=Number(p?.age),height=Number(p?.height_cm),weight=Number(p?.weight_kg);
  if(!(age>=18&&height>0&&weight>0))return null;
  return 10*weight+6.25*height-5*age+(p.sex==="male"?5:-161);
}
function estimateDailyEnergy(p){
  const bmr=basalEnergy(p);
  if(bmr===null)return null;
  // activity_factor represents ordinary daily movement. Separately logged
  // activities are added as net (above-resting) energy in updateEnergyGauge().
  const factor=Number(p?.activity_factor);
  const safeFactor=Number.isFinite(factor)&&factor>=1.2&&factor<=1.9?factor:1.2;
  return bmr*safeFactor;
}
function activityEnergyTotal(){
  return activities.reduce((sum,a)=>sum+(activityTypes[a.activity_type]?.trackOnly?0:(Number(a.energy_kcal)||0)),0);
}
function updateEnergyGauge(actual){
  const base=profile?estimateDailyEnergy(profile):null;
  const activity=activityEnergyTotal();
  const expenditure=base===null?null:base+activity;
  const actualValue=sourceNumber(actual);
  const difference=expenditure===null||actualValue===null?null:actualValue-expenditure;
  const gauge=document.querySelector(".kcal-gauge");
  const recommendation=$("recommendedEnergy");
  const status=$("energyStatus");
  $("totalExpenditure").textContent=expenditure===null?"—":kcalToKj(expenditure);
  $("totalDifference").textContent=difference===null?"—":(difference>0?"+":"")+kcalToKj(difference);
  $("activityEnergyTotal").textContent=kcalToKj(activity);
  if(gauge)gauge.setAttribute("aria-label","Příjem energie "+kcalToKj(actual)+" kilojoulů. "+(expenditure===null?"Odhad výdeje zatím není k dispozici.":"Orientační odhad výdeje "+kcalToKj(expenditure)+" kilojoulů."));
  if(expenditure===null){
    recommendation.textContent="Výdej se zobrazí po vyplnění profilu.";
    status.textContent="Orientační výpočet";
    status.style.color="#687087";status.style.background="#f0f2f7";
    return;
  }
  recommendation.textContent="Odhad výdeje dnes: "+kcalToKj(expenditure)+" kJ";
  if(actualValue===null){
    status.textContent=meals.length?"Součet příjmu nelze porovnat, protože u některých jídel chybí energie.":"Zatím bez záznamu jídel.";
    status.style.color="#687087";status.style.background="#f0f2f7";
    return;
  }
  if(actualValue<=0){
    status.textContent="Zatím bez záznamu jídel.";
    status.style.color="#687087";status.style.background="#f0f2f7";
    return;
  }
  const direction=difference<0?"nižší než":difference>0?"vyšší než":"na úrovni";
  status.textContent="Rozdíl oproti orientačnímu odhadu · příjem je "+direction+" odhadovaného výdeje";
  status.style.color="#59627a";status.style.background="#f0f2f7";
}
function renderMeals(){
  const list=$("mealList");list.innerHTML="";
  const mealOrder=["Snídaně","Svačina","Oběd","Odpolední svačina","Večeře","2. večeře"];
  const groups=new Map(mealOrder.map(type=>[type,[]]));
  const legacy=[];
  meals.forEach(m=>{
    const stored=m.meal_type||"Jiné";
    const type=stored==="Dopolední svačina"?"Svačina":stored;
    if(groups.has(type))groups.get(type).push(m);
    else legacy.push(m);
  });
  const renderGroup=(type,entries,legacyGroup=false)=>{
    const sum=aggregateMealNutrition(entries);
    const group=document.createElement("section");group.className="meal-group";
    const heading=document.createElement("button");
    heading.type="button";heading.className="meal-group-heading meal-group-toggle";
    heading.setAttribute("aria-expanded","false");
    const headingText=document.createElement("span");headingText.className="meal-group-title";
    const title=document.createElement("strong");title.className="meal-group-name";title.textContent=type;
    const detail=document.createElement("small");
    detail.textContent=entries.length
      ? "Bílkoviny "+formatNutrientTotal(sum.protein,sum.proteinCount,sum.count,"g")+" · Sacharidy "+formatNutrientTotal(sum.carbs,sum.carbsCount,sum.count,"g")+" · Tuky "+formatNutrientTotal(sum.fat,sum.fatCount,sum.count,"g")+" · Vláknina "+formatNutrientTotal(sum.fiber,sum.fiberCount,sum.count,"g")
      : "Zatím bez záznamů";
    headingText.append(title,detail);
    const rightSide=document.createElement("span");rightSide.className="meal-group-heading-right";
    const energy=document.createElement("strong");energy.className="meal-group-energy";energy.textContent=entries.length?kcalToKj(sum.kcal)+(sum.kcalCount<sum.count?"*":"")+" kJ":"—";
    const chevron=document.createElement("span");chevron.className="meal-group-chevron";chevron.setAttribute("aria-hidden","true");chevron.textContent="⌄";
    rightSide.append(energy,chevron);heading.append(headingText,rightSide);
    const content=document.createElement("div");content.className="meal-group-content";content.hidden=true;
    heading.addEventListener("click",()=>{
      const expanded=heading.getAttribute("aria-expanded")==="true";
      heading.setAttribute("aria-expanded",String(!expanded));
      content.hidden=expanded;
      group.classList.toggle("is-expanded",!expanded);
    });
    if(!entries.length){
      const empty=document.createElement("p");empty.className="meal-group-empty";empty.textContent="Zatím zde není přidané žádné jídlo.";content.append(empty);
    }
    entries.forEach(m=>{
      const row=document.createElement("div");row.className="meal-item";
      const left=document.createElement("div"),right=document.createElement("div");right.className="right";
      const foodImage=document.createElement("img");foodImage.className="meal-item-image";foodImage.alt="";foodImage.loading="lazy";foodImage.src=mealImageForEntry(m);foodImage.onerror=()=>{foodImage.onerror=null;foodImage.style.display="none";};
      const foodTitle=document.createElement("strong");foodTitle.textContent=m.food_name;
      const retailer=m.retailer_name?document.createElement("small"):null;if(retailer){retailer.className="meal-retailer";retailer.textContent="Prodejce: "+m.retailer_name;}
      const meta=document.createElement("small");meta.textContent=(m.grams??"")+" "+(m.quantity_unit||"g");
      const nutrition=document.createElement("small");nutrition.className="meal-nutrition";nutrition.textContent="Bílkoviny "+formatNutrientTotal(sourceNumber(m.protein_g),sourceNumber(m.protein_g)===null?0:1,1,"g")+" · Sacharidy "+formatNutrientTotal(sourceNumber(m.carbs_g),sourceNumber(m.carbs_g)===null?0:1,1,"g")+" · Tuky "+formatNutrientTotal(sourceNumber(m.fat_g),sourceNumber(m.fat_g)===null?0:1,1,"g")+" · Vláknina "+formatNutrientTotal(sourceNumber(m.fiber_g),sourceNumber(m.fiber_g)===null?0:1,1,"g");
      const itemEnergy=document.createElement("strong");itemEnergy.textContent=kcalToKj(m.energy_kcal)+" kJ";
      const edit=document.createElement("button");edit.className="edit";edit.textContent="Upravit";edit.addEventListener("click",()=>editMeal(m));
      const del=document.createElement("button");del.className="delete";del.textContent="Smazat";del.addEventListener("click",()=>deleteMeal(m.id));
      left.classList.add("meal-item-info");left.append(foodTitle);if(retailer)left.append(retailer);left.append(meta,nutrition);right.append(itemEnergy,edit,del);left.append(right);
      // Pevné flex rozložení: obrázek a text jsou přímí sourozenci vedle sebe.
      const important=(el,prop,value)=>el.style.setProperty(prop,value,"important");
      important(row,"display","flex");important(row,"flex-direction","row");important(row,"align-items","stretch");important(row,"gap","0");important(row,"min-height","140px");important(row,"padding","0");important(row,"overflow","hidden");important(row,"width","100%");
      important(foodImage,"display","block");important(foodImage,"flex","0 0 34%");important(foodImage,"width","34%");important(foodImage,"height","auto");important(foodImage,"min-width","0");important(foodImage,"min-height","140px");important(foodImage,"max-height","none");important(foodImage,"object-fit","cover");important(foodImage,"border-radius","0");important(foodImage,"align-self","stretch");
      important(left,"display","flex");important(left,"flex","1 1 0");important(left,"width","0");important(left,"min-width","0");important(left,"flex-direction","column");important(left,"align-items","flex-start");important(left,"justify-content","center");important(left,"padding","9px 10px");important(left,"gap","4px");
      important(right,"display","flex");important(right,"width","100%");important(right,"max-width","100%");important(right,"flex-wrap","wrap");important(right,"align-items","center");important(right,"justify-content","flex-start");important(right,"text-align","left");important(right,"white-space","normal");important(right,"gap","5px");
      row.append(foodImage,left);content.append(row);
    });
    if(legacyGroup)group.classList.add("meal-group-legacy");
    group.append(heading,content);list.append(group);
  };
  mealOrder.forEach(type=>renderGroup(type,groups.get(type)));
  if(legacy.length)renderGroup("Ostatní (starší záznamy)",legacy,true);
  totals();
}
async function loadMeals(){
  const {data,error}=await client.from("meal_entries").select("*").eq("entry_date",dateValue()).order("created_at");
  if(error){message("Záznamy se nepodařilo načíst: "+error.message,true);return;}
  meals=data||[];renderMeals();
}
const activityTypes={
  walk:{label:"Chůze – běžná",met:3.5},brisk_walk:{label:"Chůze – svižná",met:4.5},
  run:{label:"Běh",met:8},bike:{label:"Jízda na kole",met:6.8},
  swim:{label:"Plavání",met:6},climbing:{label:"Lezení",met:5.5},
  strength:{label:"Posilování",met:5},hike:{label:"Turistika",met:6},
  yoga:{label:"Jóga / protahování",met:2.5},dance:{label:"Tanec",met:5},
  tennis:{label:"Tenis",met:7.3},basketball:{label:"Basketbal",met:6.5},
  handball:{label:"Házená",met:8},football:{label:"Fotbal",met:7},
  skating:{label:"Bruslení",met:7},other:{label:"Jiný sport / pohyb",met:4},
  treadmill_run:{label:"Běžecký pás",trackOnly:true},
  treadmill_walk:{label:"Chodící pás",trackOnly:true},
  dumbbells:{label:"Činky",trackOnly:true},
  strength_machines:{label:"Posilovací stroje",trackOnly:true},
  bench_press:{label:"Bench press",trackOnly:true},
  squats:{label:"Dřepy",trackOnly:true},
  pull_ups:{label:"Přítahy a shyby",trackOnly:true},
  push_ups:{label:"Kliky",trackOnly:true},
  circuit_training:{label:"Kruhový trénink",trackOnly:true},
  bodyweight:{label:"Cvičení s vlastní vahou",trackOnly:true},
  vibration_platform:{label:"Vibrační plošina",trackOnly:true},
  ironing:{label:"Žehlení",met:2.3},vacuuming:{label:"Vysávání",met:3.3},
  mopping:{label:"Vytírání podlahy",met:3.5},cleaning:{label:"Běžný úklid",met:3.3},
  windows:{label:"Mytí oken",met:3.2},cooking:{label:"Vaření",met:2.5},
  gardening:{label:"Práce na zahradě",met:4.5},shopping:{label:"Nákup / pochůzky",met:3},
  stairs:{label:"Chůze do schodů",met:6},other_home:{label:"Jiná domácí činnost",met:3}
};
function estimateActivityKcal(type,minutes){
  if(activityTypes[type]?.trackOnly)return 0;
  const weight=Number(profile?.weight_kg)||0;
  const met=activityTypes[type]?.met||4;
  if(!(weight>0&&minutes>0))return 0;
  return Math.round((met-1)*weight*minutes/60);
}
function refreshActivityEstimate(){
  const type=$("activityType").value;
  const minutes=Number($("activityDuration").value)||0;
  if(activityTypes[type]?.trackOnly){
    $("activityEstimate").textContent=minutes>0
      ?"Tato aktivita se uloží podle druhu a délky trvání, bez energetického odhadu."
      :"U této aktivity se eviduje pouze druh a délka trvání.";
    return;
  }
  const kcal=estimateActivityKcal(type,minutes);
  $("activityEstimate").textContent=profile&&minutes>0?"Orientační výdej: "+kcalToKj(kcal)+" kJ":"Pro odhad výdeje nejprve vyplň profil a dobu aktivity.";
}
function renderActivities(){
  const list=$("activityList");
  list.innerHTML="";
  if(!activities.length){
    list.innerHTML='<p class="muted">Pro tento den zatím nejsou zaznamenané aktivity.</p>';
  }else{
    activities.forEach(a=>{
      const row=document.createElement("div");row.className="activity-item";
      const info=document.createElement("div");
      const title=document.createElement("strong");title.textContent=activityTypes[a.activity_type]?.label||a.activity_type;
      const meta=document.createElement("small");meta.textContent=Number(a.duration_minutes)+" min";
      info.append(title,meta);
      const right=document.createElement("div");right.className="activity-actions";
      const energy=document.createElement("strong");energy.textContent=activityTypes[a.activity_type]?.trackOnly?"Bez energetického odhadu":kcalToKj(a.energy_kcal)+" kJ";
      const edit=document.createElement("button");edit.type="button";edit.className="edit";edit.textContent="Upravit";edit.addEventListener("click",()=>editActivity(a));
      const del=document.createElement("button");del.type="button";del.className="delete";del.textContent="Smazat";del.addEventListener("click",()=>deleteActivity(a.id));
      right.append(energy,edit,del);row.append(info,right);list.append(row);
    });
  }
  $("activityEnergyTotal").textContent=kcalToKj(activityEnergyTotal());
  const foodTotals=aggregateMealNutrition(meals);
  updateNutritionGauge(foodTotals);updateEnergyGauge(foodTotals.kcalComplete?foodTotals.kcal:null);
}

function historyDateRange(){
  const end=new Date((dateValue())+"T00:00:00");
  const period=$("historyPeriod").value;
  const days=period==="quarter"?90:period==="month"?30:7;
  const start=new Date(end);
  start.setDate(start.getDate()-(days-1));
  const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  return {start:iso(start),end:iso(end),days};
}
function renderHistoryLineChart(containerId,datasets,labels,unit){
  const host=$(containerId);
  if(!host)return;
  host.replaceChildren();
  const ns="http://www.w3.org/2000/svg";
  const width=720,height=330,left=52,right=92,top=24,bottom=48;
  const plotWidth=width-left-right,plotHeight=height-top-bottom;
  const values=datasets.flatMap(series=>series.values.filter(value=>Number.isFinite(value)));
  if(!values.length){
    const empty=document.createElement("p");empty.className="muted";empty.textContent="Pro toto období zatím nejsou dostatečné údaje pro graf.";
    host.append(empty);return;
  }
  const maxValue=Math.max(1,...values)*1.16;
  const svg=document.createElementNS(ns,"svg");
  svg.setAttribute("viewBox","0 0 "+width+" "+height);
  svg.setAttribute("role","img");
  svg.setAttribute("aria-label","Vývoj hodnot v čase, jednotka "+unit);
  svg.classList.add("history-chart-svg");
  const defs=document.createElementNS(ns,"defs");svg.append(defs);
  const make=(tag,attrs,textValue)=>{
    const el=document.createElementNS(ns,tag);
    Object.entries(attrs||{}).forEach(([key,value])=>el.setAttribute(key,String(value)));
    if(textValue!==undefined)el.textContent=textValue;
    return el;
  };
  [0,1/3,2/3,1].forEach(ratio=>{
    const y=top+plotHeight*ratio;
    svg.append(make("line",{x1:left,y1:y,x2:width-right,y2:y,class:"chart-gridline"}));
    svg.append(make("text",{x:left-10,y:y+4,"text-anchor":"end",class:"chart-axis-label"},Math.round(maxValue*(1-ratio)).toLocaleString("cs-CZ")));
  });
  const labelIndexes=[...new Set([0,Math.round((labels.length-1)/4),Math.round((labels.length-1)/2),Math.round((labels.length-1)*3/4),labels.length-1])];
  labelIndexes.forEach(index=>{
    const x=labels.length<=1?left+plotWidth/2:left+(index/(labels.length-1))*plotWidth;
    svg.append(make("text",{x,y:height-12,"text-anchor":"middle",class:"chart-axis-label"},labels[index]||""));
  });
  datasets.forEach((series,seriesIndex)=>{
    const points=series.values.map((value,index)=>{
      if(!Number.isFinite(value))return null;
      const x=labels.length<=1?left+plotWidth/2:left+(index/(labels.length-1))*plotWidth;
      const y=top+plotHeight-(value/maxValue)*plotHeight;
      return {x,y,value,index};
    }).filter(Boolean);
    if(!points.length)return;
    const curvePath=()=>{
      if(points.length===1)return "M"+points[0].x+" "+points[0].y;
      let d="M"+points[0].x.toFixed(1)+" "+points[0].y.toFixed(1);
      for(let i=0;i<points.length-1;i++){
        const p=points[i],n=points[i+1],mid=(p.x+n.x)/2;
        d+=" C"+mid.toFixed(1)+" "+p.y.toFixed(1)+" "+mid.toFixed(1)+" "+n.y.toFixed(1)+" "+n.x.toFixed(1)+" "+n.y.toFixed(1);
      }
      return d;
    };
    const lineD=curvePath();
    const gradientId=containerId+"-gradient-"+seriesIndex;
    const gradient=make("linearGradient",{id:gradientId,x1:"0",y1:"0",x2:"0",y2:"1"});
    gradient.append(make("stop",{offset:"0%","stop-color":series.color,"stop-opacity":".25"}));
    gradient.append(make("stop",{offset:"100%","stop-color":series.color,"stop-opacity":".015"}));
    defs.append(gradient);
    if(points.length>1){
      const areaD=lineD+" L"+points[points.length-1].x.toFixed(1)+" "+(top+plotHeight)+" L"+points[0].x.toFixed(1)+" "+(top+plotHeight)+" Z";
      svg.append(make("path",{d:areaD,fill:"url(#"+gradientId+")",class:"history-chart-area"}));
    }
    svg.append(make("path",{d:lineD,fill:"none",stroke:series.color,"stroke-width":4,"stroke-linecap":"round","stroke-linejoin":"round",class:"history-chart-line"}));
    const showDots=points.length<=14;
    points.forEach((point,index)=>{
      if(showDots||index===0||index===points.length-1||index%Math.ceil(points.length/8)===0){
        const dot=make("circle",{cx:point.x,cy:point.y,r:showDots?4.2:3.2,fill:"#fff",stroke:series.color,"stroke-width":2.5,class:"history-chart-point"});
        dot.append(make("title",{},(labels[point.index]||"Den")+": "+point.value.toLocaleString("cs-CZ",{maximumFractionDigits:1})+" "+unit));
        svg.append(dot);
      }
    });
    const latest=points[points.length-1];
    const labelText=latest.value.toLocaleString("cs-CZ",{maximumFractionDigits:1})+" "+unit;
    const labelWidth=Math.max(58,Math.min(78,labelText.length*6.2+15));
    let labelY=Math.max(top+3,Math.min(top+plotHeight-23,latest.y-11));
    labelY=Math.max(top+3,Math.min(top+plotHeight-23,labelY+seriesIndex*3));
    svg.append(make("rect",{x:width-right+7,y:labelY,width:labelWidth,height:23,rx:11.5,fill:series.color,class:"history-chart-value-bg"}));
    svg.append(make("text",{x:width-right+7+labelWidth/2,y:labelY+15.5,"text-anchor":"middle",class:"history-chart-value"},labelText));
  });
  host.append(svg);
}
function renderHistory(mealRows,activityRows,range){
  const byDay=new Map();
  const getDay=key=>{
    if(!byDay.has(key))byDay.set(key,{meals:[],activities:[]});
    return byDay.get(key);
  };
  mealRows.forEach(row=>getDay(row.entry_date).meals.push(row));
  activityRows.forEach(row=>getDay(row.activity_date).activities.push(row));
  const dateKeys=[];
  const cursor=new Date(range.start+"T00:00:00");
  for(let i=0;i<range.days;i++){
    const key=cursor.getFullYear()+"-"+String(cursor.getMonth()+1).padStart(2,"0")+"-"+String(cursor.getDate()).padStart(2,"0");
    dateKeys.push(key);cursor.setDate(cursor.getDate()+1);
  }
  const populated=[...byDay.keys()].filter(day=>byDay.get(day).meals.length>0);
  const total=aggregateMealNutrition(mealRows);
  const activityMinutes=activityRows.reduce((sum,row)=>sum+(Number(row.duration_minutes)||0),0);
  const activeDays=new Set(activityRows.map(row=>row.activity_date)).size;
  const avgKcal=populated.length&&total.kcalCount===total.count?Math.round(total.kcal/populated.length):null;
  $("historyDays").textContent=String(populated.length);
  $("historyAverage").textContent=avgKcal===null?"—":kcalToKj(avgKcal)+" kJ";
  $("historyActivity").textContent=activityMinutes.toLocaleString("cs-CZ")+" min";
  $("historyActivityDays").textContent=activeDays+" "+(activeDays===1?"den s aktivitou":activeDays>=2&&activeDays<=4?"dny s aktivitou":"dnů s aktivitou");
  const chartLabels=dateKeys.map(day=>new Date(day+"T00:00:00").toLocaleDateString("cs-CZ",{day:"numeric",month:"numeric"}));
  const daily=dateKeys.map(day=>{
    const data=byDay.get(day)||{meals:[],activities:[]};
    const t=aggregateMealNutrition(data.meals);
    return {data,t,minutes:data.activities.reduce((sum,row)=>sum+(Number(row.duration_minutes)||0),0)};
  });
  renderHistoryLineChart("historyEnergyChart",[
    {label:"Energie",color:"#299b78",values:daily.map(item=>item.data.meals.length&&item.t.kcalComplete?kcalToNumber(item.t.kcal*4.184):null)}
  ],chartLabels,"kJ");
  renderHistoryLineChart("historyMacrosChart",[
    {label:"Bílkoviny",color:"#318b70",values:daily.map(item=>item.data.meals.length&&item.t.proteinComplete?item.t.protein:null)},
    {label:"Sacharidy",color:"#d39a38",values:daily.map(item=>item.data.meals.length&&item.t.carbsComplete?item.t.carbs:null)},
    {label:"Tuky",color:"#c66d8d",values:daily.map(item=>item.data.meals.length&&item.t.fatComplete?item.t.fat:null)}
  ],chartLabels,"g");
  renderHistoryLineChart("historyActivityChart",[
    {label:"Aktivita",color:"#4c83b7",values:daily.map(item=>item.minutes)}
  ],chartLabels,"min");
  const middle=Math.ceil(daily.length/2),trendHost=$("historyTrend");
  const averageNutrient=(items,key)=>{
    const values=items.filter(item=>item.data.meals.length&&item.t[key+"Complete"]).map(item=>item.t[key]);
    return values.length?{value:values.reduce((sum,value)=>sum+value,0)/values.length,days:values.length}:null;
  };
  if(trendHost){
    trendHost.replaceChildren();const heading=document.createElement("h3");heading.textContent="Jak se živiny vyvíjely v tomto období";trendHost.append(heading);
    const list=document.createElement("ul");list.className="insight-trend-list";
    [{key:"protein",label:"Bílkoviny"},{key:"carbs",label:"Sacharidy"},{key:"fat",label:"Tuky"}].forEach(item=>{
      const first=averageNutrient(daily.slice(0,middle),item.key),second=averageNutrient(daily.slice(middle),item.key),row=document.createElement("li"),label=document.createElement("span"),value=document.createElement("strong");
      label.textContent=item.label;
      value.textContent=first&&second?first.value.toFixed(1)+" g/den → "+second.value.toFixed(1)+" g/den ("+first.days+" a "+second.days+" dní s úplnými údaji)":"Zatím nedostatek úplných údajů pro srovnání";
      row.append(label,value);list.append(row);
    });
    trendHost.append(list);
    const summary=document.createElement("p");summary.className="muted";summary.textContent="Srovnává se průměrná hodnota v první a druhé části zvoleného období. Jde o popis vývoje záznamů, ne o známku dobrého či špatného jídelníčku.";trendHost.append(summary);
    const sources=document.createElement("div");sources.id="historyFatSources";sources.className="insight-fat-sources";trendHost.append(sources);renderFatContributors("historyFatSources",mealRows);
  }
  $("historyPeriodLabel").textContent=range.start+" až "+range.end;
}
function kcalToNumber(value){
  const n=sourceNumber(value);
  return n===null?null:Math.round(n*10)/10;
}
async function loadHistory(){
  if(!client||!currentUser)return;
  const range=historyDateRange();
  $("historyPeriodLabel").textContent="Načítám…";
  const [mealResult,activityResult]=await Promise.all([
    client.from("meal_entries").select("*").gte("entry_date",range.start).lte("entry_date",range.end),
    client.from("activity_entries").select("*").gte("activity_date",range.start).lte("activity_date",range.end)
  ]);
  if(mealResult.error||activityResult.error){
    $("historyPeriodLabel").textContent="Historii se nepodařilo načíst.";
    return;
  }
  renderHistory(mealResult.data||[],activityResult.data||[],range);
}

async function loadActivities(){
  const {data,error}=await client.from("activity_entries").select("*").eq("activity_date",dateValue()).order("created_at");
  if(error){$("activityStatus").textContent="Aktivity se nepodařilo načíst: "+error.message;return;}
  activities=data||[];renderActivities();
}
function resetActivityEditor(){
  editingActivityId=null;
  $("activityForm").reset();
  $("activityFormTitle").textContent="Přidat aktivitu";
  $("saveActivityBtn").textContent="Uložit aktivitu";
  $("cancelActivityBtn").hidden=true;
  refreshActivityEstimate();
}
function editActivity(activity){
  editingActivityId=activity.id;
  $("activityType").value=activity.activity_type;
  $("activityDuration").value=activity.duration_minutes;
  $("activityFormTitle").textContent="Upravit aktivitu";
  $("saveActivityBtn").textContent="Uložit změny";
  $("cancelActivityBtn").hidden=false;
  refreshActivityEstimate();
  $("activityForm").scrollIntoView({behavior:"smooth",block:"start"});
}
async function deleteActivity(id){
  const {error}=await client.from("activity_entries").delete().eq("id",id).eq("user_id",currentUser.id);
  if(error){$("activityStatus").textContent="Aktivitu se nepodařilo smazat: "+error.message;return;}
  $("activityStatus").textContent="Aktivita byla smazána.";
  await loadActivities();
}
$("activityType").addEventListener("change",refreshActivityEstimate);
$("activityDuration").addEventListener("input",refreshActivityEstimate);
$("cancelActivityBtn").addEventListener("click",resetActivityEditor);
$("activityForm").addEventListener("submit",async e=>{
  e.preventDefault();
  if(!client||!currentUser)return;
  const type=$("activityType").value,minutes=Number($("activityDuration").value);
  if(!activityTypes[type]||!(minutes>0&&minutes<=1440)){ $("activityStatus").textContent="Zkontroluj typ aktivity a délku v minutách.";return; }
  const trackOnly=!!activityTypes[type].trackOnly;
  if(!trackOnly&&!profile){$("activityStatus").textContent="Nejprve vyplň profil, aby šlo odhadnout výdej.";return;}
  const energy=trackOnly?0:estimateActivityKcal(type,minutes);
  const payload={user_id:currentUser.id,activity_date:dateValue(),activity_type:type,duration_minutes:minutes,energy_kcal:energy};
  $("saveActivityBtn").disabled=true;
  $("activityStatus").textContent="Ukládám aktivitu…";
  try{
    const result=editingActivityId
      ?await client.from("activity_entries").update(payload).eq("id",editingActivityId).eq("user_id",currentUser.id).select("id").maybeSingle()
      :await client.from("activity_entries").insert(payload);
    if(result.error||(editingActivityId&&!result.data)){
      $("activityStatus").textContent="Aktivitu se nepodařilo uložit: "+(result.error?.message||"záznam nebyl nalezen.");return;
    }
    const wasEditing=!!editingActivityId;
    resetActivityEditor();
    $("activityStatus").textContent=wasEditing?"Změny aktivity byly uloženy.":"Aktivita byla uložena.";
    await loadActivities();
  }catch(error){
    $("activityStatus").textContent="Při ukládání nastala chyba: "+error.message;
  }finally{$("saveActivityBtn").disabled=false;}
});

let profile = null;
function renderProfileResults(p){
  const age=Number(p.age),height=Number(p.height_cm),weight=Number(p.weight_kg);
  if(!(age>=18&&height>0&&weight>0))return;
  const bmi=weight/Math.pow(height/100,2);
  const bmr=10*weight+6.25*height-5*age+(p.sex==="male"?5:-161);
  const tdee=estimateDailyEnergy(p);
  $("profileBmi").textContent=bmi.toFixed(1);
  $("profileBmiText").textContent=bmi<18.5?"Pod orientačním rozmezím pro dospělé":bmi<25?"V orientačním rozmezí pro dospělé":bmi<30?"Nad orientačním rozmezím pro dospělé":"Výrazně nad orientačním rozmezím pro dospělé";
  $("profileBmr").textContent=Math.round(bmr).toLocaleString("cs-CZ");
  $("profileTdee").textContent=Math.round(tdee).toLocaleString("cs-CZ");
  $("profileResults").hidden=false;
  const foodTotals=aggregateMealNutrition(meals);
  updateEnergyGauge(foodTotals.kcalComplete?foodTotals.kcal:null);
}
async function loadProfile(){
  const {data,error}=await client.from("user_profiles").select("*").eq("user_id",currentUser.id).maybeSingle();
  if(error){
    $("profileStatus").textContent="Profil se nepodařilo načíst: "+error.message;
    return;
  }
  profile=data;
  if(!profile){$("profileResults").hidden=true;$("profileStatus").textContent="Vyplň údaje a ulož profil.";$("profilePanel").hidden=false;updateProfileToggle(false);return;}
  $("profileAge").value=profile.age;
  $("profileHeight").value=profile.height_cm;
  $("profileWeight").value=profile.weight_kg;
  $("profileSex").value=profile.sex;
  $("profileActivity").value=String(profile.activity_factor);
  $("profileSaveBtn").textContent="Uložit změny";
  $("profileStatus").textContent="Profil je uložený.";
  $("profilePanel").hidden=true;updateProfileToggle(false);
  renderProfileResults(profile);
}
async function saveProfile(e){
  e.preventDefault();
  if(!currentUser)return;
  const age=Number($("profileAge").value),height=Number($("profileHeight").value),weight=Number($("profileWeight").value);
  if(!(age>=18&&age<=110&&height>=120&&height<=230&&weight>=30&&weight<=300)){
    $("profileStatus").textContent="Zkontroluj prosím zadané hodnoty.";return;
  }
  const payload={user_id:currentUser.id,age,height_cm:height,weight_kg:weight,sex:$("profileSex").value,activity_factor:Number($("profileActivity").value),updated_at:new Date().toISOString()};
  if(!payload.sex){$("profileStatus").textContent="Vyber pohlaví pro výpočet.";return;}
  const oldWeight=Number(profile?.weight_kg)||0;
  $("profileSaveBtn").disabled=true;$("profileStatus").textContent="Ukládám profil…";
  try{
    const {data,error}=await client.from("user_profiles").upsert(payload,{onConflict:"user_id"}).select().single();
    if(error)throw error;
    if(!oldWeight||Math.abs(oldWeight-weight)>=0.05){
      const {error:historyError}=await client.from("weight_history").insert({user_id:currentUser.id,weight_kg:weight,recorded_on:new Date().toISOString().slice(0,10)});
      if(historyError)console.warn("Historii hmotnosti se nepodařilo uložit:",historyError.message);
    }
    profile=data;renderProfileResults(profile);
    $("profilePanel").hidden=true;updateProfileToggle(false);
    $("profileSaveBtn").textContent="Uložit změny";
    $("profileStatus").textContent="Profil byl bezpečně uložen.";
  }catch(error){
    $("profileStatus").textContent=error.message.includes("user_profiles")||error.message.includes("weight_history")?"Databáze ještě nemá připravenou tabulku profilu. Dokonči prosím jednorázové nastavení podle návodu.":"Profil se nepodařilo uložit: "+error.message;
  }finally{$("profileSaveBtn").disabled=false;}
}
$("profileForm").addEventListener("submit",saveProfile);
function updateProfileToggle(open){
  const btn=$("profileToggleBtn");if(!btn)return;
  btn.setAttribute("aria-expanded",String(open));
  btn.setAttribute("aria-label",open?"Skrýt profil":"Zobrazit profil");
  btn.title=open?"Skrýt profil":"Zobrazit profil";
  btn.classList.toggle("is-open",open);
}

/* Osobní zaměření a měsíční kalendář návyků */
let calendarMonth=new Date(),calendarEntries=new Map(),personalSettings={focus:"regularity",goals:[]},personalSettingsCloudReady=false;
function settingsStorageKey(){return "diary-personal-settings-"+(currentUser?.id||"");}
function normalizePersonalSettings(saved){
 const allowed=["meals","activity"];
 return {focus:["regularity","variety","composition","fitness","balance","general"].includes(saved?.focus)?saved.focus:"regularity",goals:Array.isArray(saved?.goals)?[...new Set(saved.goals.filter(x=>allowed.includes(x)))]:[]};
}
function applyPersonalSettings(saved){
 personalSettings=normalizePersonalSettings(saved);
 $("personalFocus").value=personalSettings.focus;
 $("goalMeals").checked=personalSettings.goals.includes("meals");
 $("goalActivity").checked=personalSettings.goals.includes("activity");
 updateGoalHint();renderCalendar();
}
async function loadPersonalSettings(){
 personalSettingsCloudReady=false;
 const key=settingsStorageKey();
 let localSettings=null;
 try{localSettings=JSON.parse(localStorage.getItem(key)||"null");}catch(error){console.warn("Místní nastavení není čitelné:",error);}
 const {data,error}=await client.from("user_preferences").select("focus,goals").eq("user_id",currentUser.id).maybeSingle();
 if(error){
  console.warn("Nastavení z cloudu se nepodařilo načíst:",error.message);
  applyPersonalSettings(localSettings||{});
  $("goalSettingsStatus").textContent="Cloudové nastavení není dostupné. Zobrazuji nastavení uložené v tomto zařízení.";
  return;
 }
 if(data){
  personalSettingsCloudReady=true;
  applyPersonalSettings(data);
  try{localStorage.setItem(key,JSON.stringify(personalSettings));}catch(error){}
  $("goalSettingsStatus").textContent="Nastavení profilu je synchronizováno s účtem.";
  return;
 }
 // Při prvním přihlášení převedeme dosavadní nastavení z tohoto zařízení do cloudu.
 const initial=normalizePersonalSettings(localSettings||{});
 const {error:saveError}=await client.from("user_preferences").upsert({user_id:currentUser.id,focus:initial.focus,goals:initial.goals,updated_at:new Date().toISOString()},{onConflict:"user_id"});
 applyPersonalSettings(initial);
 if(!saveError)personalSettingsCloudReady=true;
 if(saveError){
  console.warn("První synchronizace nastavení se nepodařila:",saveError.message);
  $("goalSettingsStatus").textContent="Nastavení zůstalo v tomto zařízení. Pro synchronizaci je potřeba dokončit aktualizaci databáze.";
 }else{
  try{localStorage.setItem(key,JSON.stringify(initial));}catch(error){}
  $("goalSettingsStatus").textContent="Dosavadní nastavení bylo uloženo k účtu a bude dostupné i na dalších zařízeních.";
 }
}
async function savePersonalSettings(){
 personalSettings=normalizePersonalSettings({focus:$("personalFocus").value,goals:[...($("goalMeals").checked?["meals"]:[]),...($("goalActivity").checked?["activity"]:[])]});
 try{localStorage.setItem(settingsStorageKey(),JSON.stringify(personalSettings));}catch(error){}
 updateGoalHint();renderCalendar();totals();
 if(!client||!currentUser){$("goalSettingsStatus").textContent="Nastavení čeká na přihlášení.";return;}
 if(!personalSettingsCloudReady){$("goalSettingsStatus").textContent="Nastavení je uloženo v tomto zařízení. Cloud se nepodařilo ověřit, proto zatím neodesílám změny.";return;}
 $("goalSettingsStatus").textContent="Synchronizuji nastavení s účtem…";
 const {error}=await client.from("user_preferences").upsert({user_id:currentUser.id,focus:personalSettings.focus,goals:personalSettings.goals,updated_at:new Date().toISOString()},{onConflict:"user_id"});
 $("goalSettingsStatus").textContent=error?"Nastavení se nepodařilo synchronizovat: "+error.message:"Nastavení profilu je synchronizováno s účtem.";
}
function updateGoalHint(){const hint=$("calendarGoalHintText");if(!hint)return;hint.textContent=personalSettings.goals.length?"Smajlík hodnotí pouze vybrané návyky. Nastavení můžeš kdykoliv změnit v profilu.":"Nemáš vybraný žádný denní návyk. V profilu si můžeš zapnout sledování jídel nebo pohybu.";}
function calendarIso(date){return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");}
function evaluateCalendarDay(day){
 if(!personalSettings.goals.length)return null;const entry=calendarEntries.get(day);if(!entry||(!entry.meals.length&&!entry.activities.length))return null;
 let completed=0,total=0;
 if(personalSettings.goals.includes("meals")){total++;const types=new Set(entry.meals.map(x=>x.meal_type));if(["Snídaně","Oběd","Večeře"].every(x=>types.has(x)))completed++;else if(["Snídaně","Oběd","Večeře"].some(x=>types.has(x)))completed+=0.5;}
 if(personalSettings.goals.includes("activity")){total++;if(entry.activities.length)completed++;}
 if(completed===total)return {emoji:"😀",state:"good",label:"Vybrané návyky splněny"};if(completed>0)return {emoji:"😐",state:"partial",label:"Část návyků zaznamenána"};return {emoji:"🙁",state:"missed",label:"Vybrané návyky zatím nejsou zaznamenány"};
}
function createCalendarFace(state,delay=0){
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");
 svg.setAttribute("viewBox","0 0 44 44");svg.setAttribute("aria-hidden","true");svg.classList.add("calendar-face","face-"+state);
 const make=(tag,attrs)=>{const el=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([key,value])=>el.setAttribute(key,String(value)));return el;};
 svg.append(make("circle",{class:"face-disc",cx:22,cy:22,r:19}));
 const eyes=make("g",{class:"calendar-face-eyes"});
 eyes.append(make("ellipse",{cx:16,cy:18,rx:1.8,ry:2.6}),make("ellipse",{cx:28,cy:18,rx:1.8,ry:2.6}));
 eyes.style.animationDelay=(-delay)+"s";svg.append(eyes);
 const mouth=state==="good"?"M15 26Q22 35 29 26":(state==="missed"||state==="outside")?"M15 31Q22 23 29 31":"M16 29H28";
 svg.append(make("path",{class:"face-mouth",d:mouth}));
 svg.style.animationDelay=(-delay*.6)+"s";
 return svg;
}
function renderCalendar(){
 const grid=$("calendarGrid");if(!grid)return;grid.replaceChildren();const year=calendarMonth.getFullYear(),month=calendarMonth.getMonth();$("calendarMonthLabel").textContent=new Date(year,month,1).toLocaleDateString("cs-CZ",{month:"long",year:"numeric"});
 const offset=(new Date(year,month,1).getDay()+6)%7,days=new Date(year,month+1,0).getDate(),count=Math.ceil((offset+days)/7)*7,today=calendarIso(new Date()),selected=$("entryDate").value;
 document.querySelectorAll("[data-calendar-face]").forEach(el=>{el.replaceChildren(createCalendarFace(el.dataset.calendarFace,el.dataset.calendarFace==="good"?0:el.dataset.calendarFace==="partial"?1.3:2.6));});
 for(let i=0;i<count;i++){const n=i-offset+1,d=new Date(year,month,n),iso=calendarIso(d),inside=n>=1&&n<=days,b=document.createElement("button");b.type="button";b.className="calendar-day";if(!inside)b.classList.add("outside-month");if(iso===today)b.classList.add("is-today");if(iso===selected)b.classList.add("is-selected");
 const num=document.createElement("span");num.className="calendar-day-number";num.textContent=String(d.getDate());b.append(num);
 if(inside){const result=iso<=today?evaluateCalendarDay(iso):null,mood=document.createElement("span");mood.className="calendar-day-mood"+(result?" mood-"+result.state:"");if(result)mood.append(createCalendarFace(result.state,(d.getDate()%7)*.7));else mood.textContent="·";b.append(mood);b.setAttribute("aria-label",d.toLocaleDateString("cs-CZ")+". "+(result?.label||"Bez vyhodnocení"));b.addEventListener("click",async()=>{$("entryDate").value=iso;updateSelectedDateLabel();await loadMeals();await loadActivities();renderCalendar();});}else{b.disabled=true;b.setAttribute("aria-hidden","true");}grid.append(b);}
}
async function loadCalendarMonth(){
 if(!client||!currentUser)return;const y=calendarMonth.getFullYear(),m=calendarMonth.getMonth(),start=calendarIso(new Date(y,m,1)),end=calendarIso(new Date(y,m+1,0));
 try{const [mr,ar]=await Promise.all([client.from("meal_entries").select("entry_date,meal_type").eq("user_id",currentUser.id).gte("entry_date",start).lte("entry_date",end),client.from("activity_entries").select("activity_date").eq("user_id",currentUser.id).gte("activity_date",start).lte("activity_date",end)]);if(mr.error)throw mr.error;if(ar.error)throw ar.error;calendarEntries=new Map();
 (mr.data||[]).forEach(x=>{if(!calendarEntries.has(x.entry_date))calendarEntries.set(x.entry_date,{meals:[],activities:[]});calendarEntries.get(x.entry_date).meals.push(x);});
 (ar.data||[]).forEach(x=>{if(!calendarEntries.has(x.activity_date))calendarEntries.set(x.activity_date,{meals:[],activities:[]});calendarEntries.get(x.activity_date).activities.push(x);});renderCalendar();
 }catch(error){$("calendarGoalHint").textContent="Kalendář se nepodařilo načíst: "+error.message;}
}
$("personalFocus").addEventListener("change",savePersonalSettings);$("goalMeals").addEventListener("change",savePersonalSettings);$("goalActivity").addEventListener("change",savePersonalSettings);
$("calendarPrev").addEventListener("click",async()=>{calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()-1,1);await loadCalendarMonth();});
$("calendarNext").addEventListener("click",async()=>{calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,1);await loadCalendarMonth();});

$("profileToggleBtn").addEventListener("click",()=>{
  const open=$("profilePanel").hidden;
  $("profilePanel").hidden=!open;updateProfileToggle(open);
});

// Ovládání navigace: cílová sekce se zarovná těsně pod skutečnou výšku lišty.
document.querySelectorAll(".section-nav .nav-tab").forEach(tab=>{
  tab.addEventListener("click",event=>{
    const targetSelector=tab.getAttribute("href");
    const target=targetSelector?.startsWith("#")?document.querySelector(targetSelector):null;
    if(target){
      event.preventDefault();
      document.querySelectorAll(".section-nav .nav-tab").forEach(item=>item.classList.remove("active"));
      tab.classList.add("active");
      if(tab.id==="profileNavTab"){
        $("profilePanel").hidden=false;
        updateProfileToggle(true);
      }
      if(tab.id==="historyNavTab")void loadHistory();
      const nav=document.querySelector(".section-nav");
      const navHeight=nav?nav.getBoundingClientRect().height:0;
      const gap=8;
      const targetTop=window.scrollY+target.getBoundingClientRect().top-navHeight-gap;
      history.replaceState(null,"",targetSelector);
      window.scrollTo({top:Math.max(0,targetTop),behavior:"smooth"});
    }else{
      document.querySelectorAll(".section-nav .nav-tab").forEach(item=>item.classList.remove("active"));
      tab.classList.add("active");
    }
  });
});

async function showSession(session){
  currentUser=session?.user||null;
  authPanel.hidden=!!currentUser;diaryPanel.hidden=!currentUser;setupNotice.hidden=configured;
  if(currentUser){$("welcomeTitle").textContent="Můj den";$("entryDate").value=new Date().toISOString().slice(0,10);calendarMonth=new Date();updateSelectedDateLabel();await loadPersonalSettings();await loadProfile();await loadMeals();await loadActivities();await loadCalendarMonth();}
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
$("entryDate").addEventListener("change",async()=>{updateSelectedDateLabel();const d=new Date($("entryDate").value+"T00:00:00");calendarMonth=new Date(d.getFullYear(),d.getMonth(),1);await loadMeals();await loadActivities();await loadCalendarMonth();if(!$("historySection").hidden)await loadHistory();});
$("historyPeriod").addEventListener("change",loadHistory);

function sourceNumber(raw){
  if(raw===null||raw===undefined||typeof raw==="boolean"||String(raw).trim()==="")return null;
  const value=Number(raw);
  return Number.isFinite(value)&&value>=0?value:null;
}
function nutrientValue(n, keys){
  for(const key of keys){
    const value=sourceNumber(n?.[key]);
    if(value!==null)return value;
  }
  return null;
}
function quantityFactor(amount, unit){
  return unit==="ks"?amount:amount/100;
}
function scaleNutritionValues(values, factor){
  return Object.fromEntries(Object.entries(values).map(([key,value])=>[
    key,typeof value==="number"?value*factor:value
  ]));
}
function fillMissingNutrition(values, defaults){
  const result={...values};
  let usedFallback=false;
  for(const [key,value] of Object.entries(defaults)){
    if(result[key]===null||result[key]===undefined){
      result[key]=value;
      usedFallback=true;
    }
  }
  result.estimatedDefaults=usedFallback;
  return result;
}
function productNutrition(product, unit){
  const n=product?.nutriments||{};
  // Lokální české receptury mají kompletní hodnoty přímo v katalogu.
  // Čteme je explicitně, aby se neztratily při změně formátu externích databází.
  if(product?._czechPreparedFood){
    return {
      kcal:sourceNumber(n["energy-kcal_100g"]),
      protein:sourceNumber(n["proteins_100g"]),
      carbs:sourceNumber(n["carbohydrates_100g"]),
      fat:sourceNumber(n["fat_100g"]),
      fiber:sourceNumber(n["fiber_100g"]),
      approximate:false
    };
  }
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
  const fiber=read("fiber");
  return {
    kcal:kcal.value,
    protein:protein.value,
    carbs:carbs.value,
    fat:fat.value,
    fiber:fiber.value,
    approximate:[kcal,protein,carbs,fat,fiber].some(item=>item.fallback)
  };
}
function setNutritionBasis(unit){
  const perPiece=unit==="ks";
  document.querySelectorAll(".basisUnit").forEach(el=>el.textContent=perPiece?"ks":unit);
  document.querySelectorAll(".basisAmount").forEach(el=>el.textContent=perPiece?"1":"100");
  $("basisUnitEnergy").textContent=perPiece?"ks":unit;
  $("basisAmountEnergy").textContent=perPiece?"1":"100";
  $("pieceWeightField").hidden=!perPiece;
}
function applySelectedProduct(){
  if(!selectedProduct)return;
  const unit=$("quantityUnit").value;
  setNutritionBasis(unit);
  const normalizedName=[selectedProduct.product_name,selectedProduct.generic_name,selectedProduct.generic_name_cs].filter(Boolean).join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const isPlainRoll=/\brohlik\b/.test(normalizedName)&&!/(celozrnn|semink|slunecnic|makov|banket|mini|sladk)/.test(normalizedName);
  // Orientační hmotnosti běžného kusového pečiva; přesná hmotnost uvedená v názvu má přednost.
  let commonPiece=null;
  if(isPlainRoll){const declared=String(selectedProduct.product_name||"").match(/\b(\d{2,4})\s*g\b/i);const grams=declared?Number(declared[1]):43;commonPiece={grams,label:declared?"hmotnost uvedená v názvu":"běžný rohlík"};}
  else if(selectedProduct._czechPreparedFood&&Number(selectedProduct._pieceWeight)>0)commonPiece={grams:Number(selectedProduct._pieceWeight),label:selectedProduct._pieceSource||"české jídlo"};
  else if(/\brazenka\b/.test(normalizedName))commonPiece={grams:/sypan/.test(normalizedName)?60:43,label:"raženka"};
  else if(/\bhousk/.test(normalizedName))commonPiece={grams:43,label:"běžná houska"};
  if(commonPiece&&!selectedProduct._pieceWeight){
    selectedProduct._pieceWeight=commonPiece.grams;
    selectedProduct._pieceSource="orientační hmotnost "+commonPiece.label+" ("+commonPiece.grams+" g)";
  }
  if(unit==="ks"&&selectedProduct._pieceWeight>0&&!number("pieceWeight")){
    $("pieceWeight").value=selectedProduct._pieceWeight;
  }
  let values=productNutrition(selectedProduct,unit==="ks"?"g":unit);
  if(isPlainRoll){
    values=fillMissingNutrition(values,{kcal:326,protein:10,carbs:58,fat:5.4});
  }
  if(unit==="ks"){
    const weight=number("pieceWeight");
    if(weight>0){
      values=scaleNutritionValues(values,weight/100);
    }else{
      values={kcal:null,protein:null,carbs:null,fat:null,fiber:null,approximate:false};
    }
  }
  $("foodName").value=[selectedProduct.product_name,selectedProduct.brands].filter(Boolean).join(" – ").slice(0,100);
  $("kcal").value=values.kcal===null?"":Number(values.kcal.toFixed(1));
  $("protein").value=values.protein===null?"":Number(values.protein.toFixed(1));
  $("carbs").value=values.carbs===null?"":Number(values.carbs.toFixed(1));
  $("fat").value=values.fat===null?"":Number(values.fat.toFixed(1));
  $("fiber").value=values.fiber===null?"":Number(values.fiber.toFixed(1));
  const missing=Object.entries(values).filter(([k,v])=>!["approximate","fiber"].includes(k)&&v===null).map(([k])=>({kcal:"energie",protein:"bílkoviny",carbs:"sacharidy",fat:"tuky"}[k]));
  $("nutrientFields").hidden=!missing.length;
  $("manualNutritionBtn").hidden=!missing.length;
  $("searchStatus").textContent=missing.length
    ?"U části údajů databáze chybí hodnoty na "+(unit==="ks"?"1 kus":"100 "+unit)+": "+missing.join(", ")+". Doplň chybějící údaje podle obalu. Aplikace je nebude tiše ukládat jako nulu."
    :values.estimatedDefaults
      ?"Některé chybějící údaje byly doplněny orientačními hodnotami pro běžný rohlík. Přesné hodnoty ověř podle obalu."
      :values.approximate
        ?"Databáze nemá některé hodnoty na 100 ml, proto byly převzaty z údajů na 100 g jako orientační odhad. Přesnost závisí na konkrétní potravině a její hustotě."
      :selectedProduct._odhad
        ?"Pozor: nutriční hodnoty této položky jsou odhad, nikoli údaje z obalu. Ověř je nebo je uprav ručně."
        :selectedProduct._generic
          ?"Obecná potravina z databáze USDA přes CalorTracker. Nejde o konkrétní značkový výrobek; ověř, zda odpovídá zadané potravině."
          :"Výrobek vybrán. Všechny hodnoty jsou automaticky přepočítány "+(unit==="ks"?"na jeden kus podle "+(selectedProduct._pieceSource||"zadané hmotnosti")+".":"na 100 "+unit+".")+" Zkontroluj je podle obalu.";
}
$("quantityUnit").addEventListener("change",async()=>{if($("quantityUnit").value==="ks"&&selectedProduct)await enrichPieceWeight(selectedProduct);setNutritionBasis($("quantityUnit").value);applySelectedProduct();});
$("pieceWeight").addEventListener("input",applySelectedProduct);
$("manualNutritionBtn").addEventListener("click",()=>{
  $("nutrientFields").hidden=false;
  $("manualNutritionBtn").hidden=true;
  $("searchStatus").textContent="Doplň výživové hodnoty na "+($("quantityUnit").value==="ks"?"1 kus":"100 g/ml")+" podle obalu. Hodnotu 0 zadej výslovně, pokud živina není obsažena.";
});

function pieceWeightFromServing(servingSize,servingQuantity){
  const grams=Number.parseFloat(String(servingQuantity||"").replace(",","."));
  const label=String(servingSize||"");
  if(!(grams>0)||grams>2000)return null;
  if(!label.trim().toLowerCase().startsWith("1 "))return null;
  if(!["piece","pc","pcs","kus","ks","slice","roll","rohlík","rohlik","egg","banana","apple"].some(word=>label.toLowerCase().includes(word)))return null;
  return grams;
}
async function enrichPieceWeight(product){
  if(product._pieceWeight>0||!product._apiUrl)return;
  try{
    const response=await fetch(product._apiUrl,{headers:{"Accept":"application/json"}});
    if(!response.ok)return;
    const json=await response.json();
    const portions=json.data?.portions||[];
    const portion=portions.find(p=>p.label&&p.label.trim().startsWith("1 ")&&["piece","roll","slice","egg","medium","small","large","whole","clove","fillet","patty","sausage"].some(word=>p.label.toLowerCase().includes(word))&&!["cup","tablespoon","teaspoon","ounce","pound"].some(word=>p.label.toLowerCase().includes(word)));
    if(portion&&Number(portion.grams)>0){product._pieceWeight=Number(portion.grams);product._pieceSource="porce USDA ("+portion.label+")";}
  }catch(error){}
}
function renderFoodResults(products){
  const box=$("foodResults");box.innerHTML="";
  if(!products.length){box.hidden=true;$("searchStatus").textContent="Nic vhodného jsme nenašli. Zkus přesnější název nebo údaje vyplň ručně.";return;}
  products.slice(0,8).forEach(product=>{
    const btn=document.createElement("button");btn.type="button";btn.className="food-result";
    const image=document.createElement("img");image.className="food-result-image";image.alt="";image.loading="lazy";image.src=productPackageImage(product)||foodImageForName(product.product_name);image.onerror=()=>{image.onerror=null;image.style.display="none";};
    const name=document.createElement("strong");name.textContent=product.product_name||"Neznámý výrobek";
    const brand=document.createElement("small");brand.textContent=[product.brands,product.quantity].filter(Boolean).join(" · ");
    const retailerName=productRetailer(product);const retailer=retailerName?document.createElement("small"):null;if(retailer){retailer.className="food-retailer";retailer.textContent="Prodejce: "+retailerName;}
    const textWrap=document.createElement("span");textWrap.className="food-result-text";textWrap.append(name,brand);if(retailer)textWrap.append(retailer);btn.append(image,textWrap);
    btn.addEventListener("click",async()=>{
      selectedProduct=product;$("pieceWeight").value=product._pieceWeight||"";if(product._liquid)$("quantityUnit").value="ml";
      if($("quantityUnit").value==="ks")await enrichPieceWeight(product);
      applySelectedProduct();box.hidden=true;
    });
    box.append(btn);
  });
  box.hidden=false;$("searchStatus").textContent="Vyber správný výrobek ze seznamu. Údaje zkontroluj podle obalu.";
}
let kcaloriFoodsPromise=null;
function foodSearchTerms(term){
  const norm=s=>(s||"").toString().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("cs").trim();
  const key=norm(term).replace(/\s+/g," ");
  const aliases={
    jablko:["jablka","apple","apples"],jablka:["jablko","apple","apples"],apple:["jablko","jablka","apples"],
    banan:["banana","bananas"],banany:["banana","bananas"],banana:["banan","banany"],
    hruska:["pear","pears"],hrusky:["pear","pears"],pear:["hruska","hrusky"],
    pomeranc:["orange","oranges"],pomerance:["orange","oranges"],orange:["pomeranc","pomerance"],
    jahoda:["strawberry","strawberries"],jahody:["strawberry","strawberries"],strawberry:["jahoda","jahody"],
    boruvka:["blueberry","blueberries"],boruvky:["blueberry","blueberries"],blueberry:["boruvka","boruvky"],
    broskev:["peach","peaches"],broskve:["peach","peaches"],peach:["broskev","broskve"],
    merunka:["apricot","apricots"],merunky:["apricot","apricots"],apricot:["merunka","merunky"],
    kiwi:["kiwi"],avokado:["avocado"],avocado:["avokado"],
    mrkev:["carrot","carrots"],mrkve:["carrot","carrots"],carrot:["mrkev","mrkve"],carrots:["mrkev","mrkve"],
    rajce:["tomato","tomatoes"],rajcata:["tomato","tomatoes"],tomato:["rajce","rajcata"],tomatoes:["rajce","rajcata"],
    okurka:["cucumber","cucumbers"],okurky:["cucumber","cucumbers"],cucumber:["okurka","okurky"],
    cibule:["onion","onions"],onion:["cibule"],onions:["cibule"],
    cesnek:["garlic"],garlic:["cesnek"],
    brambor:["potato","potatoes"],brambory:["potato","potatoes"],potato:["brambor","brambory"],potatoes:["brambor","brambory"],
    brokolice:["broccoli"],broccoli:["brokolice"],
    spenat:["spinach"],spinach:["spenat"],
    paprika:["bell pepper","sweet pepper"],"bell pepper":["paprika"],"sweet pepper":["paprika"],
    kureci:["chicken"],"kureci maso":["chicken"],"kureci prsa":["chicken breast"],"chicken":["kureci","kureci maso"],"chicken breast":["kureci prsa","kureci maso"],
    hovezi:["beef"],"hovezi maso":["beef"],beef:["hovezi","hovezi maso"],
    veprove:["pork"],"veprove maso":["pork"],pork:["veprove","veprove maso"],
    kruti:["turkey"],"kruti maso":["turkey"],turkey:["kruti","kruti maso"],
    losos:["salmon"],salmon:["losos"],treska:["cod"],cod:["treska"],
    cuketa:["zucchini","courgette"],zucchini:["cuketa"],courgette:["cuketa"],
    mleko:["milk"],milk:["mleko"],
    jogurt:["yogurt"],yogurt:["jogurt"],
    vejce:["egg","eggs"],egg:["vejce"],eggs:["vejce"],
    ryze:["rice"],rice:["ryze"],
    "ovesne vlocky":["oats","rolled oats"],oats:["ovesne vlocky"],"rolled oats":["ovesne vlocky"],
    chleb:["bread"],bread:["chleb"],
    testoviny:["pasta"],pasta:["testoviny"],
    "kureci prsa":["chicken breast"],"kureci prsa":["chicken breast"],"chicken breast":["kureci prsa","kuřecí prsa"],
    kure:["chicken"],chicken:["kure"]
  };
  return [...new Set([String(term).trim(),...(aliases[key]||[])])];
}
function foodNameMatches(names,term){
  const norm=s=>(s||"").toString().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("cs").trim();
  const terms=foodSearchTerms(term).map(norm);
  return (names||[]).filter(Boolean).some(raw=>{
    const words=norm(raw).split(/[^a-z0-9]+/).filter(Boolean);
    return terms.some(candidate=>{
      const tokens=candidate.split(/\s+/).filter(Boolean);
      return tokens.length>0&&tokens.every(token=>words.some(word=>word===token||word.startsWith(token)));
    });
  });
}
async function searchKcalori(term){
  if(!kcaloriFoodsPromise){
    kcaloriFoodsPromise=fetch("https://data.kcalori.cz/foods-ext.json",{headers:{"Accept":"application/json"}})
      .then(r=>{if(!r.ok)throw new Error("kCalori HTTP "+r.status);return r.json();})
      .then(data=>Array.isArray(data)?data:[])
      .catch(error=>{kcaloriFoodsPromise=null;throw error;});
  }
  const foods=await kcaloriFoodsPromise;
  const norm=s=>(s||"").toString().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("cs").trim();
  const tokens=norm(term).split(/\s+/).filter(Boolean);
  return foods.map(f=>{
    const names=[f.name,...(Array.isArray(f.aliases)?f.aliases:[])].filter(Boolean);
    const score=foodNameMatches(names,term)?tokens.length*10+(names.some(name=>norm(name)===norm(term))?10:0):0;
    if(!score||![f.kcal,f.protein,f.carbs,f.fat].some(v=>Number.isFinite(Number(v))))return null;
    const suffix=f.liquid?"100ml":"100g";
    const oneItemFood=/(rohl[ií]k|housk|bagel|roll|banan|banana|jabl|apple|vejce|egg|pomeran[cč]|orange|hru[sš]|pear|avokad|avocado|kiwi|brambor|potato|kraj[ií]c|toast|pl[aá]tek)/i.test(f.name||"");
    const servingWeight=Number(f.serving);
    return {
      product_name:f.name,brands:f.brand||"",quantity:"",source_label:"kCalori · Open Food Facts (ODbL)",
      _pieceWeight:oneItemFood&&servingWeight>0&&servingWeight<1000?servingWeight:null,
      _pieceSource:"orientační hmotnost porce z kCalori",
      _odhad:!!f._odhad, _searchScore:score,
      nutriments:{
        ["energy-kcal_"+suffix]:sourceNumber(f.kcal),
        ["proteins_"+suffix]:sourceNumber(f.protein),
        ["carbohydrates_"+suffix]:sourceNumber(f.carbs),
        ["fat_"+suffix]:sourceNumber(f.fat),
        ["fiber_"+suffix]:f.fiber??f.fiber_g??f.fibre
      },
      _liquid:!!f.liquid
    };
  }).filter(Boolean).sort((a,b)=>b._searchScore-a._searchScore).slice(0,12);
}
function localizedGenericFoodName(name,query){
  const norm=s=>(s||"").toString().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("cs").trim();
  const items=[
    {keys:["jablko","jablka","apple","apples"],prefix:["apple","apples"],label:"Jablko",rawOnly:true},
    {keys:["banan","banany","banana","bananas"],prefix:["banana","bananas"],label:"Banán",rawOnly:true},
    {keys:["hruska","hrusky","pear","pears"],prefix:["pear","pears"],label:"Hruška",rawOnly:true},
    {keys:["pomeranc","pomerance","orange","oranges"],prefix:["orange","oranges"],label:"Pomeranč",rawOnly:true},
    {keys:["jahoda","jahody","strawberry","strawberries"],prefix:["strawberry","strawberries"],label:"Jahoda",rawOnly:true},
    {keys:["boruvka","boruvky","blueberry","blueberries"],prefix:["blueberry","blueberries"],label:"Borůvka",rawOnly:true},
    {keys:["broskev","broskve","peach","peaches"],prefix:["peach","peaches"],label:"Broskev",rawOnly:true},
    {keys:["merunka","merunky","apricot","apricots"],prefix:["apricot","apricots"],label:"Meruňka",rawOnly:true},
    {keys:["kiwi"],prefix:["kiwi"],label:"Kiwi",rawOnly:true},
    {keys:["avokado","avocado"],prefix:["avocado"],label:"Avokádo",rawOnly:true},
    {keys:["mrkev","mrkve","carrot","carrots"],prefix:["carrot","carrots"],label:"Mrkev",rawOnly:true},
    {keys:["rajce","rajcata","tomato","tomatoes"],prefix:["tomato","tomatoes"],label:"Rajče",rawOnly:true},
    {keys:["okurka","okurky","cucumber","cucumbers"],prefix:["cucumber","cucumbers"],label:"Okurka",rawOnly:true},
    {keys:["cibule","onion","onions"],prefix:["onion","onions"],label:"Cibule",rawOnly:true},
    {keys:["cesnek","garlic"],prefix:["garlic"],label:"Česnek",rawOnly:true},
    {keys:["brambor","brambory","potato","potatoes"],prefix:["potato","potatoes"],label:"Brambory",rawOnly:true},
    {keys:["brokolice","broccoli"],prefix:["broccoli"],label:"Brokolice",rawOnly:true},
    {keys:["spenat","spinach"],prefix:["spinach"],label:"Špenát",rawOnly:true},
    {keys:["paprika","bell pepper","sweet pepper"],prefix:["bell pepper","sweet pepper","peppers, sweet","pepper, sweet"],label:"Paprika"},
    {keys:["cuketa","zucchini","courgette"],prefix:["zucchini","courgette"],label:"Cuketa",rawOnly:true},
    {keys:["mleko","milk"],prefix:["milk"],label:"Mléko"},
    {keys:["jogurt","yogurt"],prefix:["yogurt"],label:"Jogurt"},
    {keys:["vejce","egg","eggs"],prefix:["egg","eggs"],label:"Vejce",rawOnly:true},
    {keys:["ryze","rice"],prefix:["rice"],label:"Rýže"},
    {keys:["ovesne vlocky","oats","rolled oats"],prefix:["oats","rolled oats"],label:"Ovesné vločky"},
    {keys:["chleb","bread"],prefix:["bread"],label:"Chléb"},
    {keys:["testoviny","pasta"],prefix:["pasta"],label:"Těstoviny"},
    {keys:["kureci prsa","chicken breast"],prefix:["chicken"],contains:["breast"],label:"Kuřecí prsa"},
    {keys:["kureci","kureci maso","kure","chicken"],prefix:["chicken"],label:"Kuřecí maso"},
    {keys:["hovezi","hovezi maso","beef"],prefix:["beef"],label:"Hovězí maso"},
    {keys:["veprove","veprove maso","pork"],prefix:["pork"],label:"Vepřové maso"},
    {keys:["kruti","kruti maso","turkey"],prefix:["turkey"],label:"Krůtí maso"},
    {keys:["losos","salmon"],prefix:["salmon"],label:"Losos"},
    {keys:["treska","cod"],prefix:["cod"],label:"Treska"}
  ];
  const item=items.find(entry=>entry.keys.includes(norm(query)));
  if(!item)return name;
  const source=norm(name);
  if(!item.prefix.some(word=>source===word||source.startsWith(word+",")||source.startsWith(word+" ")))return name;
  if(item.rawOnly&&!/\braw\b/.test(source))return name;
  if(item.contains&&!item.contains.every(word=>source.includes(word)))return name;
  return item.label;
}
async function searchCalorTracker(term){
  const url="https://calortracker.com/api/v1/foods?q="+encodeURIComponent(term)+"&limit=8";
  const response=await fetch(url,{headers:{"Accept":"application/json"}});
  if(!response.ok)throw new Error("CalorTracker HTTP "+response.status);
  const json=await response.json();
  return (json.data||[]).map(f=>({
    product_name:localizedGenericFoodName(f.name,term),_sourceName:f.name,brands:"",quantity:"",source_label:"Data: USDA FoodData Central via CalorTracker",
    _generic:true,_url:f.url,_apiUrl:f.apiUrl,_attribution:json.attribution?.text||"Data: USDA FoodData Central via CalorTracker",
    nutriments:{
      "energy-kcal_100g":f.per100g?.energyKcal,
      "proteins_100g":f.per100g?.proteinG,
      "carbohydrates_100g":f.per100g?.carbsG,
      "fat_100g":f.per100g?.fatG,
      "fiber_100g":f.per100g?.fiberG
    }
  }));
}
async function searchOpenFoodFacts(term){
  const fields="product_name,product_name_cs,generic_name,generic_name_cs,brands,quantity,serving_size,serving_quantity,nutriments,code,languages_tags,countries_tags,image_url,image_front_url,image_front_small_url,stores,stores_tags";
  const params=new URLSearchParams({search_terms:term,search_simple:"1",action:"process",json:"1",page_size:"100",fields,lc:"cs",cc:"cz",sort_by:"unique_scans_n"});
  let data=null,lastError=null;
  for(const host of ["https://world.openfoodfacts.org"]){
    try{
      const response=await fetch(host+"/cgi/search.pl?"+params.toString(),{method:"GET",mode:"cors",headers:{"Accept":"application/json"}});
      if(!response.ok)throw new Error("Open Food Facts HTTP "+response.status);
      data=await response.json();
      if(data&&Array.isArray(data.products))break;
      throw new Error("Neplatná odpověď Open Food Facts.");
    }catch(error){lastError=error;}
  }
  if(!data)throw lastError||new Error("Open Food Facts není dostupný.");
  const norm=s=>(s||"").toString().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("cs").trim();
  const tokens=norm(term).split(/\s+/).filter(Boolean);
  return (data.products||[]).map(p=>{
    const raw=[p.product_name_cs,p.product_name,p.generic_name_cs,p.generic_name].filter(Boolean);
    const names=raw.map(norm);
    const match=foodNameMatches(names,term);
    return {...p,product_name:p.product_name_cs||p.product_name||p.generic_name_cs||p.generic_name||"",source_label:"Open Food Facts",_pieceWeight:pieceWeightFromServing(p.serving_size,p.serving_quantity),_pieceSource:"porce uvedená v Open Food Facts",_nameMatch:match,_csName:!!(p.product_name_cs||p.generic_name_cs),_czCountry:(p.countries_tags||[]).some(t=>t==="en:czech-republic"||t==="cs:cesko")};
  }).filter(p=>p._nameMatch&&p.product_name&&Object.values(productNutrition(p,"g")).some(v=>v!==null&&v!==false))
    .sort((a,b)=>((b._csName?3:0)+(b._czCountry?2:0))-((a._csName?3:0)+(a._czCountry?2:0))).slice(0,12);
}
function foodResultScore(p,query=""){
  const norm=s=>(s||"").toString().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("cs").trim();
  const name=norm(p.product_name||"");
  const sourceName=norm(p._sourceName||"");
  const brand=norm(p.brands||"");
  const produceSearch=typeof query==="boolean"?query:false;
  const q=typeof query==="string"?norm(query):"";
  const prepared=/(pizza|burger|hamburger|sandwich|sendvic|soup|polevka|sauce|omacka|ketchup|hummus|salad|salat|ready meal|hotove jidlo|with cheese|with sauce|flavoured|flavored|seasoned|breaded|obalovane|canned|konzerva|pickled|nakladan|instant|protein bar|tycinka)/i.test(name);
  const raw=/\b(raw|uncooked|fresh|syrovy|syrove|syrova|surovina)\b/i.test(name);
  const cooked=/\b(cooked|boiled|baked|roasted|grilled|vareny|varena|peceny|pecena)\b/i.test(name);
  const exact=q&&name===q?42:(q&&name.startsWith(q+" ")?30:(q&&name.includes(q)?18:0));
  const czechRecipe=p.source_label==="Česká jídla · orientační receptura";
  const czechCatalog=p.source_label?.startsWith("kCalori");
  // České názvy a výrobky určené pro český trh mají přednost před zahraničními
  // generickými databázemi; samotná lokalizace anglického názvu nestačí.
  return (czechRecipe?120:0)
    +(p._csName?48:0)
    +(p._czCountry?38:0)
    +(czechCatalog?34:0)
    +(p._generic?8:0)
    +(produceSearch&&p._generic?48:0)
    +(raw?22:0)+(cooked?2:0)
    +exact
    +(Number(p._searchScore)||0)
    -(prepared?58:0)
    -(brand?18:0)
    +(p.source_label==="Open Food Facts"?0:0)
    -(p._odhad&&!czechRecipe?5:0)
    -(sourceName&&!name.includes(sourceName)?0:0);
}
const czechPreparedFoods=[
{name:"Obložený chlebíček se šunkou",aliases:["oblozeny chlebicek","chlebicek","sunkovy chlebicek","chlebicek se sunkou"],kcal:255,protein:9,carbs:25,fat:13,fiber:1,pieceWeight:100},
{name:"Obložený chlebíček s vajíčkem",aliases:["vajickovy chlebicek","chlebicek s vajickem"],kcal:270,protein:9,carbs:24,fat:15,fiber:1,pieceWeight:100},
{name:"Obložený chlebíček s hermelínem",aliases:["hermelinovy chlebicek","chlebicek s hermelinem"],kcal:290,protein:10,carbs:23,fat:18,fiber:1,pieceWeight:100},
{name:"Obložené vejce",aliases:["oblozene vejce","vejce v aspiku","plnene vejce"],kcal:210,protein:11,carbs:5,fat:16,fiber:0,pieceWeight:80},
{name:"Jednohubky se sýrovou pomazánkou",aliases:["jednohubky","jednohubka","syrove jednohubky"],kcal:285,protein:10,carbs:27,fat:15,fiber:1,pieceWeight:25},
{name:"Aspiková mísa",aliases:["aspikova misa","aspik","sulcova misa"],kcal:145,protein:10,carbs:5,fat:9,fiber:0},
{name:"Vlašský salát",aliases:["vlassky salat","vlasak"],kcal:230,protein:5,carbs:13,fat:17,fiber:2},
{name:"Bramborový salát",aliases:["bramborovy salat"],kcal:170,protein:3,carbs:18,fat:9,fiber:2},
{name:"Vajíčková pomazánka",aliases:["vajickova pomazanka","vajecna pomazanka"],kcal:245,protein:10,carbs:4,fat:21,fiber:0},
{name:"Tlačenka s cibulí",aliases:["tlacenka","tlacenka s cibuli"],kcal:210,protein:17,carbs:2,fat:15,fiber:0},
{name:"Utopenec",aliases:["utopenec","utopenci"],kcal:230,protein:11,carbs:4,fat:19,fiber:0,pieceWeight:100},
{name:"Svíčková na smetaně s knedlíkem",aliases:["svickova","svickova na smetane","svickova s knedlikem"],kcal:165,protein:7,carbs:16,fat:8,fiber:1},
{name:"Český guláš",aliases:["cesky gulas","hovezi gulas","veprovy gulas"],kcal:145,protein:10,carbs:7,fat:8,fiber:1},
{name:"Smažený sýr",aliases:["smazeny syr","smazak"],kcal:290,protein:15,carbs:17,fat:18,fiber:1},
{name:"Řízek v trojobalu",aliases:["rizek","veprovy rizek","kureci rizek"],kcal:260,protein:19,carbs:14,fat:13,fiber:1},
{name:"Koprová omáčka s knedlíkem",aliases:["koprova omacka","koprovka"],kcal:155,protein:5,carbs:20,fat:6,fiber:1},
{name:"Rajská omáčka s knedlíkem",aliases:["rajska omacka","rajska s knedlikem"],kcal:135,protein:5,carbs:22,fat:3,fiber:2}
];
function searchCzechPreparedFoods(term){
 const norm=s=>(s||"").toString().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("cs").replace(/[^a-z0-9]+/g," ").trim();
 const query=norm(term);
 return czechPreparedFoods.filter(food=>[food.name,...food.aliases].some(alias=>norm(alias)===query))
 .map(food=>({product_name:food.name,brands:"",quantity:"",source_label:"Česká jídla · orientační receptura",_odhad:true,_czechPreparedFood:true,_pieceWeight:food.pieceWeight||null,_pieceSource:food.pieceWeight?"orientační hmotnost 1 kusu":null,_generic:false,_searchScore:1200,nutriments:{"energy-kcal_100g":food.kcal,"proteins_100g":food.protein,"carbohydrates_100g":food.carbs,"fat_100g":food.fat,"fiber_100g":food.fiber}}));
}
async function searchFood(){
  const term=$("foodSearch").value.trim();
  if(term.length<2){$("searchStatus").textContent="Zadej alespoň dva znaky.";return;}
  $("searchFoodBtn").disabled=true;
  $("searchStatus").textContent="Hledám české potraviny a suroviny přednostně, poté doplním zahraniční databáze…";
  $("foodResults").hidden=true;selectedProduct=null;
  const searchTerms=foodSearchTerms(term);
  const jobs=searchTerms.flatMap(query=>[
    {label:"Open Food Facts",run:()=>searchOpenFoodFacts(query)},
    {label:"kCalori",run:()=>searchKcalori(query)},
    {label:"CalorTracker",run:()=>searchCalorTracker(query)}
  ]);
  const results=await Promise.allSettled(jobs.map(job=>job.run()));
  const products=searchCzechPreparedFoods(term);
  const errors=[];
  results.forEach((result,index)=>{
    if(result.status==="fulfilled")products.push(...result.value);
    else if(!errors.includes(jobs[index].label))errors.push(jobs[index].label);
  });
  const norm=s=>(s||"").toString().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("cs").trim();
  // U rohlíku hledáme pouze skutečné pečivo podle názvu potraviny, nikdy podle značky.
  const queryNorm=norm(term);
  if(queryNorm.split(/\s+/).includes("rohlik")){
    const isRelevantRoll=p=>{
      const name=norm(p.product_name||"");
      const brand=norm(p.brands||"");
      const words=name.split(/[^a-z0-9]+/).filter(Boolean);
      // Značka Rohlík.cz / Rohlík BEZ KOMPROMISU nesmí být zaměněna za název pečiva.
      if(/rohlik/.test(brand)||/^rohlik(?:\.cz| bez kompromisu)(?:$|\s)/.test(name))return false;
      // Slovo musí být přímo v názvu potraviny; nestačí výskyt v doplňkovém popisu.
      if(!words.includes("rohlik"))return false;
      // Výrobky typu „šunka na rohlík“ nejsou rohlíkové pečivo.
      if(/\bna\s+rohlik\b/.test(name))return false;
      // Hotová jídla a obložené výrobky nejsou samostatné pečivo.
      if(/\b(?:se|s)\s+(?:staroces|sal[aá]m|sunk|gulas|vep[rř]ov|syrem)\w*/.test(name))return false;
      const required=queryNorm.split(/\s+/).filter(t=>t!=="rohlik");
      return required.every(t=>words.some(w=>w===t||w.startsWith(t)));
    };
    let relevant=products.filter(isRelevantRoll);
    // U složeného dotazu rozšíříme hledání, ale výsledek znovu ověříme jen podle názvu potraviny.
    if(!relevant.length&&queryNorm!=="rohlik"){
      try{products.push(...(await searchOpenFoodFacts("rohlík")));}catch(error){}
      relevant=products.filter(isRelevantRoll);
    }
    products.splice(0,products.length,...relevant);
  }
  const unique=new Map();
  products.forEach(p=>{
    const key=[norm(p.product_name),norm(p.brands),p.source_label].join("|");
    if(!unique.has(key))unique.set(key,p);
  });
  const produceQuery=foodSearchTerms(term).some(value=>/^(jablko|jablka|apple|apples|banan|banany|banana|bananas|hruska|hrusky|pear|pears|pomeranc|pomerance|orange|oranges|jahoda|jahody|strawberry|strawberries|boruvka|boruvky|blueberry|blueberries|broskev|broskve|peach|peaches|merunka|merunky|apricot|apricots|kiwi|avokado|avocado)$/i.test(value.normalize("NFD").replace(/[\u0300-\u036f]/g,"")));
  const found=[...unique.values()].sort((a,b)=>foodResultScore(b,produceQuery)-foodResultScore(a,produceQuery));
  renderFoodResults(found);
  if(found.length){
    $("searchStatus").textContent="České názvy a výrobky pro český trh mají přednost. U balených výrobků ověř údaje podle obalu.";
    $("searchFoodBtn").disabled=false;
  }else{
    $("searchStatus").textContent="Nic vhodného jsme nenašli. Zkus jiný název nebo údaje vyplň ručně.";
    $("searchFoodBtn").disabled=false;
  }
}
$("searchFoodBtn").addEventListener("click",searchFood);
$("foodSearch").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();searchFood();}});
$("foodName").addEventListener("input",()=>{selectedProduct=null;});

function resetMealEditor(){
  editingMealId=null;
  $("mealForm").reset();
  $("mealType").querySelectorAll("option[data-legacy]").forEach(option=>option.remove());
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
  $("pieceWeight").value="";
  setNutritionBasis("g");
}
function editMeal(meal){
  editingMealId=meal.id;
  editingMealMetadata={product_image_url:meal.product_image_url||null,retailer_name:meal.retailer_name||null};
  $("mealFormTitle").textContent="Upravit jídlo";
  $("mealFormEyebrow").textContent="ÚPRAVA ZÁZNAMU";
  $("foodName").value=meal.food_name||"";
  const mealTypeSelect=$("mealType");
  mealTypeSelect.querySelectorAll("option[data-legacy]").forEach(option=>option.remove());
  if(meal.meal_type==="Jiné"){const legacyOption=document.createElement("option");legacyOption.value="Jiné";legacyOption.textContent="Ostatní (starší záznam)";legacyOption.dataset.legacy="true";mealTypeSelect.append(legacyOption);}
  mealTypeSelect.value=meal.meal_type==="Dopolední svačina"?"Svačina":(meal.meal_type||"Snídaně");
  $("quantity").value=meal.grams??"";
  $("quantityUnit").value=meal.quantity_unit||"g";
  const amount=Number(meal.grams)||0;
  const factor=amount>0?(meal.quantity_unit==="ks"?1/amount:100/amount):0;
  $("kcal").value=((Number(meal.energy_kcal)||0)*factor).toFixed(1);
  $("protein").value=((Number(meal.protein_g)||0)*factor).toFixed(1);
  $("carbs").value=((Number(meal.carbs_g)||0)*factor).toFixed(1);
  $("fat").value=((Number(meal.fat_g)||0)*factor).toFixed(1);
  $("fiber").value=meal.fiber_g===null||meal.fiber_g===undefined?"":(Number(meal.fiber_g)*factor).toFixed(1);
  setNutritionBasis($("quantityUnit").value);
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
  const fiberValue=$("fiber").value.trim();
  if(fiberValue!==""&&(!Number.isFinite(Number(fiberValue))||Number(fiberValue)<0)){
    $("nutrientFields").hidden=false;
    status.textContent="Zkontroluj prosím hodnotu vlákniny. Může zůstat prázdná, pokud ji databáze neuvádí.";
    setSaveState("is-error","Zkontroluj vlákninu");
    return;
  }
  if(missingNutrients.length){
    $("nutrientFields").hidden=false;
    $("manualNutritionBtn").hidden=true;
    status.textContent="Nelze uložit: chybí "+missingNutrients.map(id=>({kcal:"energie",protein:"bílkoviny",carbs:"sacharidy",fat:"tuky"}[id])).join(", ")+". Doplň hodnoty na "+(unit==="ks"?"1 kus":"100 "+unit)+" podle obalu; pokud je hodnota nulová, zadej 0.";
    setSaveState("is-error","Doplň hodnoty");
    return;
  }
  const factor=quantityFactor(amount,unit);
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
    fat_g:number("fat")*factor,
    fiber_g:$("fiber").value.trim()===""?null:Number($("fiber").value)*factor,
    product_image_url:productPackageImage(selectedProduct)||editingMealMetadata?.product_image_url||null,
    retailer_name:productRetailer(selectedProduct)||editingMealMetadata?.retailer_name||null
  };
  saveButton.disabled=true;
  setSaveState("is-saving","Ukládám…");
  status.textContent="Ukládám jídlo do deníku…";
  try{
    let result=editingMealId
      ?await client.from("meal_entries").update(payload).eq("id",editingMealId).eq("user_id",currentUser.id).select("id").maybeSingle()
      :await client.from("meal_entries").insert(payload);
    let metadataSaveUnavailable=false;
    if(result.error&&/product_image_url|retailer_name|column .* does not exist/i.test(result.error.message||"")){
      const basicPayload={...payload};delete basicPayload.product_image_url;delete basicPayload.retailer_name;
      result=editingMealId
        ?await client.from("meal_entries").update(basicPayload).eq("id",editingMealId).eq("user_id",currentUser.id).select("id").maybeSingle()
        :await client.from("meal_entries").insert(basicPayload);
      metadataSaveUnavailable=true;
    }
    const {data:updatedRow,error}=result;
    if(error|| (editingMealId&&!updatedRow)){
      status.textContent=error?.message&&error.message.includes("quantity_unit")
        ?"Databáze ještě nemá připravenou jednotku g/ml/ks. Je potřeba dokončit aktualizaci databáze."
        :(!updatedRow&&editingMealId?"Záznam se nepodařilo upravit. Zkontroluj prosím přihlášení a zkus to znovu.":"Jídlo se nepodařilo uložit: "+(error?.message||"neznámá chyba"));
      setSaveState("is-error","Neuloženo – zkusit znovu");
      return;
    }
    const wasEditing=!!editingMealId;
    resetMealEditor();
    status.textContent=metadataSaveUnavailable
      ?"Jídlo bylo uloženo, ale fotografie obalu a obchod se zatím neukládají. Pro jejich zachování spusť jednorázovou SQL migraci v Supabase."
      :(wasEditing?"Změny jídla byly úspěšně uloženy.":"Jídlo bylo úspěšně uloženo do denního záznamu.");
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