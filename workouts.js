const STORAGE_KEYS={workouts:"momentum-os.workouts"};
const appState={workouts:loadWorkouts()};
const elements={
  workoutForm:document.querySelector("#workoutForm"),
  workoutList:document.querySelector("#workoutList"),
  workoutTemplate:document.querySelector("#workoutCardTemplate"),
  workoutDate:document.querySelector("#workoutDate"),
  workoutReflectionStamp:document.querySelector("#workoutReflectionStamp"),
  latestWorkoutReflection:document.querySelector("#latestWorkoutReflection"),
  latestWorkoutImprove:document.querySelector("#latestWorkoutImprove"),
  workoutInsightList:document.querySelector("#workoutInsightList"),
  workoutRepsChart:document.querySelector("#workoutRepsChart"),
  workoutDurationChart:document.querySelector("#workoutDurationChart"),
  workoutSessionsValue:document.querySelector("#workoutSessionsValue"),
  workoutSessionsNote:document.querySelector("#workoutSessionsNote"),
  workoutTotalRepsValue:document.querySelector("#workoutTotalRepsValue"),
  workoutTotalRepsNote:document.querySelector("#workoutTotalRepsNote"),
  workoutAvgDurationValue:document.querySelector("#workoutAvgDurationValue"),
  workoutAvgDurationNote:document.querySelector("#workoutAvgDurationNote"),
  workoutBestPushupsValue:document.querySelector("#workoutBestPushupsValue"),
  workoutBestPushupsNote:document.querySelector("#workoutBestPushupsNote"),
  clearWorkoutButton:document.querySelector("#clearWorkoutButton"),
};

registerServiceWorker();
setWorkoutFormDefaults();
renderApp();

elements.workoutForm.addEventListener("submit",(event)=>{
  event.preventDefault();
  const formData=new FormData(elements.workoutForm);
  const nextWorkout={
    id:createId(),
    date:String(formData.get("workoutDate")||getLocalDateKey()),
    pushups:Number(formData.get("workoutPushups")||0),
    squats:Number(formData.get("workoutSquats")||0),
    pullUps:Number(formData.get("workoutPullUps")||0),
    duration:Number(formData.get("workoutDuration")||0),
    reflection:String(formData.get("workoutReflection")||"").trim(),
    improve:String(formData.get("workoutImprove")||"").trim(),
    createdAt:new Date().toISOString(),
  };
  if(nextWorkout.duration<=0){return;}
  appState.workouts=[nextWorkout,...appState.workouts];
  persistWorkouts();
  resetWorkoutForm();
  renderApp();
});

elements.workoutList.addEventListener("click",(event)=>{
  const target=event.target;
  if(!(target instanceof HTMLElement)||!target.classList.contains("workout-delete-button")){return;}
  const workoutId=target.closest(".workout-card")?.dataset.workoutId;
  if(!workoutId){return;}
  appState.workouts=appState.workouts.filter((workout)=>workout.id!==workoutId);
  persistWorkouts();
  renderApp();
});

elements.clearWorkoutButton.addEventListener("click",()=>{
  if(!window.confirm("Clear all workout logs and workout reflections?")){return;}
  appState.workouts=[];
  persistWorkouts();
  resetWorkoutForm();
  renderApp();
});

function renderApp(){
  renderWorkoutSummary();
  renderWorkoutList();
  renderWorkoutReflection();
  renderWorkoutRepsChart();
  renderWorkoutDurationChart();
}

function renderWorkoutSummary(){
  const workouts=getSortedWorkouts();
  const sessions=workouts.length;
  const totalReps=workouts.reduce((sum,workout)=>sum+getWorkoutTotalReps(workout),0);
  const totalDuration=workouts.reduce((sum,workout)=>sum+workout.duration,0);
  const avgDuration=sessions===0?0:Math.round(totalDuration/sessions);
  const bestPushups=workouts.reduce((max,workout)=>Math.max(max,workout.pushups),0);
  const latestWorkout=workouts[0];
  elements.workoutSessionsValue.textContent=String(sessions);
  elements.workoutSessionsNote.textContent=sessions===0?"No sessions logged yet.":`Latest session: ${formatDate(latestWorkout.date)}.`;
  elements.workoutTotalRepsValue.textContent=String(totalReps);
  elements.workoutTotalRepsNote.textContent=sessions===0?"Pushups, squats, and pull ups combined.":`${Math.round(totalReps/sessions)} average reps per session.`;
  elements.workoutAvgDurationValue.textContent=`${avgDuration}m`;
  elements.workoutAvgDurationNote.textContent=sessions===0?"Average minutes per session.":`${totalDuration} total minutes across your logged sessions.`;
  elements.workoutBestPushupsValue.textContent=String(bestPushups);
  elements.workoutBestPushupsNote.textContent=sessions===0?"Your strongest pushup session appears here.":"Your current pushup personal best.";
}

