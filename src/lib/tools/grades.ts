export type Row = { name: string; credits: string; points: string };
export function emptyRow(): Row {
  return { name: "", credits: "", points: "" };
}
export const initial = {
  subjects: [emptyRow(), emptyRow(), emptyRow()],
  semesters: [emptyRow()],
  scale: "10",
  cgpa: "",
  factor: "9.5",
  offset: "0",
  earned: "",
  possible: "",
  remaining: "",
  goal: "80",
  attended: "",
  held: "",
  threshold: "75",
};
export type Grades = typeof initial;
export function numberIn(value: string, min: number, max: number) {
  const n = Number(value);
  return value.trim() !== "" && Number.isFinite(n) && n >= min && n <= max;
}
export function weighted(rows: Row[], scale: number) {
  let credits = 0,
    sum = 0;
  const active = rows.filter((r) => r.name.trim() || r.credits || r.points);
  for (const r of active) {
    if (!numberIn(r.credits, 0.01, 10000) || !numberIn(r.points, 0, scale))
      return null;
    credits += Number(r.credits);
    sum += Number(r.points) * Number(r.credits);
  }
  return credits ? { value: sum / credits, credits } : null;
}
export function attendance(g: Grades) {
  const a = Number(g.attended),
    n = Number(g.held),
    t = Number(g.threshold);
  if (
    !numberIn(g.held, 1, 100000) ||
    !numberIn(g.attended, 0, n) ||
    ![a, n].every(Number.isInteger) ||
    !numberIn(g.threshold, 1, 100)
  )
    return null;
  const delta = n * t - 100 * a;
  const plan =
    delta <= 0
      ? "You can miss " + Math.floor(-delta / t + 1e-9) + " more classes."
      : t === 100
        ? "100% is no longer reachable."
        : "Attend the next " +
          Math.ceil(delta / (100 - t) - 1e-9) +
          " classes in a row.";
  return { value: (100 * a) / n, plan };
}
export function required(g: Grades) {
  const n = Number(g.possible),
    left = Number(g.remaining);
  if (
    !numberIn(g.possible, 0, 1000000) ||
    !numberIn(g.earned, 0, n) ||
    !numberIn(g.remaining, 1, 1000000) ||
    !numberIn(g.goal, 0, 100)
  )
    return null;
  const needed = Math.max(
    0,
    Math.ceil(((n + left) * Number(g.goal)) / 100 - Number(g.earned) - 1e-9),
  );
  return needed > left
    ? "Target out of reach. Maximum " +
        (((Number(g.earned) + left) * 100) / (n + left)).toFixed(2) +
        "%."
    : needed + " / " + left + " marks needed.";
}
export function readGrades(raw: string): Grades {
  const data = JSON.parse(raw);
  for (const key of Object.keys(initial) as (keyof Grades)[]) {
    const value = data[key];
    if (Array.isArray(initial[key])) {
      if (
        !Array.isArray(value) ||
        !value.length ||
        value.length > 50 ||
        !value.every((r) =>
          [r.name, r.credits, r.points].every((s) => typeof s === "string"),
        )
      )
        throw Error();
    } else if (typeof value !== "string") throw Error();
  }
  return data;
}
