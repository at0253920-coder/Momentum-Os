const STORAGE_KEYS = {
  tasks: "momentum-os.tasks",
  workouts: "momentum-os.workouts",
  reflection: "momentum-os.reflection",
  ui: "momentum-os.ui",
};

const STATUS_META = {
  planned: { label: "Planned", color: "#3f6db1" },
  "in-progress": { label: "In Progress", color: "#e0a225" },
  done: { label: "Done", color: "#1f8a70" },
};

const PRIORITY_LABELS = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

const appState = {
  tasks: loadTasks(),
  workouts: loadWorkouts(),
  reflection: loadReflection(),
  filter: loadUiState().filter || "all",
};

const elements = {
  taskForm: document.querySelector("#taskForm"),
  taskList: document.querySelector("#taskList"),
  taskTemplate: document.querySelector("#taskCardTemplate"),
  workoutForm: document.querySelector("#workoutForm"),
  workoutList: document.querySelector("#workoutList"),
  workoutTemplate: document.querySelector("#workoutCardTemplate"),
  workoutDate: document.querySelector("#workoutDate"),
  workoutReflectionStamp: document.querySelector("#workoutReflectionStamp"),
  latestWorkoutReflection: document.querySelector("#latestWorkoutReflection"),
  latestWorkoutImprove: document.querySelector("#latestWorkoutImprove"),
  workoutInsightList: document.querySelector("#workoutInsightList"),
  workoutRepsChart: document.querySelector("#workoutRepsChart"),
  workoutDurationChart: document.querySelector("#workoutDurationChart"),
  workoutSessionsValue: document.querySelector("#workoutSessionsValue"),
  workoutSessionsNote: document.querySelector("#workoutSessionsNote"),
  workoutTotalRepsValue: document.querySelector("#workoutTotalRepsValue"),
  workoutTotalRepsNote: document.querySelector("#workoutTotalRepsNote"),
  workoutAvgDurationValue: document.querySelector("#workoutAvgDurationValue"),
  workoutAvgDurationNote: document.querySelector("#workoutAvgDurationNote"),
  workoutBestPushupsValue: document.querySelector("#workoutBestPushupsValue"),
  workoutBestPushupsNote: document.querySelector("#workoutBestPushupsNote"),
  filterButtons: Array.from(document.querySelectorAll(".filter-chip")),
  reflectionForm: document.querySelector("#reflectionForm"),
  reflectionStrength: document.querySelector("#reflectionStrength"),
  reflectionSetback: document.querySelector("#reflectionSetback"),
  reflectionImprove: document.querySelector("#reflectionImprove"),
  reflectionStamp: document.querySelector("#reflectionStamp"),
  insightList: document.querySelector("#insightList"),
  weeklyChart: document.querySelector("#weeklyChart"),
  categoryChart: document.querySelector("#categoryChart"),
  statusRing: document.querySelector("#statusRing"),
  statusLegend: document.querySelector("#statusLegend"),
  productivityScore: document.querySelector("#productivityScore"),
  productivityMessage: document.querySelector("#productivityMessage"),
  activeTasksValue: document.querySelector("#activeTasksValue"),
  activeTasksNote: document.querySelector("#activeTasksNote"),
  completionRateValue: document.querySelector("#completionRateValue"),
  completionRateNote: document.querySelector("#completionRateNote"),
  focusHoursValue: document.querySelector("#focusHoursValue"),
  focusHoursNote: document.querySelector("#focusHoursNote"),
  overdueValue: document.querySelector("#overdueValue"),
  overdueNote: document.querySelector("#overdueNote"),
  clearDataButton: document.querySelector("#clearDataButton"),
};

registerServiceWorker();
setWorkoutFormDefaults();
hydrateReflection();
syncFilterChips();
renderApp();

