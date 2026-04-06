const STORAGE_KEYS={tasks:"momentum-os.tasks",reflection:"momentum-os.reflection",ui:"momentum-os.ui"};
const STATUS_META={planned:{label:"Planned",color:"#3f6db1"},"in-progress":{label:"In Progress",color:"#e0a225"},done:{label:"Done",color:"#1f8a70"}};
const PRIORITY_LABELS={high:"High",medium:"Medium",low:"Low"};

const appState={tasks:loadTasks(),reflection:loadReflection(),filter:loadUiState().filter||"all"};
const elements={
  taskForm:document.querySelector("#taskForm"),
  taskList:document.querySelector("#taskList"),
  taskTemplate:document.querySelector("#taskCardTemplate"),
  filterButtons:Array.from(document.querySelectorAll(".filter-chip")),
  reflectionForm:document.querySelector("#reflectionForm"),
  reflectionStrength:document.querySelector("#reflectionStrength"),
  reflectionSetback:document.querySelector("#reflectionSetback"),
  reflectionImprove:document.querySelector("#reflectionImprove"),
  reflectionStamp:document.querySelector("#reflectionStamp"),
  insightList:document.querySelector("#insightList"),
  weeklyChart:document.querySelector("#weeklyChart"),
  monthlyChart:document.querySelector("#monthlyChart"),
  categoryChart:document.querySelector("#categoryChart"),
  statusRing:document.querySelector("#statusRing"),
  statusLegend:document.querySelector("#statusLegend"),
  productivityScore:document.querySelector("#productivityScore"),
  productivityMessage:document.querySelector("#productivityMessage"),
  activeTasksValue:document.querySelector("#activeTasksValue"),
  activeTasksNote:document.querySelector("#activeTasksNote"),
  completionRateValue:document.querySelector("#completionRateValue"),
  completionRateNote:document.querySelector("#completionRateNote"),
  focusHoursValue:document.querySelector("#focusHoursValue"),
  focusHoursNote:document.querySelector("#focusHoursNote"),
  overdueValue:document.querySelector("#overdueValue"),
  overdueNote:document.querySelector("#overdueNote"),
  productiveWeeksValue:document.querySelector("#productiveWeeksValue"),
  productiveWeeksNote:document.querySelector("#productiveWeeksNote"),
  clearDataButton:document.querySelector("#clearDataButton"),
};

registerServiceWorker();
hydrateReflection();
syncFilterChips();
renderApp();

elements.taskForm.addEventListener("submit",(event)=>{
  event.preventDefault();
  const formData=new FormData(elements.taskForm);
  const status=String(formData.get("taskStatus")||"planned");
  const nextTask={
    id:createId(),
    title:String(formData.get("taskTitle")||"").trim(),
    category:normalizeText(String(formData.get("taskCategory")||"").trim()),
    priority:String(formData.get("taskPriority")||"medium"),
    status,
    focusMinutes:Number(formData.get("taskFocus")||0),
    dueDate:String(formData.get("taskDueDate")||""),
    notes:String(formData.get("taskNotes")||"").trim(),
    createdAt:new Date().toISOString(),
    completedAt:status==="done"?new Date().toISOString():null,
  };
  if(!nextTask.title||!nextTask.category){return;}
  appState.tasks=[nextTask,...appState.tasks];
  persistTasks();
  elements.taskForm.reset();
  document.querySelector("#taskPriority").value="medium";
  document.querySelector("#taskStatus").value="planned";
  document.querySelector("#taskFocus").value=60;
  renderApp();
});

elements.filterButtons.forEach((button)=>{
  button.addEventListener("click",()=>{
    appState.filter=button.dataset.filter||"all";
    persistUiState();
    syncFilterChips();
    renderTaskList();
  });
});

elements.taskList.addEventListener("click",(event)=>{
  const target=event.target;
  if(!(target instanceof HTMLElement)){return;}
  const taskId=target.closest(".task-card")?.dataset.taskId;
  if(!taskId){return;}
  if(target.classList.contains("mark-done-button")){updateTask(taskId,{status:"done",completedAt:new Date().toISOString()});}
  if(target.classList.contains("delete-button")){
    appState.tasks=appState.tasks.filter((task)=>task.id!==taskId);
    persistTasks();
    renderApp();
  }
});