function renderWorkoutList(){
  const workouts=getSortedWorkouts();
  elements.workoutList.innerHTML="";
  if(workouts.length===0){
    elements.workoutList.innerHTML=`<div class="empty-state"><div><strong>No workouts logged yet.</strong><p class="muted-text">Add a session with reps and duration to start tracking your training progress.</p></div></div>`;
    return;
  }
  workouts.forEach((workout)=>{
    const fragment=elements.workoutTemplate.content.cloneNode(true);
    const card=fragment.querySelector(".workout-card");
    card.dataset.workoutId=workout.id;
    fragment.querySelector(".workout-card__date").textContent=formatDate(workout.date);
    fragment.querySelector(".workout-card__title").textContent=`${getWorkoutTotalReps(workout)} total reps`;
    fragment.querySelector(".workout-pushups").textContent=String(workout.pushups);
    fragment.querySelector(".workout-squats").textContent=String(workout.squats);
    fragment.querySelector(".workout-pullups").textContent=String(workout.pullUps);
    fragment.querySelector(".workout-duration").textContent=`${workout.duration} min`;
    fragment.querySelector(".workout-card__reflection").textContent=workout.reflection||workout.improve||"No workout reflection added for this session.";
    elements.workoutList.appendChild(fragment);
  });
}

function renderWorkoutReflection(){
  const workouts=getSortedWorkouts();
  if(workouts.length===0){
    elements.workoutReflectionStamp.textContent="No session logged yet";
    elements.latestWorkoutReflection.textContent="Your latest workout reflection will appear here.";
    elements.latestWorkoutImprove.textContent="Log a session and note what you want to improve next.";
    elements.workoutInsightList.innerHTML=[
      "Track one workout at a time. Consistency is what turns effort into visible progress.",
      "Use the reflection box to capture energy, difficulty, and one thing to improve next session.",
    ].map((item)=>`<li>${escapeHtml(item)}</li>`).join("");
    return;
  }
  const latestWorkout=workouts[0];
  const previousWorkout=workouts[1]||null;
  const latestTotalReps=getWorkoutTotalReps(latestWorkout);
  const previousTotalReps=previousWorkout?getWorkoutTotalReps(previousWorkout):0;
  const repDelta=latestTotalReps-previousTotalReps;
  const insights=[];
  elements.workoutReflectionStamp.textContent=`Latest ${formatDate(latestWorkout.date)}`;
  elements.latestWorkoutReflection.textContent=latestWorkout.reflection||"No workout reflection added for this session.";
  elements.latestWorkoutImprove.textContent=latestWorkout.improve||"No next-step improvement added yet for this session.";
  if(previousWorkout){
    if(repDelta>0){insights.push(`Total reps improved by ${repDelta} compared with your previous workout.`);}
    else if(repDelta<0){insights.push(`Total reps dropped by ${Math.abs(repDelta)} compared with your previous workout. Recovery or pacing may need attention.`);}
    else{insights.push("Your total rep volume matched your previous workout. That gives you a stable baseline to build from.");}
  }else{
    insights.push("Your first logged session is in. Add a few more to see clear improvement trends.");
  }
  insights.push(`Current pushup personal best: ${workouts.reduce((max,workout)=>Math.max(max,workout.pushups),0)}.`);
  insights.push(latestWorkout.improve?`Next focus: ${latestWorkout.improve}`:"Add one clear improvement target after each session so your next workout has a purpose.");
  elements.workoutInsightList.innerHTML=insights.map((item)=>`<li>${escapeHtml(item)}</li>`).join("");
}