elements.taskForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(elements.taskForm);
  const status = String(formData.get("taskStatus") || "planned");
  const nextTask = {
    id: createId(),
    title: String(formData.get("taskTitle") || "").trim(),
    category: normalizeText(String(formData.get("taskCategory") || "").trim()),
    priority: String(formData.get("taskPriority") || "medium"),
    status,
    focusMinutes: Number(formData.get("taskFocus") || 0),
    dueDate: String(formData.get("taskDueDate") || ""),
    notes: String(formData.get("taskNotes") || "").trim(),
    createdAt: new Date().toISOString(),
    completedAt: status === "done" ? new Date().toISOString() : null,
  };

  if (!nextTask.title || !nextTask.category) {
    return;
  }

  appState.tasks = [nextTask, ...appState.tasks];
  persistTasks();
  elements.taskForm.reset();
  document.querySelector("#taskPriority").value = "medium";
  document.querySelector("#taskStatus").value = "planned";
  document.querySelector("#taskFocus").value = 60;
  renderApp();
});

elements.workoutForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(elements.workoutForm);
  const nextWorkout = {
    id: createId(),
    date: String(formData.get("workoutDate") || getLocalDateKey()),
    pushups: Number(formData.get("workoutPushups") || 0),
    squats: Number(formData.get("workoutSquats") || 0),
    pullUps: Number(formData.get("workoutPullUps") || 0),
    duration: Number(formData.get("workoutDuration") || 0),
    reflection: String(formData.get("workoutReflection") || "").trim(),
    improve: String(formData.get("workoutImprove") || "").trim(),
    createdAt: new Date().toISOString(),
  };

  if (nextWorkout.duration <= 0) {
    return;
  }

  appState.workouts = [nextWorkout, ...appState.workouts];
  persistWorkouts();
  resetWorkoutForm();
  renderApp();
});

elements.filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    appState.filter = button.dataset.filter || "all";
    persistUiState();
    syncFilterChips();
    renderTaskList();
  });
});

elements.taskList.addEventListener("click", (event) => {
  const target = event.target;

  if (!(target instanceof HTMLElement)) {
    return;
  }

  const taskCard = target.closest(".task-card");
  const taskId = taskCard?.dataset.taskId;

  if (!taskId) {
    return;
  }

  if (target.classList.contains("mark-done-button")) {
    updateTask(taskId, { status: "done", completedAt: new Date().toISOString() });
  }

  if (target.classList.contains("delete-button")) {
    appState.tasks = appState.tasks.filter((task) => task.id !== taskId);
    persistTasks();
    renderApp();
  }
});

elements.taskList.addEventListener("change", (event) => {
  const target = event.target;

  if (!(target instanceof HTMLSelectElement) || !target.classList.contains("task-status-select")) {
    return;
  }

  const taskCard = target.closest(".task-card");
  const taskId = taskCard?.dataset.taskId;

  if (!taskId) {
    return;
  }

  const nextStatus = target.value;
  updateTask(taskId, {
    status: nextStatus,
    completedAt: nextStatus === "done" ? new Date().toISOString() : null,
  });
});

elements.workoutList.addEventListener("click", (event) => {
  const target = event.target;

  if (!(target instanceof HTMLElement) || !target.classList.contains("workout-delete-button")) {
    return;
  }

  const workoutCard = target.closest(".workout-card");
  const workoutId = workoutCard?.dataset.workoutId;

  if (!workoutId) {
    return;
  }

  appState.workouts = appState.workouts.filter((workout) => workout.id !== workoutId);
  persistWorkouts();
  renderApp();
});

elements.reflectionForm.addEventListener("submit", (event) => {
  event.preventDefault();
  saveReflection();
});

["input", "change"].forEach((eventName) => {
  elements.reflectionStrength.addEventListener(eventName, saveReflectionDraft);
  elements.reflectionSetback.addEventListener(eventName, saveReflectionDraft);
  elements.reflectionImprove.addEventListener(eventName, saveReflectionDraft);
});

elements.clearDataButton.addEventListener("click", () => {
  if (!window.confirm("Clear all tasks, workout logs, and reflection notes?")) {
    return;
  }

  appState.tasks = [];
  appState.workouts = [];
  appState.reflection = emptyReflection();
  persistTasks();
  persistWorkouts();
  persistReflection();
  resetWorkoutForm();
  hydrateReflection();
  renderApp();
});

