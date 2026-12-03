"use strict";

const data = window.roadSenseData;
const find = (id) => document.getElementById(id);
const integer = new Intl.NumberFormat("en-IN");
const decimal = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const severity = (row) => row.accidents ? 100 * row.fatalities / row.accidents : null;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function selectYears(select, rows) {
  const years = [...new Set(rows.map((row) => row.year))].sort((a, b) => b - a);
  select.replaceChildren(...years.map((year) => new Option(year, year)));
}

function bars(target, rows, name, value, format, scale) {
  const maximum = scale ?? Math.max(1, ...rows.map(value));
  target.replaceChildren(...rows.map((row) => {
    const item = element("div", undefined, "bar-row");
    const label = element("div", undefined, "bar-label");
    label.append(element("span", name(row)), element("strong", format(value(row))));
    const track = element("div", undefined, "track");
    const fill = element("div", undefined, "fill");
    track.setAttribute("aria-hidden", "true");
    fill.style.width = (100 * value(row) / maximum) + "%";
    track.append(fill);
    item.append(label, track);
    return item;
  }));
}

function overview() {
  const year = find("overview-year");
  selectYears(year, data.national);
  function render() {
    const current = data.national.find((row) => row.year === Number(year.value));
    const previous = data.national.find((row) => row.year === current.year - 1);
    const measures = [
      ["Reported accidents", integer.format(current.accidents), "accidents"],
      ["People killed", integer.format(current.fatalities), "fatalities"],
      ["People injured", integer.format(current.injuries), "injuries"],
      ["Deaths per 100 crashes", decimal.format(severity(current)), null],
    ];
    find("kpis").replaceChildren(...measures.map(([label, value, key]) => {
      const card = element("div", undefined, "kpi");
      const change = previous && key ? (current[key] / previous[key] - 1) * 100 : null;
      const detail = change === null ? "India · " + current.year
        : (change >= 0 ? "+" : "") + decimal.format(change) + "% vs " + previous.year;
      card.append(element("span", label), element("strong", value), element("small", detail));
      return card;
    }));
    find("trend").querySelectorAll("button").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.year === year.value));
    });
  }
  const max = Math.max(...data.national.map((row) => row.accidents));
  for (const row of data.national) {
    const button = element("button");
    button.type = "button";
    button.dataset.year = row.year;
    const column = element("span", undefined, "column");
    const fill = element("i");
    fill.style.setProperty("--bar", (100 * row.accidents / max) + "%");
    column.setAttribute("aria-hidden", "true");
    column.append(fill);
    button.append(element("small", integer.format(row.accidents)), column, element("span", row.year));
    button.addEventListener("click", () => {
      year.value = row.year;
      render();
    });
    find("trend").append(button);
  }
  year.addEventListener("change", render);
  render();
}

function explore() {
  const year = find("region-year");
  const metric = find("metric");
  const kind = find("kind");
  selectYears(year, data.regions);
  let filtered = [];
  function renderRegions() {
    const isSeverity = metric.value === "severity";
    const value = isSeverity ? severity : (row) => row[metric.value];
    filtered = data.regions.filter((row) => row.year === Number(year.value)
      && (!kind.value || row.kind === kind.value) && (!isSeverity || row.accidents >= 1000));
    filtered.sort((a, b) => value(b) - value(a) || a.region.localeCompare(b.region));
    const scope = isSeverity ? " Severity view includes regions with at least 1,000 reported accidents." : "";
    find("ranking-note").textContent = filtered.length
      ? "Showing the top " + Math.min(6, filtered.length) + " of " + filtered.length + " matching regions." + scope
      : "No regions match these filters." + scope;
    bars(find("ranking"), filtered.slice(0, 6), (row) => row.region, value,
      isSeverity ? decimal.format : integer.format);
    find("region-rows").replaceChildren(...filtered.map((row) => {
      const tr = element("tr");
      tr.append(element("th", row.region), element("td", integer.format(row.accidents)),
        element("td", integer.format(row.fatalities)),
        element("td", severity(row) === null ? "—" : decimal.format(severity(row))));
      tr.firstChild.scope = "row";
      return tr;
    }));
    find("download").disabled = !filtered.length;
  }
  [year, metric, kind].forEach((control) => control.addEventListener("change", renderRegions));
  find("download").addEventListener("click", () => {
    const header = "region,kind,year,accidents,fatalities,deaths_per_100";
    const lines = filtered.map((row) => [row.region, row.kind, row.year, row.accidents, row.fatalities,
      severity(row)?.toFixed(2) ?? ""].map((value) => '"' + String(value).replaceAll('"', '""') + '"').join(","));
    const file = URL.createObjectURL(new Blob([[header, ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = element("a");
    link.href = file;
    link.download = "roadsense-regions-" + year.value + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(file), 1000);
  });
  function renderViolations() {
    const chosen = Number(find("violation-year").value);
    const total = data.national.find((row) => row.year === chosen).accidents;
    const rows = data.violations.filter((row) => row.year === chosen).sort((a, b) => b.accidents - a.accidents);
    bars(find("violation-chart"), rows, (row) => row.category, (row) => row.accidents / total * 100,
      (value) => decimal.format(value) + "%", 100);
  }
  const violationYear = find("violation-year");
  selectYears(violationYear, data.violations);
  violationYear.addEventListener("change", renderViolations);
  bars(find("road-chart"), [...data.roads].sort((a, b) => severity(b) - severity(a)),
    (row) => row.category, severity, decimal.format);
  renderViolations();
  renderRegions();
}

function database() {
  for (const query of data.queries) {
    const entry = element("details");
    const code = element("pre");
    code.append(element("code", query.sql));
    const wrapper = element("div", undefined, "table-scroll");
    const table = element("table");
    const head = table.createTHead().insertRow();
    const body = table.createTBody();
    query.columns.forEach((column) => {
      const cell = element("th", column.replaceAll("_", " "));
      cell.scope = "col";
      head.append(cell);
    });
    query.rows.forEach((row) => row.forEach((value, index) => {
      const target = index === 0 ? body.insertRow() : body.lastElementChild;
      target.insertCell().textContent = typeof value === "number" ? integer.format(value) : value ?? "—";
    }));
    wrapper.append(table);
    entry.append(element("summary", query.title), code, wrapper);
    find("queries").append(entry);
  }
}

({ index: overview, analysis: explore, database })[document.body.dataset.page]();
