/* ---- the page is the machine: small checks, nothing sent ---- */

(() => {
  const frame = document.querySelector("[data-machine]");
  if (!frame) return;

  const input = document.getElementById("utterance");
  const code = frame.querySelector("[data-code]");
  const ask = frame.querySelector("[data-ask]");
  const askRow = frame.querySelector("[data-ask-row]");
  const pill = frame.querySelector("[data-pill]");
  const meter = frame.querySelector("[data-meter]");
  const state = frame.querySelector("[data-state]");
  const summary = frame.querySelector("[data-summary]");
  const samples = Array.from(frame.querySelectorAll("[data-sample]"));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const SCRIPTS = [
    [/[\uac00-\ud7a3]/, "Hangul"],
    [/[\u3040-\u30ff]/, "Kana"],
    [/[\u3400-\u9fff]/, "Han"],
    [/[\u0600-\u06ff]/, "Arabic"],
    [/[\u0590-\u05ff]/, "Hebrew"],
    [/[\u0400-\u04ff]/, "Cyrillic"],
    [/[\u0e00-\u0e7f]/, "Thai"],
    [/[A-Za-z]/, "Latin"],
  ];

  let moteAt = 0;
  let motes = 0;
  let summaryTimer = 0;
  let freshTimer = 0;

  function scriptsOf(text) {
    const found = [];
    for (const [re, name] of SCRIPTS) {
      if (re.test(text)) found.push(name);
    }
    if (!found.length) return "No letters";
    if (found.length === 1) return found[0];
    if (found.length === 2) return `${found[0]} and ${found[1]}`;
    return "Mixed scripts";
  }

  function wordCount(text) {
    const parts = text.trim().split(/\s+/).filter(Boolean);
    if (parts.length > 1) return parts.length;
    const glyphs = text.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7a3]/g);
    if (glyphs && glyphs.length > 1) return glyphs.length;
    return parts.length;
  }

  function sentenceCount(text) {
    const parts = text
      .trim()
      .split(/[.?!。？！]+/u)
      .map((part) => part.trim())
      .filter(Boolean);
    return Math.max(parts.length, 1);
  }

  function inspect(raw) {
    const text = raw.trim();
    if (!text) {
      return {
        code: "Waiting for a sentence.",
        ask: "One question, small enough to check.",
        askState: "wait",
        frame: "is-idle",
        pill: "",
        state: "idle",
        meter: "",
        summary: "",
      };
    }

    const finished = /[.?!。？！…]$/u.test(text);
    const count = sentenceCount(text);
    const words = wordCount(text);
    const wordLabel = words === 1 ? "1 word" : `${words} words`;
    let ending = "not a full sentence";
    if (finished && count === 1) ending = "a full sentence";
    else if (finished) ending = `${count} sentences`;

    const codeText = `${scriptsOf(text)} · ${wordLabel} · ${ending}`;
    const meterText = finished
      ? count === 1
        ? "would have been 1 request"
        : `would have been ${count} requests`
      : "";

    if (!finished) {
      return {
        code: codeText,
        ask: "Not yet. It is not a full sentence.",
        askState: "split",
        frame: "is-many",
        pill: "not asked",
        state: "not yet",
        meter: meterText,
        summary: `${codeText}. Not yet. It is not a full sentence. Left this machine: nothing.`,
      };
    }

    if (count > 1) {
      return {
        code: codeText,
        ask: `Not yet. ${count} sentences. Split them before asking.`,
        askState: "split",
        frame: "is-many",
        pill: "not asked",
        state: "not yet",
        meter: meterText,
        summary: `${codeText}. Not yet. ${count} sentences. Split them before asking. Left this machine: nothing.`,
      };
    }

    return {
      code: codeText,
      ask: "What should happen to this one sentence?",
      askState: "held",
      frame: "is-one",
      pill: "not sent",
      state: "held here",
      meter: meterText,
      summary: `${codeText}. One question, not sent: What should happen to this one sentence? Left this machine: nothing.`,
    };
  }

  function paint(result, announce) {
    const changed = code.textContent !== result.code || ask.textContent !== result.ask;
    code.textContent = result.code;
    ask.textContent = result.ask;
    askRow.classList.remove("is-wait", "is-held", "is-split");
    askRow.classList.add(`is-${result.askState}`);
    frame.classList.remove("is-idle", "is-one", "is-many");
    frame.classList.add(result.frame);
    state.textContent = result.state;
    meter.textContent = result.meter;
    if (result.pill) {
      pill.hidden = false;
      pill.textContent = result.pill;
    } else {
      pill.hidden = true;
    }

    if (changed && !reduceMotion) {
      code.classList.add("is-fresh");
      ask.classList.add("is-fresh");
      clearTimeout(freshTimer);
      freshTimer = setTimeout(() => {
        code.classList.remove("is-fresh");
        ask.classList.remove("is-fresh");
      }, 420);
      spawnMote();
    }

    clearTimeout(summaryTimer);
    if (!announce) {
      summary.textContent = "";
      return;
    }
    summaryTimer = setTimeout(() => {
      if (summary.textContent !== result.summary) summary.textContent = result.summary;
    }, announce === "now" ? 0 : 700);
  }

  function syncPressed() {
    const value = input.value;
    for (const sample of samples) {
      sample.setAttribute("aria-pressed", String(sample.dataset.sample === value));
    }
  }

  function render(announce) {
    syncPressed();
    paint(inspect(input.value), announce);
  }

  function spawnMote() {
    if (reduceMotion || motes >= 3) return;
    const now = performance.now();
    if (now - moteAt < 160) return;
    moteAt = now;
    motes += 1;

    const mote = document.createElement("span");
    mote.className = "mote";
    mote.setAttribute("aria-hidden", "true");
    if (Math.random() < 0.45) mote.classList.add("is-gold");
    const rect = frame.getBoundingClientRect();
    const x = rect.width * (0.18 + Math.random() * 0.64);
    const y = rect.height * (0.2 + Math.random() * 0.6);
    mote.style.left = `${x}px`;
    mote.style.top = `${y}px`;
    frame.appendChild(mote);

    const angle = Math.random() * Math.PI * 2;
    const dist = Math.max(rect.width, rect.height) * 0.62;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    const anim = mote.animate(
      [
        { transform: "translate(0, 0) scale(1)", opacity: 0.95 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.45)`, opacity: 0.35, offset: 0.62 },
        { transform: "translate(0, 0) scale(0.2)", opacity: 0 },
      ],
      { duration: 1100, easing: "cubic-bezier(.2,.6,.2,1)" }
    );
    anim.onfinish = () => {
      mote.remove();
      motes -= 1;
    };
  }

  input.addEventListener("input", () => render("later"));

  samples.forEach((sample) => {
    sample.addEventListener("click", () => {
      input.value = sample.dataset.sample;
      // Notify listeners (the 3D screen) that the sentence changed.
      // Programmatic demo clicks set a quiet flag in host.js and are ignored there.
      input.dispatchEvent(new Event("input", { bubbles: true }));
      render("now");
      if (window.localHostRipple) {
        const rect = sample.getBoundingClientRect();
        window.localHostRipple(rect.left + rect.width / 2, rect.top + rect.height / 2);
      }
    });
  });

  render(false);
})();