function renderApp() {
  renderTaskList();
  renderSummary();
  renderWeeklyChart();
  renderCategoryChart();
  renderStatusDistribution();
  renderInsights();
  renderWorkoutSummary();
  renderWorkoutList();
  renderWorkoutReflection();
  renderWorkoutRepsChart();
  renderWorkoutDurationChart();
}

function renderTaskList() {
  const visibleTasks = getFilteredTasks();
  elements.taskList.innerHTML = "";

  if (visibleTasks.length === 0) {
    elements.taskList.innerHTML = `
      <div class="empty-state">
        <div>
          <strong>No tasks match this view yet.</strong>
          <p class="muted-text">Capture a task to start seeing progress, focus patterns, and reflection insights.</p>
        </div>
      </div>
    `;
    return;
  }

  visibleTasks
    .slice()
    .sort(sortTasks)
    .forEach((task) => {
      const fragment = elements.taskTemplate.content.cloneNode(true);
      const card = fragment.querySelector(".task-card");
      const category = fragment.querySelector(".task-card__category");
      const title = fragment.querySelector(".task-card__title");
      const notes = fragment.querySelector(".task-card__notes");
      const priority = fragment.querySelector(".task-card__priority");
      const status = fragment.querySelector(".task-meta__status");
      const due = fragment.querySelector(".task-meta__due");
      const focus = fragment.querySelector(".task-meta__focus");
      const statusSelect = fragment.querySelector(".task-status-select");
      const markDoneButton = fragment.querySelector(".mark-done-button");

      card.dataset.taskId = task.id;
      category.textContent = task.category;
      title.textContent = task.title;
      notes.textContent = task.notes || "No extra notes added.";
      priority.textContent = PRIORITY_LABELS[task.priority];
      priority.classList.add(`priority-${task.priority}`);
      status.textContent = STATUS_META[task.status].label;
      due.textContent = task.dueDate ? formatDate(task.dueDate) : "No due date";
      focus.textContent = `${task.focusMinutes} min`;
      statusSelect.value = task.status;

      if (task.status === "done") {
        markDoneButton.disabled = true;
        markDoneButton.textContent = "Completed";
      }

      if (isOverdue(task)) {
        card.classList.add("is-overdue");
      }

      elements.taskList.appendChild(fragment);
    });
}

function renderSummary() {
  const totalTasks = appState.tasks.length;
  const activeTasks = appState.tasks.filter((task) => task.status !== "done").length;
  const completedTasks = appState.tasks.filter((task) => task.status === "done").length;
  const completionRate = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);
  const focusMinutes = appState.tasks.reduce((sum, task) => sum + task.focusMinutes, 0);
  const overdueCount = appState.tasks.filter(isOverdue).length;
  const reflectionScore = calculateReflectionScore();
  const productivityScore = Math.min(100, Math.round(completionRate * 0.65 + reflectionScore * 0.35 + Math.min(15, completedTasks * 3)));

  elements.activeTasksValue.textContent = String(activeTasks);
  elements.activeTasksNote.textContent =
    activeTasks === 0 ? "Everything is either complete or not yet captured." : `${completedTasks} finished, ${activeTasks} still in motion.`;

  elements.completionRateValue.textContent = `${completionRate}%`;
  elements.completionRateNote.textContent =
    totalTasks === 0 ? "Your finished-task ratio appears here." : `${completedTasks} of ${totalTasks} tasks marked done.`;

  elements.focusHoursValue.textContent = `${(focusMinutes / 60).toFixed(focusMinutes % 60 === 0 ? 0 : 1)}h`;
  elements.focusHoursNote.textContent =
    focusMinutes === 0 ? "Estimated focus hours from all tasks." : `${focusMinutes} planned focus minutes across the board.`;

  elements.overdueValue.textContent = String(overdueCount);
  elements.overdueNote.textContent =
    overdueCount === 0 ? "No overdue tasks right now." : "A few tasks need re-planning or a completion push.";

  elements.productivityScore.textContent = String(productivityScore);
  elements.productivityMessage.textContent = getProductivityMessage(productivityScore, overdueCount, completionRate);
  elements.productivityScore.closest(".hero-score")?.querySelector(".score-ring")?.style.setProperty(
    "background",
    `radial-gradient(circle at center, rgba(255, 248, 238, 1) 0 43%, transparent 44%), conic-gradient(from 200deg, var(--accent) 0deg, var(--accent-2) ${Math.max(
      30,
      productivityScore * 3.6
    )}deg, rgba(36, 28, 26, 0.1) ${Math.max(30, productivityScore * 3.6)}deg)`
  );
}