elements.taskList.addEventListener("change",(event)=>{
  const target=event.target;
  if(!(target instanceof HTMLSelectElement)||!target.classList.contains("task-status-select")){return;}
  const taskId=target.closest(".task-card")?.dataset.taskId;
  if(!taskId){return;}
  updateTask(taskId,{status:target.value,completedAt:target.value==="done"?new Date().toISOString():null});
});

elements.reflectionForm.addEventListener("submit",(event)=>{event.preventDefault();saveReflection();});
["input","change"].forEach((eventName)=>{
  elements.reflectionStrength.addEventListener(eventName,saveReflectionDraft);
  elements.reflectionSetback.addEventListener(eventName,saveReflectionDraft);
  elements.reflectionImprove.addEventListener(eventName,saveReflectionDraft);
});

elements.clearDataButton.addEventListener("click",()=>{
  if(!window.confirm("Clear all tasks and task reflection notes?")){return;}
  appState.tasks=[];
  appState.reflection=emptyReflection();
  persistTasks();
  persistReflection();
  hydrateReflection();
  renderApp();
});

function renderApp(){
  renderTaskList();
  renderSummary();
  renderWeeklyChart();
  renderMonthlyChart();
  renderCategoryChart();
  renderStatusDistribution();
  renderInsights();
}

function renderTaskList(){
  const visibleTasks=getFilteredTasks();
  elements.taskList.innerHTML="";
  if(visibleTasks.length===0){
    elements.taskList.innerHTML=`<div class="empty-state"><div><strong>No tasks match this view yet.</strong><p class="muted-text">Capture a task to start seeing progress, focus patterns, and reflection insights.</p></div></div>`;
    return;
  }
  visibleTasks.slice().sort(sortTasks).forEach((task)=>{
    const fragment=elements.taskTemplate.content.cloneNode(true);
    const card=fragment.querySelector(".task-card");
    card.dataset.taskId=task.id;
    fragment.querySelector(".task-card__category").textContent=task.category;
    fragment.querySelector(".task-card__title").textContent=task.title;
    fragment.querySelector(".task-card__notes").textContent=task.notes||"No extra notes added.";
    const priority=fragment.querySelector(".task-card__priority");
    priority.textContent=PRIORITY_LABELS[task.priority];
    priority.classList.add(`priority-${task.priority}`);
    fragment.querySelector(".task-meta__status").textContent=STATUS_META[task.status].label;
    fragment.querySelector(".task-meta__due").textContent=task.dueDate?formatDate(task.dueDate):"No due date";
    fragment.querySelector(".task-meta__focus").textContent=`${task.focusMinutes} min`;
    const statusSelect=fragment.querySelector(".task-status-select");
    statusSelect.value=task.status;
    const markDoneButton=fragment.querySelector(".mark-done-button");
    if(task.status==="done"){markDoneButton.disabled=true;markDoneButton.textContent="Completed";}
    if(isOverdue(task)){card.classList.add("is-overdue");}
    elements.taskList.appendChild(fragment);
  });
}

