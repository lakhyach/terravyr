"use client";

import { useEffect } from "react";
import { createRoot } from "react-dom/client";

const SCOPED_SELECTORS = {
  // Authenticated app surfaces (root-layout instance). cinematic-visual-panel
  // only appears in dashboard components, so it belongs to the app scope.
  app: [
    ".cinematic-app-shell :is(section, article, div, a).rounded-sm.bg-green-950",
    ".cinematic-visual-panel",
  ].join(","),
  // Public marketing surfaces (PublicShell instance — mounted inside the public
  // route's own hydration boundary so injection only runs post-hydration).
  public: ".cinematic-public-shell :is(section, article, div, a).rounded-sm.bg-green-950",
};

const LIQUID_CHROME_PROPS = {
  // Forest-green base: RGB(3/255, 36/255, 16/255) ≈ #032410 — Terravyr green-950 atmosphere
  baseColor: [0.012, 0.141, 0.063],
  speed: 0.24,
  amplitude: 0.1,
  frequencyX: 1.85,
  frequencyY: 2.35,
  interactive: true,
};

let liquidChromeModulePromise;

const loadLiquidChrome = () => {
  liquidChromeModulePromise ??= import("./LiquidChrome");
  return liquidChromeModulePromise;
};

/**
 * Wait until the React tree (including streamed App Router children) has fully
 * hydrated before we touch the DOM. Mutating server-rendered nodes while React
 * is still hydrating them produces hydration mismatches / removeChild errors,
 * so we gate all DOM work behind: window `load` → 2× rAF → idle callback.
 */
function whenHydrated(callback) {
  let cancelled = false;
  let idleHandle = 0;
  let rafHandle = 0;

  const runIdle = () => {
    if (cancelled) return;
    // After paint + idle, add one more macrotask buffer. React App Router
    // hydrates the route segment in its own concurrent commit *after* the
    // layout commits, so layout-level idle can still land mid-segment-hydration.
    // The extra timeout clears that window before we mutate any card.
    const fire = () => { if (!cancelled) callback(); };
    const ric = window.requestIdleCallback;
    if (typeof ric === "function") {
      idleHandle = ric(() => { if (!cancelled) window.setTimeout(fire, 150); }, { timeout: 1200 });
    } else {
      idleHandle = window.setTimeout(fire, 250);
    }
  };

  const afterPaint = () => {
    if (cancelled) return;
    rafHandle = requestAnimationFrame(() => {
      rafHandle = requestAnimationFrame(runIdle);
    });
  };

  if (document.readyState === "complete") {
    afterPaint();
  } else {
    window.addEventListener("load", afterPaint, { once: true });
  }

  return () => {
    cancelled = true;
    window.removeEventListener("load", afterPaint);
    if (rafHandle) cancelAnimationFrame(rafHandle);
    if (idleHandle) {
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleHandle);
      else window.clearTimeout(idleHandle);
    }
  };
}

export function GreenCardChromeLayer({ scope = "app" }) {
  useEffect(() => {
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reducedMotion) return undefined;

    const selector = SCOPED_SELECTORS[scope] ?? SCOPED_SELECTORS.app;
    const mountedCards = new Map();
    let intersectionObserver = null;
    let mutationObserver = null;
    let scanFrame = 0;
    let started = false;

    const renderChrome = async (state) => {
      if (state.rendered || state.disposed) return;
      console.log("GreenCardChromeLayer: load start", state.card);
      const { default: LiquidChrome } = await loadLiquidChrome();
      if (state.disposed || state.rendered) {
        console.log("GreenCardChromeLayer: load aborted", state.card, state.disposed, state.rendered);
        return;
      }
      console.log("GreenCardChromeLayer: render start", state.card);
      state.root.render(<LiquidChrome {...LIQUID_CHROME_PROPS} />);
      state.rendered = true;
      console.log("GreenCardChromeLayer: render complete", state.card);
    };

    const suspendChrome = (state) => {
      if (!state.rendered) return;
      state.root.render(null);
      state.rendered = false;
    };

    const attachChrome = (card) => {
      if (!(card instanceof HTMLElement)) return;
      if (!card.isConnected) return;
      if (mountedCards.has(card)) return;
      if (card.dataset.liquidChromeMounted === "true") return;
      if (card.dataset.liquidChrome === "false") return;

      console.log("GreenCardChromeLayer: attaching chrome host to", card);
      card.dataset.liquidChromeMounted = "true";
      const host = document.createElement("div");
      host.className = "liquidChrome-card-bg";
      host.setAttribute("aria-hidden", "true");
      // Append (not prepend): adding a trailing node React does not own is the
      // safest mutation; CSS positions the host absolutely behind card content.
      card.appendChild(host);

      const state = {
        card,
        host,
        root: createRoot(host),
        rendered: false,
        disposed: false,
      };
      mountedCards.set(card, state);

      if (intersectionObserver) {
        console.log("GreenCardChromeLayer: observing card", card);
        intersectionObserver.observe(card);
      } else {
        renderChrome(state);
      }
    };

    const scanCards = () => {
      cancelAnimationFrame(scanFrame);
      scanFrame = requestAnimationFrame(() => {
        document.querySelectorAll(selector).forEach(attachChrome);
      });
    };

    const start = () => {
      if (started) return;
      started = true;

      if ("IntersectionObserver" in window) {
        intersectionObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              const state = mountedCards.get(entry.target);
              console.log("GreenCardChromeLayer: intersection entry", entry.target, entry.isIntersecting, entry.intersectionRatio);
              if (!state) return;
              if (entry.isIntersecting) renderChrome(state);
              else suspendChrome(state);
            });
          },
          { rootMargin: "520px 0px" }
        );
      } else {
        intersectionObserver = null;
      }
      scanCards();

      mutationObserver = new MutationObserver(scanCards);
      mutationObserver.observe(document.body, { childList: true, subtree: true });
    };

    // Only begin scanning/injecting once hydration is complete.
    const cancelDeferred = whenHydrated(start);

    return () => {
      cancelDeferred();
      cancelAnimationFrame(scanFrame);
      mutationObserver?.disconnect();
      intersectionObserver?.disconnect();
      // Tear down synchronously-safe DOM observers above, but DEFER the React
      // root unmounts. Calling root.unmount() inside an effect cleanup that runs
      // during React's render/commit (e.g. on client-side navigation away from a
      // public page) throws "Attempted to synchronously unmount a root while
      // React was already rendering". A macrotask pushes disposal past the
      // current commit.
      const toDispose = Array.from(mountedCards.values());
      mountedCards.clear();
      toDispose.forEach((state) => { state.disposed = true; });
      window.setTimeout(() => {
        toDispose.forEach((state) => {
          try { state.root.unmount(); } catch { /* container already gone */ }
          if (state.host.isConnected) state.host.remove();
          // Clear the marker only if no newer host remains on the card (a
          // StrictMode remount may have already attached a replacement).
          if (state.card && state.card.dataset && !state.card.querySelector(".liquidChrome-card-bg")) {
            delete state.card.dataset.liquidChromeMounted;
          }
        });
      }, 0);
    };
  }, [scope]);

  return null;
}

