import { EFFECTS, TARGETS, TRIGGERS } from "../shared/cards";
import { makeLaw, toBengaliDigits as bn } from "../shared/law";
import { LIMITS } from "../shared/limits";
import type { ClientMsg, RoomPlayer, ServerMsg } from "../shared/protocol";

// The between-rounds screens: draft, judging, reveal and the final standings. Each one fills the
// shared #panel; the server decides when a screen ends.

type Send = (m: ClientMsg) => void;
type Msg<T extends ServerMsg["t"]> = Extract<ServerMsg, { t: T }>;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}

const ALL = { triggers: TRIGGERS, effects: EFFECTS, targets: TARGETS } as const;
const GROUP_LABEL = { triggers: "কখন (ট্রিগার)", effects: "কী হবে (প্রভাব)", targets: "কার ওপর (লক্ষ্য)" } as const;

/** Draft: pick one card of each kind from your hand; the sentence and cost update as you choose. */
export function showDraft(panel: HTMLElement, hand: Msg<"hand">, send: Send) {
  const chosen = { triggers: hand.triggers[0], effects: hand.effects[0], targets: hand.targets[0] };
  const preview = el("p", { className: "law-preview" });
  const cost = el("p", { className: "note" });
  const confirm = el("button", { className: "primary", textContent: "এই আইন চূড়ান্ত করো" });
  const error = el("p", { className: "panel-error", role: "alert" });

  const groups = (Object.keys(ALL) as (keyof typeof ALL)[]).map((kind) => {
    const buttons = hand[kind].map((id) => {
      const card = ALL[kind].find((c) => c.id === id)!;
      const b = el("button", { className: "card", type: "button" }, el("span", { className: "icon", textContent: card.icon }), card.name);
      b.addEventListener("click", () => {
        chosen[kind] = id;
        update();
      });
      b.dataset.id = id;
      return b;
    });
    return { kind, buttons, box: el("fieldset", {}, el("legend", { textContent: GROUP_LABEL[kind] }), ...buttons) };
  });

  function update() {
    for (const g of groups) for (const b of g.buttons) b.setAttribute("aria-pressed", String(b.dataset.id === chosen[g.kind]));
    const law = makeLaw(chosen.triggers, chosen.effects, chosen.targets);
    preview.textContent = law.sentence;
    cost.textContent = `শক্তি ${bn(Math.round(law.effectiveCost * 10) / 10)} / ${bn(LIMITS.lawBudget)}${law.reduced ? " · বাজেটের বেশি, তাই সময় কমানো হয়েছে" : ""}`;
    error.textContent = "";
  }
  confirm.addEventListener("click", () => send({ t: "pick", trigger: chosen.triggers, effect: chosen.effects, target: chosen.targets }));

  panel.replaceChildren(
    el("h2", { textContent: "তোমার গোপন আইন বাছো" }),
    el("p", { className: "note", textContent: "কেউ জানবে না এটা তোমার। খেলার পরে সবাই অনুমান করবে কোন আইন কার।" }),
    ...groups.map((g) => g.box),
    preview,
    cost,
    error,
    confirm,
  );
  update();
  return {
    /** The server accepted the pick. */
    picked(sentence: string) {
      panel.replaceChildren(
        el("h2", { textContent: "তোমার আইন চূড়ান্ত" }),
        el("p", { className: "law-preview", textContent: sentence }),
        el("p", { className: "note", textContent: "অন্যরা বাছাই শেষ করলেই খেলা শুরু।" }),
      );
    },
    error(msg: string) {
      error.textContent = msg;
    },
  };
}

