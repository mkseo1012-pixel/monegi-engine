export const events = {
  start: "게임 시작",
  time: "시간 경과 (초)",
  score: "수집 개수",
  near: "플레이어 접근 (m)",
};
export const actions = {
  show: "표시",
  hide: "숨김",
  paint: "색상 변경",
  boost: "이동 배율",
  message: "안내 문구",
  win: "승리",
  lose: "실패",
};
export function validateLogic(rules) {
  if (!Array.isArray(rules) || rules.length > 64)
    throw Error("규칙은 64개까지 추가할 수 있습니다.");
  for (const r of rules) {
    if (
      !Object.hasOwn(events, r.event) ||
      !Object.hasOwn(actions, r.action) ||
      !Number.isFinite(r.n) ||
      r.n < 0 ||
      typeof r.value !== "string" ||
      r.value.length > 100
    )
      throw Error("규칙 형식 오류");
    if (r.action === "paint" && !/^#[0-9a-f]{6}$/i.test(r.value))
      throw Error("색상은 #3366ff 형식으로 입력하세요.");
    if (
      r.action === "boost" &&
      !(Number(r.value) >= 0.1 && Number(r.value) <= 5)
    )
      throw Error("속도는 0.1~5배 범위입니다.");
  }
}
export function logic(list, actors) {
  const done = new Set(),
    rules = list.flatMap((a, i) => (a.rules || []).map((r) => ({ ...r, i })));
  let elapsed = 0;
  return (dt, score, player, trigger) => {
    elapsed += dt;
    rules.forEach((r, j) => {
      if (done.has(j)) return;
      const o = actors[r.i];
      if (
        r.event === "start" ||
        (r.event === "time" && elapsed >= r.n) ||
        (r.event === "score" && score >= r.n) ||
        (r.event === "near" && o.position.distanceTo(player.position) <= r.n)
      ) {
        done.add(j);
        if (r.action === "hide" || r.action === "show")
          o.visible = !o.userData.taken && r.action === "show";
        else if (r.action === "paint")
          [o.material].flat()[0].color.set(r.value);
        else trigger(r.action, r.value);
      }
    });
  };
}
export function editor(container, initial) {
  container.replaceChildren();
  function select(opts, value) {
    const el = document.createElement("select");
    for (const [id, title] of Object.entries(opts))
      el.add(new Option(title, id));
    el.value = value;
    return el;
  }
  function add(
    r = {
      event: "near",
      n: 4,
      action: "message",
      value: "목표 지점에 도착했습니다.",
    },
  ) {
    const row = document.createElement("div");
    row.className = "rule";
    const event = select(events, r.event),
      action = select(actions, r.action),
      n = document.createElement("input"),
      value = document.createElement("input"),
      del = document.createElement("button");
    n.type = "number";
    n.value = r.n;
    n.min = 0;
    n.step = 0.1;
    value.maxLength = 100;
    value.value = r.value;
    del.textContent = "×";
    del.onclick = () => row.remove();
    function update() {
      n.disabled = event.value === "start";
      value.disabled = !["message", "paint", "boost"].includes(action.value);
      if (action.value === "paint") value.type = "color";
      else value.type = "text";
    }
    action.onchange = () => {
      value.value =
        { paint: "#54c3ff", message: "목표 달성", boost: "1.5" }[
          action.value
        ] || "";
      update();
    };
    event.onchange = update;
    update();
    row.append(event, n, "→", action, value, del);
    container.append(row);
    row.read = () => ({
      event: event.value,
      n: +n.value,
      action: action.value,
      value: value.value,
    });
  }
  initial.forEach(add);
  return { add, read: () => [...container.children].map((o) => o.read()) };
}
