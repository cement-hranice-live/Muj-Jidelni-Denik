/* Vlastní vzhled všech rozbalovacích nabídek – nezávislý na systémovém menu Androidu. */
(()=>{
  const selects=[...document.querySelectorAll("select")];
  if(!selects.length)return;
  let active=null;
  const close=()=>{
    if(!active)return;
    active.trigger.setAttribute("aria-expanded","false");
    active.popup.remove();
    active=null;
  };
  const sync=(item)=>{
    const selected=item.select.selectedOptions[0];
    item.trigger.querySelector(".custom-select-value").textContent=selected?.textContent||"Vyber";
    item.trigger.classList.toggle("has-value",!!selected&&selected.value!=="");
    item.popup?.querySelectorAll('[role="option"]').forEach(option=>{
      const chosen=option.dataset.value===item.select.value;
      option.setAttribute("aria-selected",String(chosen));
      option.classList.toggle("is-selected",chosen);
      option.querySelector(".custom-select-check").textContent=chosen?"✓":"";
    });
  };
  const choose=(item,value)=>{
    item.select.value=value;
    item.select.dispatchEvent(new Event("change",{bubbles:true}));
    sync(item);
    close();
    item.trigger.focus();
  };
  const open=(item)=>{
    if(active?.select===item.select){close();return;}
    close();
    const popup=document.createElement("div");
    popup.className="custom-select-popup";
    popup.id=item.trigger.getAttribute("aria-controls");
    popup.setAttribute("role","listbox");
    popup.setAttribute("aria-label",item.select.getAttribute("aria-label")||item.label);
    const addOption=(option)=>{
      const button=document.createElement("button");
      button.type="button";button.className="custom-select-option";
      button.setAttribute("role","option");button.dataset.value=option.value;
      button.setAttribute("aria-selected",String(option.selected));
      const text=document.createElement("span");text.className="custom-select-option-text";text.textContent=option.textContent;
      const check=document.createElement("span");check.className="custom-select-check";check.textContent=option.selected?"✓":"";
      button.append(text,check);
      button.addEventListener("click",()=>choose(item,option.value));
      popup.append(button);
    };
    [...item.select.children].forEach(child=>{
      if(child.tagName==="OPTGROUP"){
        const heading=document.createElement("div");
        heading.className="custom-select-group";heading.textContent=child.label;
        popup.append(heading);
        [...child.children].forEach(addOption);
      }else if(child.tagName==="OPTION")addOption(child);
    });
    document.body.append(popup);
    item.popup=popup;active=item;
    item.trigger.setAttribute("aria-expanded","true");
    const rect=item.trigger.getBoundingClientRect();
    const margin=12,gap=7,availableBelow=innerHeight-rect.bottom-margin,availableAbove=rect.top-margin;
    const maxHeight=Math.max(150,Math.min(420,Math.max(availableBelow,availableAbove)-gap));
    popup.style.maxHeight=maxHeight+"px";
    popup.style.width=Math.min(rect.width,innerWidth-margin*2)+"px";
    popup.style.left=Math.max(margin,Math.min(rect.left,innerWidth-popup.offsetWidth-margin))+"px";
    const placeAbove=availableBelow<Math.min(260,availableAbove);
    popup.style.top=(placeAbove?Math.max(margin,rect.top-Math.min(popup.scrollHeight,maxHeight)-gap):Math.min(innerHeight-maxHeight-margin,rect.bottom+gap))+"px";
    const selected=popup.querySelector('[aria-selected="true"]');
    (selected||popup.querySelector('[role="option"]'))?.focus({preventScroll:true});
    if(selected)selected.scrollIntoView({block:"nearest"});
  };
  selects.forEach((select,index)=>{
    const label=select.closest("label");
    const item={select,trigger:null,popup:null,label:label?.childNodes[0]?.textContent?.trim()||"Možnosti"};
    select.classList.add("native-select-hidden");
    select.setAttribute("aria-hidden","true");
    select.tabIndex=-1;
    const trigger=document.createElement("button");
    trigger.type="button";trigger.className="custom-select-trigger";
    trigger.setAttribute("role","combobox");
    trigger.setAttribute("aria-haspopup","listbox");
    trigger.setAttribute("aria-expanded","false");
    trigger.setAttribute("aria-label",item.label);
    trigger.setAttribute("aria-controls","custom-select-list-"+index);
    const value=document.createElement("span");value.className="custom-select-value";
    const arrow=document.createElement("span");arrow.className="custom-select-arrow";arrow.setAttribute("aria-hidden","true");
    trigger.append(value,arrow);
    item.trigger=trigger;
    select.insertAdjacentElement("afterend",trigger);
    trigger.addEventListener("click",()=>open(item));
    trigger.addEventListener("keydown",event=>{
      if(["Enter"," ","ArrowDown","ArrowUp"].includes(event.key)){event.preventDefault();open(item);}
    });
    const nativeValue=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value");
    if(nativeValue?.get&&nativeValue?.set){
      Object.defineProperty(select,"value",{
        configurable:true,enumerable:nativeValue.enumerable,
        get(){return nativeValue.get.call(this);},
        set(value){nativeValue.set.call(this,value);sync(item);}
      });
    }
    select.addEventListener("change",()=>sync(item));
    select.form?.addEventListener("reset",()=>queueMicrotask(()=>sync(item)));
    sync(item);
  });
  document.addEventListener("pointerdown",event=>{
    if(active&&!active.popup.contains(event.target)&&!active.trigger.contains(event.target))close();
  });
  document.addEventListener("keydown",event=>{
    if(!active)return;
    if(event.key==="Escape"){event.preventDefault();const trigger=active.trigger;close();trigger.focus();return;}
    const options=[...active.popup.querySelectorAll('[role="option"]')];
    const current=options.indexOf(document.activeElement);
    if(event.key==="ArrowDown"||event.key==="ArrowUp"){
      event.preventDefault();
      options[Math.max(0,Math.min(options.length-1,current+(event.key==="ArrowDown"?1:-1)))]?.focus();
    }else if(event.key==="Home"||event.key==="End"){
      event.preventDefault();(event.key==="Home"?options[0]:options.at(-1))?.focus();
    }else if(event.key==="Tab")close();
  });
  window.addEventListener("resize",close);
})();