/** Judging: guess the author of every law but your own, or say you don't know. */
export function showJudge(panel: HTMLElement, judge: Msg<"judge">, players: RoomPlayer[], you: number, send: Send) {
  const rows = judge.laws.map((law, i): HTMLLIElement => {
    if (law.mine) return el("li", { className: "mine" }, el("span", { textContent: law.sentence }), el("b", { textContent: "তোমার আইন" }));
    const select = el("select", {}, el("option", { value: "", textContent: "জানি না" }), el("option", { value: "-1", textContent: "ভূত 👻" }));
    select.setAttribute("aria-label", `কার আইন: ${law.sentence}`);
    players.forEach((p, seat) => seat !== you && select.append(el("option", { value: String(seat), textContent: p.name })));
    select.addEventListener("change", () => send({ t: "guess", law: i, who: select.value === "" ? null : Number(select.value) }));
    return el("li", {}, el("span", { textContent: law.sentence }), select);
  });
  const done = el("button", { className: "primary", textContent: "অনুমান জমা দাও" });
  done.addEventListener("click", () => {
    send({ t: "ready" });
    done.disabled = true;
    done.textContent = "জমা হয়েছে, অন্যদের অপেক্ষা…";
    for (const s of panel.querySelectorAll("select")) s.disabled = true;
  });
  panel.replaceChildren(
    el("h2", { textContent: "কোন আইন কার?" }),
    el("p", { className: "note", textContent: "ঠিক হলে +৩, ভুল হলে −১, জানি না হলে ০। সবার অনুমান একসঙ্গে প্রকাশ হবে।" }),
    el("ol", { className: "judge" }, ...rows),
    done,
  );
}

const authorName = (author: number, players: RoomPlayer[]) => (author < 0 ? "ভূত 👻" : (players[author]?.name ?? "?"));

/** Reveal: who wrote what, how your guesses went, and the scores so far. */
export function showReveal(panel: HTMLElement, r: Msg<"reveal">, players: RoomPlayer[], you: number, host: boolean, lastRound: boolean, send: Send) {
  const laws = r.laws.map((l) => {
    const mark = l.author === you ? "তোমার" : l.yourGuess === null ? "–" : l.yourGuess === l.author ? "✓" : "✗";
    return el("li", {}, el("span", { textContent: l.sentence }), el("b", { textContent: `${authorName(l.author, players)} ${mark}` }));
  });
  const table = el(
    "table",
    {},
    el("thead", {}, el("tr", {}, ...["খেলোয়াড়", "লেখক", "গোয়েন্দা", "মোট"].map((h) => el("th", { textContent: h })))),
    el(
      "tbody",
      {},
      ...players.map((p, i) =>
        el(
          "tr",
          { className: i === you ? "you" : "" },
          el("td", { textContent: p.name }),
          el("td", { textContent: bn(r.scores[i]?.author ?? 0) }),
          el("td", { textContent: signed(r.scores[i]?.detective ?? 0) }),
          el("td", { textContent: bn(r.totals[i] ?? 0) }),
        ),
      ),
    ),
  );
  const kids: Node[] = [
    el("h2", { textContent: "প্রকাশ!" }),
    el("p", { className: "note", textContent: `দলের পয়েন্ট এই রাউন্ডে: ${bn(r.teamPoints)}${r.teamPoints >= LIMITS.teamGoalPoints ? " · লক্ষ্য পূরণ ✓" : " · লক্ষ্যের কম, তাই লেখকের পয়েন্ট অর্ধেক"}` }),
    el("ol", { className: "judge" }, ...laws),
    table,
  ];
  if (host) {
    const next = el("button", { className: "primary", textContent: lastRound ? "চূড়ান্ত ফলাফল" : "পরের রাউন্ড" });
    next.addEventListener("click", () => send({ t: "start" }));
    kids.push(next);
  } else kids.push(el("p", { className: "note", textContent: "একটু পরেই পরের ধাপ…" }));
  panel.replaceChildren(...kids);
}

/** The end of the match: standings, and the host can start a new one. */
export function showFinal(panel: HTMLElement, totals: number[], players: RoomPlayer[], you: number, host: boolean, send: Send) {
  const ranked = players.map((p, i) => ({ p, i, total: totals[i] ?? 0 })).sort((a, b) => b.total - a.total);
  const kids: Node[] = [
    el("h2", { textContent: "ম্যাচ শেষ 🏆" }),
    el("ol", { className: "standings" }, ...ranked.map(({ p, i, total }, k) => el("li", { className: i === you ? "you" : "" }, `${k === 0 ? "🏆 " : ""}${p.name}`, el("b", { textContent: bn(total) })))),
  ];
  if (host) {
    const again = el("button", { className: "primary", textContent: "নতুন ম্যাচ" });
    again.addEventListener("click", () => send({ t: "start" }));
    kids.push(again);
  } else kids.push(el("p", { className: "note", textContent: "হোস্ট নতুন ম্যাচ শুরু করতে পারে।" }));
  panel.replaceChildren(...kids);
}

const signed = (n: number) => (n > 0 ? `+${bn(n)}` : n < 0 ? `−${bn(-n)}` : "০");