function renderSummary(){
  const totalTasks=appState.tasks.length;
  const activeTasks=appState.tasks.filter((task)=>task.status!=="done").length;
  const completedTasks=appState.tasks.filter((task)=>task.status==="done").length;
  const completionRate=totalTasks===0?0:Math.round((completedTasks/totalTasks)*100);
  const focusMinutes=appState.tasks.reduce((sum,task)=>sum+task.focusMinutes,0);
  const overdueCount=appState.tasks.filter(isOverdue).length;
  const productiveWeeks=new Set(
    appState.tasks
      .filter((task)=>task.completedAt)
      .map((task)=>getWeekKey(new Date(task.completedAt)))
  ).size;
  const reflectionScore=calculateReflectionScore();
  const productivityScore=Math.min(100,Math.round(completionRate*0.65+reflectionScore*0.35+Math.min(15,completedTasks*3)));
  elements.activeTasksValue.textContent=String(activeTasks);
  elements.activeTasksNote.textContent=activeTasks===0?"Everything is either complete or not yet captured.":`${completedTasks} finished, ${activeTasks} still in motion.`;
  elements.completionRateValue.textContent=`${completionRate}%`;
  elements.completionRateNote.textContent=totalTasks===0?"Your finished-task ratio appears here.":`${completedTasks} of ${totalTasks} tasks marked done.`;
  elements.focusHoursValue.textContent=`${(focusMinutes/60).toFixed(focusMinutes%60===0?0:1)}h`;
  elements.focusHoursNote.textContent=focusMinutes===0?"Estimated focus hours from all tasks.":`${focusMinutes} planned focus minutes across the board.`;
  elements.overdueValue.textContent=String(overdueCount);
  elements.overdueNote.textContent=overdueCount===0?"No overdue tasks right now.":"A few tasks need re-planning or a completion push.";
  elements.productiveWeeksValue.textContent=String(productiveWeeks);
  elements.productiveWeeksNote.textContent=productiveWeeks===0?"Weeks with completed tasks show here.":`${productiveWeeks} calendar week${productiveWeeks>1?"s":""} with at least one completed task.`;
  elements.productivityScore.textContent=String(productivityScore);
  elements.productivityMessage.textContent=getProductivityMessage(productivityScore,overdueCount,completionRate);
  document.querySelector(".score-ring").style.background=
    `radial-gradient(circle at center, rgba(255, 248, 238, 1) 0 43%, transparent 44%), `+
    `conic-gradient(from 200deg, var(--accent) 0deg, var(--accent-2) ${Math.max(30,productivityScore*3.6)}deg, rgba(36, 28, 26, 0.1) ${Math.max(30,productivityScore*3.6)}deg)`;
}

function renderWeeklyChart(){
  const lastSevenDays=Array.from({length:7},(_,index)=>{const date=new Date();date.setHours(0,0,0,0);date.setDate(date.getDate()-(6-index));return date;});
  const counts=lastSevenDays.map((date)=>{const key=getLocalDateKey(date);return appState.tasks.filter((task)=>task.completedAt&&getLocalDateKey(new Date(task.completedAt))===key).length;});
  renderSimpleBarChart(elements.weeklyChart,lastSevenDays.map((date)=>date.toLocaleDateString(undefined,{weekday:"short"})),counts,(value)=>String(value));
}

function renderMonthlyChart(){
  const months=Array.from({length:6},(_,index)=>{const date=new Date();date.setDate(1);date.setMonth(date.getMonth()-(5-index));return date;});
  const counts=months.map((date)=>{
    const key=getMonthKey(date);
    return appState.tasks.filter((task)=>task.completedAt&&getMonthKey(new Date(task.completedAt))===key).length;
  });
  renderSimpleBarChart(elements.monthlyChart,months.map((date)=>date.toLocaleDateString(undefined,{month:"short"})),counts,(value)=>String(value));
}

function renderCategoryChart(){
  const totalsByCategory=appState.tasks.reduce((accumulator,task)=>{accumulator[task.category]=(accumulator[task.category]||0)+task.focusMinutes;return accumulator;},{});
  const categoryEntries=Object.entries(totalsByCategory).sort((a,b)=>b[1]-a[1]).slice(0,6);
  const peak=categoryEntries[0]?.[1]??1;
  elements.categoryChart.innerHTML="";
  if(categoryEntries.length===0){
    elements.categoryChart.innerHTML=`<div class="empty-state"><div><strong>No category data yet.</strong><p class="muted-text">When you add tasks with categories, your focus split appears here.</p></div></div>`;
    return;
  }
  categoryEntries.forEach(([category,minutes])=>{
    const row=document.createElement("div");
    row.className="category-row";
    row.innerHTML=`<div class="category-row__header"><strong>${escapeHtml(category)}</strong><span>${minutes} min</span></div><div class="category-row__track"><div class="category-row__fill" style="width:${Math.max(10,(minutes/peak)*100)}%"></div></div>`;
    elements.categoryChart.appendChild(row);
  });
}