function renderWorkoutSummary() {
  const workouts = getSortedWorkouts();
  const sessions = workouts.length;
  const totalReps = workouts.reduce((sum, workout) => sum + getWorkoutTotalReps(workout), 0);
  const totalDuration = workouts.reduce((sum, workout) => sum + workout.duration, 0);
  const avgDuration = sessions === 0 ? 0 : Math.round(totalDuration / sessions);
  const bestPushups = workouts.reduce((max, workout) => Math.max(max, workout.pushups), 0);
  const latestWorkout = workouts[0];

  elements.workoutSessionsValue.textContent = String(sessions);
  elements.workoutSessionsNote.textContent =
    sessions === 0 ? "No sessions logged yet." : `Latest session: ${formatDate(latestWorkout.date)}.`;

  elements.workoutTotalRepsValue.textContent = String(totalReps);
  elements.workoutTotalRepsNote.textContent =
    sessions === 0 ? "Pushups, squats, and pull ups combined." : `${Math.round(totalReps / sessions)} average reps per session.`;

  elements.workoutAvgDurationValue.textContent = `${avgDuration}m`;
  elements.workoutAvgDurationNote.textContent =
    sessions === 0 ? "Average minutes per session." : `${totalDuration} total minutes across your logged sessions.`;

  elements.workoutBestPushupsValue.textContent = String(bestPushups);
  elements.workoutBestPushupsNote.textContent =
    sessions === 0 ? "Your strongest pushup session shows here." : "Your current pushup personal best.";
}

function renderWorkoutList() {
  const workouts = getSortedWorkouts();
  elements.workoutList.innerHTML = "";

  if (workouts.length === 0) {
    elements.workoutList.innerHTML = `
      <div class="empty-state">
        <div>
          <strong>No workouts logged yet.</strong>
          <p class="muted-text">Add a session with reps and duration to start tracking your training progress.</p>
        </div>
      </div>
    `;
    return;
  }

  workouts.forEach((workout) => {
    const fragment = elements.workoutTemplate.content.cloneNode(true);
    const card = fragment.querySelector(".workout-card");
    const date = fragment.querySelector(".workout-card__date");
    const title = fragment.querySelector(".workout-card__title");
    const pushups = fragment.querySelector(".workout-pushups");
    const squats = fragment.querySelector(".workout-squats");
    const pullups = fragment.querySelector(".workout-pullups");
    const duration = fragment.querySelector(".workout-duration");
    const reflection = fragment.querySelector(".workout-card__reflection");

    card.dataset.workoutId = workout.id;
    date.textContent = formatDate(workout.date);
    title.textContent = `${getWorkoutTotalReps(workout)} total reps`;
    pushups.textContent = String(workout.pushups);
    squats.textContent = String(workout.squats);
    pullups.textContent = String(workout.pullUps);
    duration.textContent = `${workout.duration} min`;
    reflection.textContent = workout.reflection || workout.improve || "No workout reflection added for this session.";

    elements.workoutList.appendChild(fragment);
  });
}

