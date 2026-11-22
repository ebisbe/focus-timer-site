/* Explicit, consent-gated PostHog events. No SDK, autocapture or persistent visitor ID. */
(() => {
  "use strict";
  // Public write-only project token, not a personal/secret API key.
  const projectToken = "phc_BkqqazgW6skn6z5LFTBoNt5Lg9ViavWXEzfFhnPu6ABy";
  const endpoint = "https://eu.i.posthog.com/i/v0/e/";
  const consentKey = "focus-timer-analytics-consent-v1";
  const panel = document.getElementById("analytics-preferences");
  if (!panel) return;
  const permittedEvents = new Set(["$pageview", "website_demo_started", "website_demo_movement_viewed", "website_app_store_clicked"]);
  const seen = new Set();
  const pending = new Set();
  let visitID = null;
  let consent = null;
  try {
    const saved = JSON.parse(localStorage.getItem(consentKey));
    if (["granted", "denied"].includes(saved?.choice) &&
        Number.isFinite(saved.expires) && saved.expires > Date.now()) consent = saved.choice;
  } catch { /* If storage is unavailable, consent lasts only for this page. */ }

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
  function capture(event) {
    if (consent !== "granted" || !permittedEvents.has(event) || seen.has(event)) return;
    // Fail closed without secure randomness. Never fingerprint.
    if (!visitID) {
      if (typeof window.crypto?.randomUUID !== "function") return;
      visitID = window.crypto.randomUUID();
    }
    seen.add(event);
    const controller = new AbortController();
    pending.add(controller);
    const properties = {
      $process_person_profile: false,
      $geoip_disable: true,
      $ip: null,
      $current_url: "https://ebisbe.github.io/focus-timer-site/",
      page: "home",
      environment: window.location.hostname === "ebisbe.github.io" ? "production" : "preview",
      ...campaignProperties(),
    };
    // No queue, retries or pre-consent backfill. Failure must not affect the demo.
    try {
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        keepalive: true,
        signal: controller.signal,
        body: JSON.stringify({ api_key: projectToken, event, distinct_id: visitID, properties }),
      }).catch(() => {}).finally(() => pending.delete(controller));
    } catch { pending.delete(controller); }
  }
  function showPreferences(moveFocus = false) {
    panel.hidden = false;
    document.getElementById("analytics-choice").textContent = consent === "granted" ? "Current choice: analytics allowed." :
      consent === "denied" ? "Current choice: analytics declined." : "Analytics are off until you allow them.";
    if (moveFocus) document.getElementById("analytics-heading").focus({ preventScroll: true });
  }
  function choose(choice, persist = true) {
    const previous = consent;
    consent = choice;
    if (choice !== "granted") {
      pending.forEach((controller) => controller.abort());
      pending.clear();
      visitID = null;
      seen.clear();
    }
    if (persist) {
      try {
        localStorage.setItem(consentKey, JSON.stringify({ choice, expires: Date.now() + 180 * 86400000 }));
      } catch { /* The current page still respects the choice. */ }
    }
    panel.hidden = true;
    if (persist) document.querySelector("[data-analytics-settings]").focus({ preventScroll: true });
    document.getElementById("analytics-status").textContent = choice === "granted" ?
      "Website analytics allowed. You can change this in Analytics settings." :
      "Website analytics declined. No further analytics will be sent.";
    if (choice === "granted" && previous !== "granted") capture("$pageview");
  }
  document.getElementById("analytics-allow").addEventListener("click", () => choose("granted"));
  document.getElementById("analytics-decline").addEventListener("click", () => choose("denied"));
  document.querySelectorAll("[data-analytics-settings]").forEach((button) => {
    button.hidden = false;
    button.addEventListener("click", () => {
      showPreferences(true);
      panel.scrollIntoView({ behavior: "instant", block: "center" });
    });
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== consentKey && event.key !== null) return;
    let choice = "denied";
    try {
      const saved = JSON.parse(event.newValue);
      if (saved?.choice === "granted" && saved.expires > Date.now()) choice = "granted";
    } catch { /* Missing/invalid choices disable collection. */ }
    choose(choice, false);
  });
  window.addEventListener("focus-website-demo", (event) => {
    // Only fixed milestones, never demo input or DOM contents.
    if (event.detail === "started") capture("website_demo_started");
    if (event.detail === "movement") capture("website_demo_movement_viewed");
  });
  function captureStoreClick(event) {
    const link = event.target.closest?.("a[href]");
    if (link?.href === "https://apps.apple.com/app/id6819719002") capture("website_app_store_clicked");
  }
  document.addEventListener("click", captureStoreClick);
  document.addEventListener("auxclick", (event) => {
    if (event.button === 1) captureStoreClick(event);
  });
  window.addEventListener("hashchange", () => {
    if (window.location.hash === "#analytics-preferences") showPreferences(true);
  });
  if (!consent || window.location.hash === "#analytics-preferences") showPreferences();
  capture("$pageview");
})();