function renderStatusDistribution(){
  const counts={planned:appState.tasks.filter((task)=>task.status==="planned").length,"in-progress":appState.tasks.filter((task)=>task.status==="in-progress").length,done:appState.tasks.filter((task)=>task.status==="done").length};
  const total=Math.max(1,Object.values(counts).reduce((sum,count)=>sum+count,0));
  let rotation=0;
  const segments=Object.entries(counts).map(([status,count])=>{const degrees=(count/total)*360;const segment=`${STATUS_META[status].color} ${rotation}deg ${rotation+degrees}deg`;rotation+=degrees;return segment;});
  elements.statusRing.style.background=`radial-gradient(circle at center, rgba(255, 248, 238, 1) 0 47%, transparent 48%), conic-gradient(${segments.join(", ")})`;
  elements.statusLegend.innerHTML="";
  Object.entries(counts).forEach(([status,count])=>{
    const item=document.createElement("div");
    item.className="status-legend__item";
    item.innerHTML=`<div class="status-legend__label"><span class="status-legend__swatch" style="background:${STATUS_META[status].color}"></span><span>${STATUS_META[status].label}</span></div><strong>${count}</strong>`;
    elements.statusLegend.appendChild(item);
  });
}

function renderInsights(){
  const insights=[];
  const overdueCount=appState.tasks.filter(isOverdue).length;
  const highPriorityPending=appState.tasks.filter((task)=>task.priority==="high"&&task.status!=="done").length;
  const completionRate=appState.tasks.length===0?0:Math.round((appState.tasks.filter((task)=>task.status==="done").length/appState.tasks.length)*100);
  if(completionRate>=70){insights.push("You are converting a strong share of tasks into completions. Keep protecting your focus blocks.");}
  else if(appState.tasks.length>0){insights.push("Your board suggests execution is lagging capture. Narrow tomorrow to fewer, higher-value tasks.");}
  else{insights.push("Start by adding 3 to 5 realistic tasks. Small clarity beats a perfect plan.");}
  insights.push(overdueCount>0?`You have ${overdueCount} overdue task${overdueCount>1?"s":""}. Re-scope or reschedule them before adding new commitments.`:"No overdue load right now. Your schedule looks controllable.");
  if(highPriorityPending>0){insights.push(`There ${highPriorityPending===1?"is":"are"} ${highPriorityPending} high-priority task${highPriorityPending>1?"s":""} still open. Put the hardest one first.`);}
  insights.push(appState.reflection.improve.trim()?`Improvement target: ${appState.reflection.improve.trim()}`:"Use the reflection box to turn today's friction into one concrete next-step improvement.");
  elements.insightList.innerHTML=insights.map((item)=>`<li>${escapeHtml(item)}</li>`).join("");
}

function updateTask(taskId,patch){
  appState.tasks=appState.tasks.map((task)=>{if(task.id!==taskId){return task;}const nextTask={...task,...patch};if(nextTask.status!=="done"){nextTask.completedAt=null;}return nextTask;});
  persistTasks();
  renderApp();
}