function renderWorkoutReflection() {
  const workouts = getSortedWorkouts();

  if (workouts.length === 0) {
    elements.workoutReflectionStamp.textContent = "No session logged yet";
    elements.latestWorkoutReflection.textContent = "Your latest workout reflection will appear here.";
    elements.latestWorkoutImprove.textContent = "Log a session and note what you want to improve next.";
    elements.workoutInsightList.innerHTML = [
      "Track one workout at a time. Consistency is what turns effort into visible progress.",
      "Use the reflection box to capture energy, difficulty, and one thing to improve next session.",
    ]
      .map((item) => `<li>${escapeHtml(item)}</li>`)
      .join("");
    return;
  }

  const latestWorkout = workouts[0];
  const previousWorkout = workouts[1] || null;
  const latestTotalReps = getWorkoutTotalReps(latestWorkout);
  const previousTotalReps = previousWorkout ? getWorkoutTotalReps(previousWorkout) : 0;
  const repDelta = latestTotalReps - previousTotalReps;
  const insights = [];

  elements.workoutReflectionStamp.textContent = `Latest ${formatDate(latestWorkout.date)}`;
  elements.latestWorkoutReflection.textContent =
    latestWorkout.reflection || "No workout reflection added for this session.";
  elements.latestWorkoutImprove.textContent =
    latestWorkout.improve || "No next-step improvement added yet for this session.";

  if (previousWorkout) {
    if (repDelta > 0) {
      insights.push(`Total reps improved by ${repDelta} compared with your previous workout.`);
    } else if (repDelta < 0) {
      insights.push(`Total reps dropped by ${Math.abs(repDelta)} compared with your previous workout. Recovery or pacing may need attention.`);
    } else {
      insights.push("Your total rep volume matched your previous workout. That gives you a stable baseline to build from.");
    }

    const durationDelta = latestWorkout.duration - previousWorkout.duration;
    if (durationDelta > 0) {
      insights.push(`Workout duration increased by ${durationDelta} minute${durationDelta > 1 ? "s" : ""}.`);
    } else if (durationDelta < 0) {
      insights.push(`Workout duration decreased by ${Math.abs(durationDelta)} minute${Math.abs(durationDelta) > 1 ? "s" : ""}.`);
    }
  } else {
    insights.push("Your first logged session is in. Add a few more to see clear improvement trends.");
  }

  const bestPushups = workouts.reduce((max, workout) => Math.max(max, workout.pushups), 0);
  insights.push(`Current pushup personal best: ${bestPushups}.`);

  if (latestWorkout.improve) {
    insights.push(`Next focus: ${latestWorkout.improve}`);
  } else {
    insights.push("Add one clear improvement target after each session so your next workout has a purpose.");
  }

  elements.workoutInsightList.innerHTML = insights.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
}

function renderWorkoutRepsChart() {
  const recentWorkouts = getSortedWorkouts().slice(0, 6).reverse();
  elements.workoutRepsChart.innerHTML = "";

  if (recentWorkouts.length === 0) {
    elements.workoutRepsChart.innerHTML = `
      <div class="empty-state">
        <div>
          <strong>No rep history yet.</strong>
          <p class="muted-text">Log a few sessions to compare pushups, squats, and pull ups across workouts.</p>
        </div>
      </div>
    `;
    return;
  }

  const peak = Math.max(
    ...recentWorkouts.flatMap((workout) => [workout.pushups, workout.squats, workout.pullUps]),
    1
  );

  recentWorkouts.forEach((workout) => {
    const group = document.createElement("div");
    group.className = "workout-session-group";

    const bars = document.createElement("div");
    bars.className = "workout-session-bars";

    [
      { className: "pushups", shortLabel: "P", value: workout.pushups },
      { className: "squats", shortLabel: "S", value: workout.squats },
      { className: "pullups", shortLabel: "PU", value: workout.pullUps },
    ].forEach((metric) => {
      const item = document.createElement("div");
      item.className = "workout-session-bar";

      const fill = document.createElement("div");
      fill.className = `workout-session-bar__fill ${metric.className}`;
      fill.style.height = `${Math.max(8, (metric.value / peak) * 100)}%`;

      const value = document.createElement("b");
      value.textContent = String(metric.value);

      const label = document.createElement("span");
      label.textContent = metric.shortLabel;

      item.append(fill, value, label);
      bars.appendChild(item);
    });

    const dateLabel = document.createElement("strong");
    dateLabel.textContent = formatShortDate(workout.date);

    group.append(bars, dateLabel);
    elements.workoutRepsChart.appendChild(group);
  });
}