function renderWorkoutRepsChart(){
  const recentWorkouts=getSortedWorkouts().slice(0,6).reverse();
  elements.workoutRepsChart.innerHTML="";
  if(recentWorkouts.length===0){
    elements.workoutRepsChart.innerHTML=`<div class="empty-state"><div><strong>No rep history yet.</strong><p class="muted-text">Log a few sessions to compare pushups, squats, and pull ups across workouts.</p></div></div>`;
    return;
  }
  const peak=Math.max(...recentWorkouts.flatMap((workout)=>[workout.pushups,workout.squats,workout.pullUps]),1);
  recentWorkouts.forEach((workout)=>{
    const group=document.createElement("div");
    group.className="workout-session-group";
    const bars=document.createElement("div");
    bars.className="workout-session-bars";
    [
      {className:"pushups",shortLabel:"P",value:workout.pushups},
      {className:"squats",shortLabel:"S",value:workout.squats},
      {className:"pullups",shortLabel:"PU",value:workout.pullUps},
    ].forEach((metric)=>{
      const item=document.createElement("div");
      item.className="workout-session-bar";
      const fill=document.createElement("div");
      fill.className=`workout-session-bar__fill ${metric.className}`;
      fill.style.height=`${Math.max(8,(metric.value/peak)*100)}%`;
      const value=document.createElement("b");
      value.textContent=String(metric.value);
      const label=document.createElement("span");
      label.textContent=metric.shortLabel;
      item.append(fill,value,label);
      bars.appendChild(item);
    });
    const dateLabel=document.createElement("strong");
    dateLabel.textContent=formatShortDate(workout.date);
    group.append(bars,dateLabel);
    elements.workoutRepsChart.appendChild(group);
  });
}

function renderWorkoutDurationChart(){
  const recentWorkouts=getSortedWorkouts().slice(0,6).reverse();
  if(recentWorkouts.length===0){
    elements.workoutDurationChart.innerHTML=`<div class="empty-state"><div><strong>No duration trend yet.</strong><p class="muted-text">Workout duration bars appear here once sessions are saved.</p></div></div>`;
    return;
  }
  renderSimpleBarChart(elements.workoutDurationChart,recentWorkouts.map((workout)=>formatShortDate(workout.date)),recentWorkouts.map((workout)=>workout.duration),(value)=>`${value}m`);
}

function setWorkoutFormDefaults(){elements.workoutDate.value=getLocalDateKey();}
function resetWorkoutForm(){elements.workoutForm.reset();elements.workoutDate.value=getLocalDateKey();document.querySelector("#workoutPushups").value=0;document.querySelector("#workoutSquats").value=0;document.querySelector("#workoutPullUps").value=0;document.querySelector("#workoutDuration").value=30;}
function getSortedWorkouts(){return appState.workouts.slice().sort((a,b)=>{const dateCompare=b.date.localeCompare(a.date);if(dateCompare!==0){return dateCompare;}return(b.createdAt||"").localeCompare(a.createdAt||"");});}
function getWorkoutTotalReps(workout){return workout.pushups+workout.squats+workout.pullUps;}
function renderSimpleBarChart(container,labels,values,formatValue){const peak=Math.max(...values,1);container.innerHTML="";labels.forEach((labelText,index)=>{const wrapper=document.createElement("div");wrapper.className="weekly-bar";const track=document.createElement("div");track.className="weekly-bar__track";const fill=document.createElement("div");fill.className="weekly-bar__fill";fill.style.height=`${Math.max(8,(values[index]/peak)*100)}%`;const value=document.createElement("strong");value.textContent=formatValue(values[index]);const label=document.createElement("span");label.textContent=labelText;track.appendChild(fill);wrapper.append(track,value,label);container.appendChild(wrapper);});}
function loadWorkouts(){return readJson(STORAGE_KEYS.workouts,[]);}
function persistWorkouts(){window.localStorage.setItem(STORAGE_KEYS.workouts,JSON.stringify(appState.workouts));}
function readJson(key,fallback){try{const stored=window.localStorage.getItem(key);if(!stored)return fallback;return JSON.parse(stored);}catch{return fallback;}}
function getLocalDateKey(value=new Date()){const date=value instanceof Date?value:new Date(value);const year=date.getFullYear();const month=String(date.getMonth()+1).padStart(2,"0");const day=String(date.getDate()).padStart(2,"0");return`${year}-${month}-${day}`;}
function createId(){if(window.crypto&&typeof window.crypto.randomUUID==="function"){return window.crypto.randomUUID();}return`workout-${Date.now()}-${Math.random().toString(36).slice(2,10)}`;}
function formatDate(value){return new Date(`${value}T00:00:00`).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"});}
function formatShortDate(value){return new Date(`${value}T00:00:00`).toLocaleDateString(undefined,{month:"short",day:"numeric"});}
function registerServiceWorker(){const isHttp=window.location.protocol==="https:"||window.location.protocol==="http:";if(!isHttp||!("serviceWorker"in navigator))return;window.addEventListener("load",()=>{navigator.serviceWorker.register("./sw.js").catch(()=>{});});}
function escapeHtml(value){return String(value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");}