function getFilteredTasks(){if(appState.filter==="all"){return appState.tasks;}if(appState.filter==="overdue"){return appState.tasks.filter(isOverdue);}return appState.tasks.filter((task)=>task.status===appState.filter);}
function syncFilterChips(){elements.filterButtons.forEach((button)=>{button.classList.toggle("is-active",button.dataset.filter===appState.filter);});}
function saveReflectionDraft(){appState.reflection={strength:elements.reflectionStrength.value,setback:elements.reflectionSetback.value,improve:elements.reflectionImprove.value,updatedAt:new Date().toISOString()};persistReflection();updateReflectionStamp();renderInsights();renderSummary();}
function saveReflection(){saveReflectionDraft();elements.reflectionStamp.textContent=`Saved ${formatDateTime(appState.reflection.updatedAt)}`;}
function hydrateReflection(){elements.reflectionStrength.value=appState.reflection.strength;elements.reflectionSetback.value=appState.reflection.setback;elements.reflectionImprove.value=appState.reflection.improve;updateReflectionStamp();}
function updateReflectionStamp(){elements.reflectionStamp.textContent=appState.reflection.updatedAt?`Updated ${formatDateTime(appState.reflection.updatedAt)}`:"Not saved yet";}
function calculateReflectionScore(){const fields=[appState.reflection.strength,appState.reflection.setback,appState.reflection.improve];return Math.round((fields.filter((field)=>field.trim().length>=12).length/fields.length)*100);}
function getProductivityMessage(score,overdueCount,completionRate){if(score>=80)return"Strong day. You're finishing work and reflecting with enough honesty to keep improving.";if(score>=55)return overdueCount>0?"Good momentum, but overdue tasks are diluting it. Clear those first.":"You have healthy momentum. Tightening execution could move this into a great week.";if(completionRate===0&&appState.tasks.length>0)return"Your system is capturing work, but it needs more closure. Finish one meaningful task next.";return"This dashboard is ready. Add tasks, update statuses, and use reflection to see your real patterns.";}
function loadTasks(){return readJson(STORAGE_KEYS.tasks,[]);}
function loadReflection(){return{...emptyReflection(),...readJson(STORAGE_KEYS.reflection,emptyReflection())};}
function loadUiState(){return readJson(STORAGE_KEYS.ui,{});}
function persistTasks(){window.localStorage.setItem(STORAGE_KEYS.tasks,JSON.stringify(appState.tasks));}
function persistReflection(){window.localStorage.setItem(STORAGE_KEYS.reflection,JSON.stringify(appState.reflection));}
function persistUiState(){window.localStorage.setItem(STORAGE_KEYS.ui,JSON.stringify({filter:appState.filter}));}
function emptyReflection(){return{strength:"",setback:"",improve:"",updatedAt:""};}
function isOverdue(task){if(!task.dueDate||task.status==="done"){return false;}return task.dueDate<getLocalDateKey();}
function sortTasks(a,b){const overdueDiff=Number(isOverdue(b))-Number(isOverdue(a));if(overdueDiff!==0)return overdueDiff;const statusOrder={"in-progress":0,planned:1,done:2};const priorityOrder={high:0,medium:1,low:2};if(a.status!==b.status)return statusOrder[a.status]-statusOrder[b.status];if(a.priority!==b.priority)return priorityOrder[a.priority]-priorityOrder[b.priority];return(a.dueDate||"9999-12-31").localeCompare(b.dueDate||"9999-12-31");}
function renderSimpleBarChart(container,labels,values,formatValue){const peak=Math.max(...values,1);container.innerHTML="";labels.forEach((labelText,index)=>{const wrapper=document.createElement("div");wrapper.className="weekly-bar";const track=document.createElement("div");track.className="weekly-bar__track";const fill=document.createElement("div");fill.className="weekly-bar__fill";fill.style.height=`${Math.max(8,(values[index]/peak)*100)}%`;const value=document.createElement("strong");value.textContent=formatValue(values[index]);const label=document.createElement("span");label.textContent=labelText;track.appendChild(fill);wrapper.append(track,value,label);container.appendChild(wrapper);});}
function readJson(key,fallback){try{const stored=window.localStorage.getItem(key);if(!stored)return fallback;return JSON.parse(stored);}catch{return fallback;}}
function getLocalDateKey(value=new Date()){const date=value instanceof Date?value:new Date(value);const year=date.getFullYear();const month=String(date.getMonth()+1).padStart(2,"0");const day=String(date.getDate()).padStart(2,"0");return`${year}-${month}-${day}`;}
function getWeekKey(value=new Date()){const date=value instanceof Date?new Date(value):new Date(value);const day=(date.getDay()+6)%7;date.setDate(date.getDate()-day);date.setHours(0,0,0,0);return getLocalDateKey(date);}
function getMonthKey(value=new Date()){const date=value instanceof Date?value:new Date(value);return`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}`;}
function createId(){if(window.crypto&&typeof window.crypto.randomUUID==="function"){return window.crypto.randomUUID();}return`task-${Date.now()}-${Math.random().toString(36).slice(2,10)}`;}
function formatDate(value){return new Date(`${value}T00:00:00`).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"});}
function formatDateTime(value){return new Date(value).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});}
function normalizeText(value){return value?value.charAt(0).toUpperCase()+value.slice(1):value;}
function registerServiceWorker(){const isHttp=window.location.protocol==="https:"||window.location.protocol==="http:";if(!isHttp||!("serviceWorker"in navigator))return;window.addEventListener("load",()=>{navigator.serviceWorker.register("./sw.js").catch(()=>{});});}
function escapeHtml(value){return String(value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");}