function renderWorkoutDurationChart() {
  const recentWorkouts = getSortedWorkouts().slice(0, 6).reverse();
  elements.workoutDurationChart.innerHTML = "";

  if (recentWorkouts.length === 0) {
    elements.workoutDurationChart.innerHTML = `
      <div class="empty-state">
        <div>
          <strong>No duration trend yet.</strong>
          <p class="muted-text">Workout duration bars appear here once sessions are saved.</p>
        </div>
      </div>
    `;
    return;
  }

  const peak = Math.max(...recentWorkouts.map((workout) => workout.duration), 1);

  recentWorkouts.forEach((workout) => {
    const wrapper = document.createElement("div");
    wrapper.className = "weekly-bar";

    const track = document.createElement("div");
    track.className = "weekly-bar__track";

    const fill = document.createElement("div");
    fill.className = "weekly-bar__fill";
    fill.style.height = `${Math.max(8, (workout.duration / peak) * 100)}%`;

    const value = document.createElement("strong");
    value.textContent = `${workout.duration}m`;

    const label = document.createElement("span");
    label.textContent = formatShortDate(workout.date);

    track.appendChild(fill);
    wrapper.append(track, value, label);
    elements.workoutDurationChart.appendChild(wrapper);
  });
}

function renderWeeklyChart() {
  const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    return date;
  });

  const counts = lastSevenDays.map((date) => {
    const key = getLocalDateKey(date);
    return appState.tasks.filter((task) => task.completedAt && getLocalDateKey(new Date(task.completedAt)) === key).length;
  });

  const peak = Math.max(...counts, 1);
  elements.weeklyChart.innerHTML = "";

  lastSevenDays.forEach((date, index) => {
    const wrapper = document.createElement("div");
    wrapper.className = "weekly-bar";

    const track = document.createElement("div");
    track.className = "weekly-bar__track";

    const fill = document.createElement("div");
    fill.className = "weekly-bar__fill";
    fill.style.height = `${Math.max(8, (counts[index] / peak) * 100)}%`;

    const value = document.createElement("strong");
    value.textContent = String(counts[index]);

    const label = document.createElement("span");
    label.textContent = date.toLocaleDateString(undefined, { weekday: "short" });

    track.appendChild(fill);
    wrapper.append(track, value, label);
    elements.weeklyChart.appendChild(wrapper);
  });
}

function renderCategoryChart() {
  const totalsByCategory = appState.tasks.reduce((accumulator, task) => {
    accumulator[task.category] = (accumulator[task.category] || 0) + task.focusMinutes;
    return accumulator;
  }, {});

  const categoryEntries = Object.entries(totalsByCategory).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const peak = categoryEntries[0]?.[1] ?? 1;
  elements.categoryChart.innerHTML = "";

  if (categoryEntries.length === 0) {
    elements.categoryChart.innerHTML = `
      <div class="empty-state">
        <div>
          <strong>No category data yet.</strong>
          <p class="muted-text">When you add tasks with categories, your focus split appears here.</p>
        </div>
      </div>
    `;
    return;
  }

  categoryEntries.forEach(([category, minutes]) => {
    const row = document.createElement("div");
    row.className = "category-row";

    row.innerHTML = `
      <div class="category-row__header">
        <strong>${escapeHtml(category)}</strong>
        <span>${minutes} min</span>
      </div>
      <div class="category-row__track">
        <div class="category-row__fill" style="width:${Math.max(10, (minutes / peak) * 100)}%"></div>
      </div>
    `;

    elements.categoryChart.appendChild(row);
  });
}

function renderStatusDistribution() {
  const counts = {
    planned: appState.tasks.filter((task) => task.status === "planned").length,
    "in-progress": appState.tasks.filter((task) => task.status === "in-progress").length,
    done: appState.tasks.filter((task) => task.status === "done").length,
  };

  const total = Math.max(1, Object.values(counts).reduce((sum, count) => sum + count, 0));
  let rotation = 0;
  const segments = Object.entries(counts).map(([status, count]) => {
    const degrees = (count / total) * 360;
    const segment = `${STATUS_META[status].color} ${rotation}deg ${rotation + degrees}deg`;
    rotation += degrees;
    return segment;
  });

  elements.statusRing.style.background = `
    radial-gradient(circle at center, rgba(255, 248, 238, 1) 0 47%, transparent 48%),
    conic-gradient(${segments.join(", ")})
  `;

  elements.statusLegend.innerHTML = "";
  Object.entries(counts).forEach(([status, count]) => {
    const item = document.createElement("div");
    item.className = "status-legend__item";
    item.innerHTML = `
      <div class="status-legend__label">
        <span class="status-legend__swatch" style="background:${STATUS_META[status].color}"></span>
        <span>${STATUS_META[status].label}</span>
      </div>
      <strong>${count}</strong>
    `;
    elements.statusLegend.appendChild(item);
  });
}

