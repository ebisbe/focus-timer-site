/* A local product tour. Analytics receive only fixed states and action names. */
(() => {
  "use strict";

  const demo = document.getElementById("workday-demo");
  if (!demo) return;

  const get = (id) => document.getElementById(id);
  const menuTimer = get("menu-timer");
  const countdown = get("menu-countdown");
  const nextButton = get("demo-next");
  const instruction = get("demo-instruction");
  const illustration = get("movement-illustration");
  const panels = {
    idle: get("idle-hint"),
    menu: get("timer-menu"),
    setup: get("session-panel"),
    focus: get("focus-panel"),
    movement: get("movement-panel"),
    complete: get("complete-panel"),
  };
  const states = {
    idle: { step: 1, message: "Start with the little timer in the menu bar.", action: "Open the timer", next: "menu", focus: "menu-timer" },
    menu: { step: 1, message: "Choose Start Focus Session. Other menu commands are shown for reference in this short tour.", action: "Start a session", next: "setup", focus: "open-session" },
    setup: { step: 2, message: "The app’s session window: name your session, enter minutes, then click OK. Exercise selection is preset for this tour.", action: "Start focus session", next: "focus", focus: "session-name" },
    focus: { step: 2, message: "* No need to wait: “Skip ahead to your break” previews an example break for this website demo only. It is not part of the Mac app and does not shorten a real focus session. The sample stays visible until you skip or dismiss it.", action: "Skip ahead to your break", next: "movement", focus: "notification-skip" },
    movement: { step: 3, message: "The app’s break window: try Another suggestion within Desk Breaks, then Next target to explore Yoga. Media is illustrated.", action: "Finish website tour", next: "complete", focus: "movement-heading" },
    break: { step: 3, message: "The movement window is closed. Your normal break timer continues in the menu bar, just as in the app.", action: "Finish website tour", next: "complete", focus: "demo-next" },
    complete: { step: 3, message: "End of the website tour, not a completed workout. Nothing was saved or installed.", action: "Replay the demo", next: "idle", focus: "demo-download" },
  };
  let state = "idle";
  let timer = null;
  let sessionStarted = 0;
  let duration = 25;
  let movementID = "seated-shoulder-roll";
  let rotationIndex = 0;
  let breakStarted = 0;
  let planningSeconds = 300;
  const lastSuggestions = new Map();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  function trackAction(action) {
    window.dispatchEvent(new CustomEvent("focus-website-demo", { detail: { action } }));
  }

  const movements = [
    {
      id: "seated-shoulder-roll",
      title: "Seated shoulder rolls",
      difficulty: "Beginner",
      unit: "reps", secondsPerRep: 4, setupSeconds: 5,
      figure: "seated-figure",
      category: "Mobility · Shoulders, Back",
      reason: "Small seated shoulder movement without overhead reach or loading.",
      description: "Take a seated movement break with a small, comfortable shoulder roll.",
      setup: "Stable chair, arms relaxed.",
      easier: "Make a small shoulder circle without a large shrug.",
      caution: "Do not force the shoulders upward or continue through neck pain.",
      illustration: "Illustration of a seated person with relaxed arms",
    },
    {
      id: "standing-heel-raise",
      title: "Standing calf raise",
      difficulty: "Beginner",
      unit: "reps", secondsPerRep: 4, setupSeconds: 5,
      figure: "standing-figure",
      category: "Strength · Legs",
      reason: "Bilateral unweighted heel lift from the floor; no step edge or single-leg variation.",
      description: "Prefer to stand? Explore a different movement from the free Desk Breaks collection.",
      setup: "Stand on flat non-slip floor; optional fixed support nearby is an easier variation, not shown.",
      easier: "Lightly hold fixed support and use a smaller lift; support is not shown in this illustration.",
      caution: "Do not use a step edge or lose your balance trying to rise higher.",
      illustration: "Illustration of a standing person",
    },
    {
      id: "floor-cat-cow",
      title: "Floor cat-cow",
      difficulty: "Beginner",
      unit: "reps", secondsPerRep: 6, setupSeconds: 15,
      figure: "cat-cow-figure",
      category: "Mobility · Back",
      reason: "Four-point floor support and gentle spinal movement; requires comfortable wrist/knee support.",
      description: "A floor-based option from the Yoga collection. Choose it only when your space and wrist and knee support are suitable.",
      setup: "Hands-and-knees on a padded, non-slip floor.",
      easier: "Choose seated cat-cow if wrist or knee support is uncomfortable.",
      caution: "Do not force a deep back or neck arch.",
      illustration: "Website illustration of a person on hands and knees, not instructional footage",
    },
    {
      id: "chair-pose-hold",
      title: "Chair pose",
      difficulty: "Intermediate",
      unit: "seconds", setupSeconds: 10,
      figure: "chair-pose-figure",
      category: "Yoga · Legs, Shoulders",
      reason: "Demonstration combines a sustained unsupported knee bend with overhead arms, beyond a supported desk mini squat.",
      description: "A standing Yoga hold, not a seated desk break. Its optional target uses hold duration and repeats rather than repetitions.",
      setup: "Clear standing area; no actual chair is used.",
      easier: "Use a smaller knee bend or choose the supported mini squat instead.",
      caution: "Do not force deep knee flexion or keep holding after control changes.",
      illustration: "Website illustration of chair pose with bent knees and raised arms, not instructional footage",
    },
  ];
  const movementByID = new Map(movements.map((movement) => [movement.id, movement]));
  const rotations = [
    { id: "desk", title: "Desk Breaks", movementIDs: ["seated-shoulder-roll", "standing-heel-raise"] },
    { id: "yoga", title: "Yoga", movementIDs: ["floor-cat-cow", "chair-pose-hold"] },
  ];
  const targets = new Map(movements.map((movement) => [movement.id, defaultTarget(movement)]));

  function defaultTarget(movement) {
    // The user's amount preset and a movement's difficulty are independent.
    return { sets: 2, amount: movement.unit === "seconds" ? 15 : 8, rest: 30 };
  }

  function updateRotationPointer(nextIndex) {
    demo.querySelectorAll("[data-rotation-target]").forEach((row) => {
      row.classList.toggle("is-next", row.dataset.rotationTarget === rotations[nextIndex].id);
    });
  }

  function showMovement() {
    const movement = movementByID.get(movementID);
    const target = targets.get(movementID);
    const holding = movement.unit === "seconds";
    demo.dataset.movement = movementID;
    demo.dataset.target = rotations[rotationIndex].id;
    get("movement-target-name").textContent = rotations[rotationIndex].title;
    get("movement-heading").textContent = movement.title;
    get("movement-difficulty").textContent = movement.difficulty;
    get("movement-category").textContent = movement.category;
    get("movement-reason").textContent = movement.reason;
    get("movement-description").textContent = movement.description;
    get("movement-setup").textContent = movement.setup;
    get("movement-easier").textContent = movement.easier;
    get("movement-caution").textContent = movement.caution;
    get("illustration-title").textContent = movement.illustration;
    illustration.querySelectorAll("[data-movement-figure]").forEach((figure) => {
      figure.toggleAttribute("hidden", figure.id !== movement.figure);
    });
    get("target-sets-label").textContent = holding ? "Repeats" : "Sets";
    get("target-amount-label").textContent = holding ? "Hold duration" : "Repetitions per set";
    get("target-amount-unit").textContent = movement.unit;
    get("target-rest-label").textContent = holding ? "Rest between repeats" : "Rest between sets";
    get("target-amount").max = holding ? "3600" : "999";
    get("target-sets").value = target.sets;
    get("target-amount").value = target.amount;
    get("target-rest-seconds").value = target.rest;
    get("target-editor").open = false;
    get("movement-scroll").scrollTop = 0;
    updateRotationPointer((rotationIndex + 1) % rotations.length);
    updateTarget();
  }

  function updateTarget() {
    const inputs = [get("target-sets"), get("target-amount"), get("target-rest-seconds")];
    if (!inputs.every((input) => input.checkValidity())) return;
    const movement = movementByID.get(movementID);
    const holding = movement.unit === "seconds";
    const [sets, amount, rest] = inputs.map((input) => Number(input.value));
    targets.set(movementID, { sets, amount, rest });
    // Mirrors MovementWorkoutPlan for these total-scope catalog examples.
    // Hold seconds, movement-specific rep times, setup and full rests are preserved.
    const secondsPerSet = amount * (holding ? 1 : movement.secondsPerRep) + movement.setupSeconds;
    const fittingSets = Math.max(0, Math.min(sets, Math.floor((planningSeconds + rest) / (secondsPerSet + rest))));
    const amountLabel = `${amount} ${amount === 1 ? (holding ? "second" : "rep") : movement.unit}`;
    const label = (count) => holding ? `Hold for ${amountLabel} · ${count} ${count === 1 ? "time" : "times"} total` : `${count} ${count === 1 ? "set" : "sets"} of ${amountLabel}`;
    get("target-summary").textContent = fittingSets === sets ? `Your target: ${label(sets)}` : fittingSets === 0 ? "Skip this movement for this break" : `For this break: ${label(fittingSets)}`;
    const noun = holding ? "repeat" : "set";
    get("target-rest").textContent = `Rest at least ${rest} seconds between ${noun}s.`;
    const fitNote = get("target-fit-note");
    fitNote.hidden = fittingSets === sets;
    fitNote.textContent = fittingSets === 0 ? `Not enough time for a full ${noun}. Skip this movement or choose a shorter target; don’t rush.` : `Saved target: ${label(sets)}. Do fewer ${noun}s, not shorter rests.`;
    const total = fittingSets * secondsPerSet + Math.max(0, fittingSets - 1) * rest;
    const estimate = total < 60 ? `${total} sec` : `${Math.floor(total / 60)} min${total % 60 ? ` ${total % 60} sec` : ""}`;
    get("target-estimate").hidden = fittingSets === 0;
    get("target-estimate").textContent = `Estimated total: ~${estimate}, including rest.`;
    const defaults = defaultTarget(movement);
    get("reset-target").disabled = sets === defaults.sets && amount === defaults.amount && rest === defaults.rest;
  }

  function breakSeconds() {
    return Math.max(0, 300 - Math.floor((Date.now() - breakStarted) / 1000));
  }

  function updateBreakCountdown() {
    const seconds = breakSeconds();
    const label = `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, "0")}`;
    countdown.textContent = label;
    get("break-remaining").textContent = label;
    if (seconds === 0) {
      window.clearInterval(timer);
      timer = null;
    }
  }

  function updateMovementToggle() {
    const enabled = get("movement-enabled").checked;
    get("movement-rotation").hidden = !enabled;
    get("movement-off-message").hidden = enabled;
  }

  function updateCountdown() {
    const seconds = Math.max(0, duration * 60 - Math.floor((Date.now() - sessionStarted) / 1000));
    countdown.textContent = `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
    if (seconds === 0) {
      window.clearInterval(timer);
      timer = null;
    }
  }

  function dismissNotification(moveFocus = false) {
    if (state !== "focus") return;
    trackAction("notification_dismissed");
    panels.focus.hidden = true;
    instruction.textContent = "* No need to wait: use the shortcut here to preview an example break for this website demo only. It is not part of the Mac app and does not shorten a real focus session.";
    if (moveFocus) nextButton.focus({ preventScroll: true });
  }

  function skipToBreak() {
    if (state !== "focus") return;
    render(get("movement-enabled").checked ? "movement" : "break");
  }

  function render(nextState, moveFocus = true) {
    if (state === "movement" && nextState === "break") trackAction("movement_dismissed");
    state = nextState;
    window.dispatchEvent(new CustomEvent("focus-website-demo", { detail: { state } }));
    const current = states[state];
    window.clearInterval(timer);
    timer = null;
    demo.dataset.state = state;
    get("demo-skip-note").classList.remove("is-highlighted");
    Object.entries(panels).forEach(([name, panel]) => { panel.hidden = name !== state; });
    menuTimer.setAttribute("aria-expanded", String(state === "menu"));
    menuTimer.disabled = !["idle", "menu"].includes(state);
    countdown.hidden = !["focus", "movement", "break"].includes(state);
    get("menu-state-icon").src = ["movement", "break"].includes(state) ? "assets/menu-break.png" : "assets/menu-focus.png";
    get("demo-instruction").textContent = current.message;
    nextButton.replaceChildren(document.createTextNode(`${current.action} →`));
    demo.querySelectorAll("[data-step]").forEach((step) => {
      const number = Number(step.dataset.step);
      if (number === current.step) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
      step.classList.toggle("is-done", number < current.step || state === "complete");
    });
    if (state === "focus") {
      duration = Number(get("session-duration").value);
      get("focus-task").textContent = get("session-name").value.trim() || "A little time to focus";
      sessionStarted = Date.now();
      updateCountdown();
      timer = window.setInterval(updateCountdown, 1000);
    }
    if (["movement", "break"].includes(state)) {
      if (!breakStarted) breakStarted = Date.now();
      updateBreakCountdown();
      timer = window.setInterval(updateBreakCountdown, 1000);
      if (state === "movement") {
        planningSeconds = breakSeconds();
        lastSuggestions.set(rotations[rotationIndex].id, movementID);
        showMovement();
      }
    }
    if (state === "idle") {
      rotationIndex = 0;
      movementID = rotations[0].movementIDs[0];
      lastSuggestions.clear();
      updateRotationPointer(0);
      breakStarted = 0;
      movements.forEach((movement) => targets.set(movement.id, defaultTarget(movement)));
      delete demo.dataset.target;
      delete demo.dataset.movement;
      get("session-form").reset();
      updateMovementToggle();
      countdown.textContent = "25:00";
      get("focus-task").textContent = "The rest can wait a moment.";
    }
    if (moveFocus) {
      // Move focus out of a panel before the visitor continues the guided tour.
      get(current.focus).focus({ preventScroll: true });
      // Advancing from the controls below must not leave the new panel offscreen.
      demo.scrollIntoView({ behavior: "instant", block: "nearest" });
    }
  }

  menuTimer.addEventListener("click", () => render(state === "menu" ? "idle" : "menu"));
  get("open-session").addEventListener("click", () => render("setup"));
  get("session-form").addEventListener("submit", (event) => {
    event.preventDefault();
    render("focus");
  });
  get("cancel-session").addEventListener("click", () => { trackAction("session_cancelled"); render("idle"); });
  get("dismiss-notification").addEventListener("click", () => dismissNotification(true));
  get("notification-skip").addEventListener("click", skipToBreak);
  get("notification-note-highlight").addEventListener("click", () => {
    get("demo-skip-note").classList.add("is-highlighted");
  });
  get("movement-enabled").addEventListener("change", () => { trackAction("movement_toggled"); updateMovementToggle(); });
  nextButton.addEventListener("click", () => {
    if (state === "setup") get("session-form").requestSubmit();
    else if (state === "focus") skipToBreak();
    else {
      if (state === "complete") trackAction("replay");
      render(states[state].next);
    }
  });
  get("reset-demo").addEventListener("click", () => { trackAction("replay"); render("idle"); });
  get("replay-demo").addEventListener("click", () => { trackAction("replay"); render("idle"); });
  function anotherMovement() {
    if (state !== "movement" || breakSeconds() === 0) return;
    trackAction("another_suggestion");
    const rotation = rotations[rotationIndex];
    planningSeconds = breakSeconds();
    const index = rotation.movementIDs.indexOf(movementID);
    movementID = rotation.movementIDs[(index + 1) % rotation.movementIDs.length];
    lastSuggestions.set(rotation.id, movementID);
    showMovement();
    instruction.textContent = `${rotation.title}: ${movementByID.get(movementID).title}. Another suggestion stays in this target; Next target advances the rotation.`;
  }
  get("another-movement").addEventListener("click", anotherMovement);
  get("next-target").addEventListener("click", () => {
    if (state !== "movement" || breakSeconds() === 0) return;
    trackAction("next_target");
    rotationIndex = (rotationIndex + 1) % rotations.length;
    const rotation = rotations[rotationIndex];
    const previous = rotation.movementIDs.indexOf(lastSuggestions.get(rotation.id));
    movementID = rotation.movementIDs[(previous + 1) % rotation.movementIDs.length];
    lastSuggestions.set(rotation.id, movementID);
    planningSeconds = breakSeconds();
    showMovement();
    instruction.textContent = `Now ${rotation.title}: ${movementByID.get(movementID).title}. Try Another suggestion here, or Next target to continue the rotation.`;
  });
  get("dismiss-movement").addEventListener("click", () => render("break"));
  get("close-movement").addEventListener("click", () => render("break"));
  get("target-editor").addEventListener("toggle", () => {
    if (state === "movement" && get("target-editor").open) trackAction("target_editor_opened");
  });
  ["target-sets", "target-amount", "target-rest-seconds"].forEach((id) => get(id).addEventListener("input", () => {
    updateTarget();
    if (state === "movement") trackAction("target_changed");
  }));
  get("reset-target").addEventListener("click", () => {
    trackAction("target_reset");
    const defaults = defaultTarget(movementByID.get(movementID));
    targets.set(movementID, defaults);
    get("target-sets").value = defaults.sets;
    get("target-amount").value = defaults.amount;
    get("target-rest-seconds").value = defaults.rest;
    updateTarget();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    if (state === "focus") updateCountdown();
    else if (["movement", "break"].includes(state)) updateBreakCountdown();
  });
  demo.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (["menu", "setup"].includes(state)) {
      if (state === "setup") trackAction("session_cancelled");
      render("idle");
    }
    else if (state === "movement") render("break");
  });
  document.querySelectorAll("[data-try-demo]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      trackAction("try_demo");
      render("idle", false);
      get("interactive-demo").scrollIntoView({ behavior: reducedMotion.matches ? "instant" : "smooth", block: "start" });
      menuTimer.focus({ preventScroll: true });
    });
  });

  render("idle", false);
  demo.hidden = false;
})();
