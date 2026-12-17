"use strict";

const months = [
  { name: "Июнь", warm: 92, hot: 9 },
  { name: "Июль", warm: 127, hot: 14 },
  { name: "Август", warm: 176, hot: 18 }
];
const stages = [
  { warm: 100, hot: 100, label: "обращений" },
  { warm: 64, hot: 82, label: "начали диалог" },
  {
    warm: 18, hot: 61,
    label: "оформили заказ или внесли деньги",
    hotLabel: "человек оформил заказ или внёс деньги"
  },
  { warm: 7, hot: 43, label: "полностью оплатили за 14 дней" }
];
const hoursNeeded = 48;
const shiftHours = 7;
const daysOpen = 7;
const shiftsPerWeek = 5;

const byId = id => document.getElementById(id);
const format = (number, digits = 1) =>
  number.toLocaleString("ru-RU", { maximumFractionDigits: digits });

let monthIndex = 2;
const chart = byId("trend-chart");
const slider = byId("shift");
const funnel = byId("funnel");

// Строим график в пикселях контейнера, чтобы подписи не масштабировались по ширине.
function drawTrend() {
  const width = chart.clientWidth;
  const height = chart.clientHeight;
  if (!width || !height) return;

  const left = 31;
  const bottom = height - 33;
  const band = Math.min(92, (width - left) / 3.5);
  const x = i => left + band / 2 + i * (width - left - band) / (months.length - 1);
  const y = value => bottom - (bottom - 19) * value / 200;
  const axis = [0, 50, 100, 150, 200].map(value => `
    <path d="M${left} ${y(value)}H${width}" stroke="#e4e6f0" ${value ? 'stroke-dasharray="4 4"' : ""}/>
    <text x="${left - 10}" y="${y(value) + 4}" text-anchor="end">${value}</text>
  `).join("");
  const labels = months.map((month, i) => `
    <text class="month ${i === monthIndex ? "selected" : ""}" x="${x(i)}" y="${height - 6}">${month.name}</text>
  `).join("");

  function series(key, color, labelColor) {
    const points = months.map((m, i) => [x(i), y(m[key])]);
    const [start, middle, end] = points;
    // Общая касательная в июле сохраняет плавность линии между наблюдениями.
    const dx = (end[0] - start[0]) / 6;
    const dy = (end[1] - start[1]) / 6;
    const line = `M${start} C${start[0] + dx},${start[1] + (middle[1] - start[1]) / 3}
      ${middle[0] - dx},${middle[1] - dy} ${middle}
      S${end[0] - dx},${end[1] + (middle[1] - end[1]) / 3} ${end}`;
    const dots = points.map(([cx, cy], i) => `
      ${i === monthIndex ? `<circle cx="${cx}" cy="${cy}" r="11" fill="${color}" opacity=".17"/>` : ""}
      <circle cx="${cx}" cy="${cy}" r="${i === monthIndex ? 5.5 : 4.5}"
        fill="white" stroke="${color}" stroke-width="3"/>
      <text class="point" x="${cx}" y="${cy - 14}" fill="${labelColor}">${months[i][key]}</text>
    `).join("");
    return `
      <linearGradient id="area-${key}" x1="0" x2="0" y1="0" y2="1">
        <stop stop-color="${color}" stop-opacity=".17"/>
        <stop offset="1" stop-color="${color}" stop-opacity=".015"/>
      </linearGradient>
      <path d="${line}V${bottom}H${start[0]}Z" fill="url(#area-${key})"/>
      <path d="${line}" stroke="${color}" stroke-width="3" fill="none"/>
      ${dots}`;
  }

  chart.setAttribute("aria-label", "Обращения за день. " + months.map((m, i) =>
    `${m.name}${i === monthIndex ? " (выбран)" : ""}. Тёплые контакты — ${m.warm}, горячие заявки — ${m.hot}.`
  ).join(" "));
  chart.innerHTML = `
    <rect x="${x(monthIndex) - band / 2}" width="${band}" height="${bottom}" rx="10" fill="#f3f1ff"/>
    ${axis}
    <g text-anchor="middle">
      ${labels}
      ${series("warm", "#7455fc", "#6144e7")}
      ${series("hot", "#fa853c", "#b94c0d")}
    </g>`;
}