function renderInsights() {
  const insights = [];
  const overdueCount = appState.tasks.filter(isOverdue).length;
  const highPriorityPending = appState.tasks.filter((task) => task.priority === "high" && task.status !== "done").length;
  const completionRate = appState.tasks.length === 0 ? 0 : Math.round((appState.tasks.filter((task) => task.status === "done").length / appState.tasks.length) * 100);

  if (completionRate >= 70) {
    insights.push("You are converting a strong share of tasks into completions. Keep protecting your focus blocks.");
  } else if (appState.tasks.length > 0) {
    insights.push("Your board suggests execution is lagging capture. Narrow tomorrow to fewer, higher-value tasks.");
  } else {
    insights.push("Start by adding 3 to 5 realistic tasks. Small clarity beats a perfect plan.");
  }

  if (overdueCount > 0) {
    insights.push(`You have ${overdueCount} overdue task${overdueCount > 1 ? "s" : ""}. Re-scope or reschedule them before adding new commitments.`);
  } else {
    insights.push("No overdue load right now. Your schedule looks controllable.");
  }

  if (highPriorityPending > 0) {
    insights.push(`There ${highPriorityPending === 1 ? "is" : "are"} ${highPriorityPending} high-priority task${highPriorityPending > 1 ? "s" : ""} still open. Put the hardest one first.`);
  }

  if (appState.reflection.improve.trim()) {
    insights.push(`Improvement target: ${appState.reflection.improve.trim()}`);
  } else {
    insights.push("Use the reflection box to turn today's friction into one concrete next-step improvement.");
  }

  elements.insightList.innerHTML = insights.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
}

function updateTask(taskId, patch) {
  appState.tasks = appState.tasks.map((task) => {
    if (task.id !== taskId) {
      return task;
    }

    const nextTask = { ...task, ...patch };
    if (nextTask.status !== "done") {
      nextTask.completedAt = null;
    }

    return nextTask;
  });

  persistTasks();
  renderApp();
}

function getFilteredTasks() {
  if (appState.filter === "all") {
    return appState.tasks;
  }

  if (appState.filter === "overdue") {
    return appState.tasks.filter(isOverdue);
  }

  return appState.tasks.filter((task) => task.status === appState.filter);
}

function syncFilterChips() {
  elements.filterButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.filter === appState.filter);
  });
}

function saveReflectionDraft() {
  appState.reflection = {
    strength: elements.reflectionStrength.value,
    setback: elements.reflectionSetback.value,
    improve: elements.reflectionImprove.value,
    updatedAt: new Date().toISOString(),
  };

  persistReflection();
  updateReflectionStamp();
  renderInsights();
  renderSummary();
}

function saveReflection() {
  saveReflectionDraft();
  elements.reflectionStamp.textContent = `Saved ${formatDateTime(appState.reflection.updatedAt)}`;
}

function hydrateReflection() {
  elements.reflectionStrength.value = appState.reflection.strength;
  elements.reflectionSetback.value = appState.reflection.setback;
  elements.reflectionImprove.value = appState.reflection.improve;
  updateReflectionStamp();
}

function updateReflectionStamp() {
  elements.reflectionStamp.textContent = appState.reflection.updatedAt
    ? `Updated ${formatDateTime(appState.reflection.updatedAt)}`
    : "Not saved yet";
}

function calculateReflectionScore() {
  const fields = [appState.reflection.strength, appState.reflection.setback, appState.reflection.improve];
  const filled = fields.filter((field) => field.trim().length >= 12).length;
  return Math.round((filled / fields.length) * 100);
}

