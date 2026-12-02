/* Limited automatic website events. No SDK, autocapture or persistent visitor ID. */
(() => {
  "use strict";
  // Public write-only project token, not a personal/secret API key.
  const projectToken = "phc_BkqqazgW6skn6z5LFTBoNt5Lg9ViavWXEzfFhnPu6ABy";
  const endpoint = "https://eu.i.posthog.com/i/v0/e/";
  const optOutKey = "focus-timer-analytics-opt-out-v1";
  const legacyConsentKey = "focus-timer-analytics-consent-v1";
  if (!document.getElementById("workday-demo")) return;
  const stateEvents = new Map([
    ["menu", ["website_demo_started"]],
    ["setup", ["website_demo_setup_viewed"]],
    ["focus", ["website_demo_focus_started"]],
    ["movement", ["website_demo_break_reached", "website_demo_movement_viewed"]],
    ["break", ["website_demo_break_reached"]],
    ["complete", ["website_demo_completed"]],
  ]);
  const actions = new Set(["try_demo", "replay", "session_cancelled", "notification_dismissed",
    "movement_toggled", "another_suggestion", "next_target", "movement_dismissed",
    "target_editor_opened", "target_changed", "target_reset"]);
  const permittedEvents = new Set(["$pageview", "website_app_store_clicked", "website_demo_action",
    ...Array.from(stateEvents.values()).flat()]);
  const seen = new Set();
  const pending = new Set();
  let visitID = null;
  function browserOptOut() {
    return navigator.globalPrivacyControl === true ||
      [navigator.doNotTrack, window.doNotTrack].some((value) => value === "1" || value === "yes");
  }
  function savedOptOut() {
    try {
      const preference = localStorage.getItem(optOutKey);
      if (preference === "true" || preference === "false") return preference === "true";
      // Do not override a still-valid explicit decline from the old banner.
      const legacy = JSON.parse(localStorage.getItem(legacyConsentKey));
      return legacy?.choice === "denied" && Number.isFinite(legacy.expires) && legacy.expires > Date.now();
    } catch { return false; /* No persistent state is required for measurement. */ }
  }
  let disabled = browserOptOut() || savedOptOut();

  const campaignValues = {
    utm_source: new Set(["reddit", "google", "newsletter", "linkedin"]),
    utm_medium: new Set(["cpc", "social", "email", "referral"]),
    utm_campaign: new Set(["launch", "movement-breaks", "mac-focus", "beta"]),
  };
  function campaignProperties() {
    const params = new URLSearchParams(window.location.search);
    const properties = {};
    for (const [key, allowed] of Object.entries(campaignValues)) {
      const value = params.get(key)?.toLowerCase();
      if (value) properties[key] = allowed.has(value) ? value : "other";
    }
    // Raw referrer URLs/domains can contain private workspaces. Only classify them.
    let source = "direct";
    try {
      if (document.referrer) {
        const host = new URL(document.referrer).hostname;
        source = /(^|\.)reddit\.com$/.test(host) ? "reddit" :
          /(^|\.)google\.[a-z.]+$/.test(host) ? "google" : "other";
      }
    } catch { source = "other"; }
    properties.referral_source = source;
    return properties;
  }
  function capture(event, action) {
    if (disabled || browserOptOut() || !permittedEvents.has(event)) return;
    if (event === "website_demo_action" && !actions.has(action)) return;
    const key = event === "website_demo_action" ? `${event}:${action}` : event;
    if (seen.has(key)) return;
    // Fail closed without secure randomness. Never fingerprint.
    if (!visitID) {
      if (typeof window.crypto?.randomUUID !== "function") return;
      visitID = window.crypto.randomUUID();
    }
    seen.add(key);
    const controller = new AbortController();
    pending.add(controller);
    const properties = {
      $process_person_profile: false,
      $geoip_disable: true,
      $ip: null,
      $current_url: "https://ebisbe.github.io/focus-timer-site/",
      page: "home",
      analytics_version: "automatic-v2",
      environment: window.location.hostname === "ebisbe.github.io" ? "production" : "preview",
      ...campaignProperties(),
    };
    if (event === "website_demo_action") properties.demo_action = action;
    // No queue, retries or backfill. Failure must not affect the demo.
    try {
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        keepalive: true,
        signal: controller.signal,
        body: JSON.stringify({ api_key: projectToken, event, distinct_id: visitID, timestamp: new Date().toISOString(), properties }),
      }).catch(() => {}).finally(() => pending.delete(controller));
    } catch { pending.delete(controller); }
  }
  function updateControls() {
    document.querySelectorAll("[data-analytics-toggle]").forEach((button) => {
      button.hidden = false;
      button.disabled = browserOptOut();
      button.textContent = browserOptOut() ? "Website analytics off (browser privacy setting)" :
        disabled ? "Turn on website analytics" : "Turn off website analytics";
    });
  }
  function setDisabled(value, persist = true) {
    const previous = disabled;
    disabled = browserOptOut() || value;
    if (disabled) {
      pending.forEach((controller) => controller.abort());
      pending.clear();
      visitID = null;
      seen.clear();
    }
    if (persist && !browserOptOut()) {
      try {
        localStorage.setItem(optOutKey, String(disabled));
      } catch { /* The current page still respects the choice. */ }
    }
    updateControls();
    document.getElementById("analytics-status").textContent = disabled ?
      "Website analytics are off. No further analytics will be sent." : "Limited website analytics are on.";
    if (!disabled && previous) capture("$pageview");
  }
  document.querySelectorAll("[data-analytics-toggle]").forEach((button) => {
    button.addEventListener("click", () => setDisabled(!disabled));
  });
  window.addEventListener("storage", (event) => {
    if (![optOutKey, legacyConsentKey, null].includes(event.key)) return;
    setDisabled(savedOptOut(), false);
  });
  window.addEventListener("focus-website-demo", (event) => {
    // Only fixed states/actions, never demo input, target values or DOM contents.
    for (const name of stateEvents.get(event.detail?.state) || []) capture(name);
    if (actions.has(event.detail?.action)) capture("website_demo_action", event.detail.action);
  });
  function captureStoreClick(event) {
    const link = event.target.closest?.("a[href]");
    if (link?.href === "https://apps.apple.com/app/id6819719002") capture("website_app_store_clicked");
  }
  document.addEventListener("click", captureStoreClick);
  document.addEventListener("auxclick", (event) => {
    if (event.button === 1) captureStoreClick(event);
  });
  updateControls();
  capture("$pageview");
})();