function showMonth(index) {
  monthIndex = index;
  const month = months[index];
  for (const key of ["warm", "hot"]) {
    const growth = (month[key] / months[0][key] - 1) * 100;
    byId(key).textContent = month[key];
    const delta = byId(`${key}-delta`);
    delta.classList.toggle("base", index === 0);
    delta.textContent = index ? `+${format(growth)}% к июню` : "Базовый уровень";
  }
  byId("ratio").innerHTML = `≈ 1 горячая заявка на <b>${format(month.warm / month.hot)}</b> тёплого контакта`;
  drawTrend();
  calculate();
}

function showFunnel(audience) {
  funnel.dataset.audience = audience;
  stages.forEach((stage, i) => {
    const row = funnel.children[i];
    const value = stage[audience];
    const label = audience === "hot" && stage.hotLabel ? stage.hotLabel : stage.label;
    row.firstElementChild.innerHTML = `<strong>${value}</strong> ${label}`;
    row.querySelector(".track span").style.width = `${value}%`;
    row.querySelector("b").textContent = `${value}%`;
  });
}

function calculate() {
  const n = slider.valueAsNumber;
  const capacity = n * shiftHours;
  const difference = capacity - hoursNeeded;
  const month = months[monthIndex];
  const progress = (n - slider.min) / (slider.max - slider.min);
  slider.style.setProperty("--progress", `${progress * 100}%`);
  byId("minus").disabled = n <= Number(slider.min);
  byId("plus").disabled = n >= Number(slider.max);
  byId("count").value = n;
  byId("capacity").textContent = capacity;
  byId("difference").textContent = (difference > 0 ? "+" : "−") + Math.abs(difference) + " ч";
  byId("load").textContent = format(hoursNeeded / n, 2) + " ч";
  byId("staff").textContent = Math.ceil(n * daysOpen / shiftsPerWeek) + " чел.";
  byId("scenario-month").textContent = month.name;
  byId("warm-average").textContent = "≈ " + format(month.warm / n);
  byId("hot-average").textContent = "≈ " + format(month.hot / n);

  let state, label, message;
  if (n <= 6) {
    state = "deficit";
    label = "Дефицит";
    message = "Часов не хватает. На каждого приходится больше 7 ч работы в день, очередь растёт.";
  } else if (n === 7) {
    state = "balance";
    label = "Баланс";
    message = "Поток закрыт, но в запасе всего 1 ч в день. На болезни и запуски резерва нет.";
  } else {
    state = "reserve";
    label = "Резерв";
    message = `Нагрузка комфортная, до 6 ч на человека. В запасе ${difference} ч в день на вечерние волны и пики.`;
  }
  document.querySelector(".calculator").dataset.state = state;
  byId("status").textContent = label;
  byId("diagnostic").textContent = message;
}

function bindSegments(id, onChange) {
  const buttons = byId(id).querySelectorAll("button");
  buttons.forEach(button => button.addEventListener("click", () => {
    buttons.forEach(item => item.setAttribute("aria-pressed", item === button));
    onChange(button);
  }));
}

bindSegments("months", button => showMonth(Number(button.dataset.month)));
bindSegments("audiences", button => showFunnel(button.dataset.audience));
funnel.innerHTML = stages.map(() => `
  <li><span></span><div class="track" aria-hidden="true"><span></span></div><b></b></li>
`).join("");
showFunnel("warm");
slider.addEventListener("input", calculate);
// При возврате из истории браузер может восстановить ползунок без события input.
window.addEventListener("pageshow", () => {
  if (slider.value !== byId("count").value) calculate();
});
byId("minus").addEventListener("click", () => { slider.stepDown(); calculate(); });
byId("plus").addEventListener("click", () => { slider.stepUp(); calculate(); });
showMonth(monthIndex);
if (typeof ResizeObserver === "function") {
  new ResizeObserver(drawTrend).observe(chart);
} else {
  window.addEventListener("resize", drawTrend);
}

// Нативный dialog отвечает за Esc, ограничение фокуса и его возврат к кнопке.
const modal = byId("recommendation");
document.querySelectorAll("[data-recommendation]").forEach(button => {
  button.addEventListener("click", () => {
    modal.showModal();
    modal.scrollTop = 0;
  });
});
modal.addEventListener("click", event => {
  if (event.target === modal || event.target.closest("button")) modal.close();
});