function getProductivityMessage(score, overdueCount, completionRate) {
  if (score >= 80) {
    return "Strong day. You're finishing work and reflecting with enough honesty to keep improving.";
  }

  if (score >= 55) {
    return overdueCount > 0
      ? "Good momentum, but overdue tasks are diluting it. Clear those first."
      : "You have healthy momentum. Tightening execution could move this into a great week.";
  }

  if (completionRate === 0 && appState.tasks.length > 0) {
    return "Your system is capturing work, but it needs more closure. Finish one meaningful task next.";
  }

  return "This dashboard is ready. Add tasks, update statuses, and use reflection to see your real patterns.";
}

function loadTasks() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEYS.tasks);
    if (!stored) {
      return [];
    }

    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadWorkouts() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEYS.workouts);
    if (!stored) {
      return [];
    }

    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadReflection() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEYS.reflection);
    if (!stored) {
      return emptyReflection();
    }

    return { ...emptyReflection(), ...JSON.parse(stored) };
  } catch {
    return emptyReflection();
  }
}

function loadUiState() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEYS.ui);
    if (!stored) {
      return {};
    }

    return JSON.parse(stored);
  } catch {
    return {};
  }
}

function persistTasks() {
  window.localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(appState.tasks));
}

function persistWorkouts() {
  window.localStorage.setItem(STORAGE_KEYS.workouts, JSON.stringify(appState.workouts));
}

function persistReflection() {
  window.localStorage.setItem(STORAGE_KEYS.reflection, JSON.stringify(appState.reflection));
}

function persistUiState() {
  window.localStorage.setItem(STORAGE_KEYS.ui, JSON.stringify({ filter: appState.filter }));
}

function emptyReflection() {
  return {
    strength: "",
    setback: "",
    improve: "",
    updatedAt: "",
  };
}

function isOverdue(task) {
  if (!task.dueDate || task.status === "done") {
    return false;
  }

  return task.dueDate < getLocalDateKey();
}

function sortTasks(a, b) {
  const aOverdue = Number(isOverdue(a));
  const bOverdue = Number(isOverdue(b));

  if (aOverdue !== bOverdue) {
    return bOverdue - aOverdue;
  }

  if (a.status !== b.status) {
    const statusOrder = { "in-progress": 0, planned: 1, done: 2 };
    return statusOrder[a.status] - statusOrder[b.status];
  }

  if (a.priority !== b.priority) {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    return priorityOrder[a.priority] - priorityOrder[b.priority];
  }

  return (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31");
}

function offsetDate(days, includeTime = false) {
  const date = new Date();
  date.setDate(date.getDate() + days);

  if (includeTime) {
    return date.toISOString();
  }

  return getLocalDateKey(date);
}

function getLocalDateKey(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function setWorkoutFormDefaults() {
  elements.workoutDate.value = getLocalDateKey();
}

function resetWorkoutForm() {
  elements.workoutForm.reset();
  elements.workoutDate.value = getLocalDateKey();
  document.querySelector("#workoutPushups").value = 0;
  document.querySelector("#workoutSquats").value = 0;
  document.querySelector("#workoutPullUps").value = 0;
  document.querySelector("#workoutDuration").value = 30;
}

function getSortedWorkouts() {
  return appState.workouts
    .slice()
    .sort((a, b) => {
      const dateCompare = b.date.localeCompare(a.date);
      if (dateCompare !== 0) {
        return dateCompare;
      }

      return (b.createdAt || "").localeCompare(a.createdAt || "");
    });
}

function getWorkoutTotalReps(workout) {
  return workout.pushups + workout.squats + workout.pullUps;
}

function formatShortDate(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatDate(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDateTime(value) {
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function normalizeText(value) {
  if (!value) {
    return value;
  }

  return value.charAt(0).toUpperCase() + value.slice(1);
}

function registerServiceWorker() {
  const isHttp = window.location.protocol === "https:" || window.location.protocol === "http:";

  if (!isHttp || !("serviceWorker" in navigator)) {
    return;
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // Ignore registration failures in environments without service-worker support.
    });
  });
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
