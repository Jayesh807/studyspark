"use client";
import { useState } from "react";
import { Calculator, Plus, Trash2, Printer, Save } from "lucide-react";
import {
  attendance,
  emptyRow,
  initial,
  numberIn,
  readGrades,
  required,
  weighted,
  type Grades,
  type Row,
} from "@/lib/tools/grades";
import "./student-tools.css";

const storageKey = "studysparks.grades.v1";
const tabs = ["SGPA", "CGPA", "Percentage", "Target marks", "Attendance"];
type Field = Exclude<keyof Grades, "subjects" | "semesters">;
const fmt = (n: number) => n.toFixed(2);
export default function GradeCalculator({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const [g, set] = useState(initial);
  const [tab, select] = useState(0);
  const [info, message] = useState("");
  const scale = numberIn(g.scale, 1, 100) ? Number(g.scale) : NaN;
  const sg = weighted(g.subjects, scale),
    cg = weighted(g.semesters, scale);
  const att = attendance(g),
    marks = required(g);
  const base = g.cgpa || cg?.value.toString() || "";
  const pct =
    numberIn(base, 0, scale) &&
    numberIn(g.factor, 0.001, 100) &&
    numberIn(g.offset, -100, 100)
      ? (Number(base) - Number(g.offset)) * Number(g.factor)
      : null;
  const key = tab === 0 ? "subjects" : "semesters";
  const rows = g[key];
  function update(change: Partial<Grades>) {
    message("");
    set({ ...g, ...change });
  }
  function field(id: Field, label: string, placeholder = "") {
    return (
      <label>
        {label}
        <input
          type="number"
          step="any"
          placeholder={placeholder}
          value={g[id]}
          onChange={(e) => update({ [id]: e.target.value })}
        />
      </label>
    );
  }
  function addTerm() {
    if (!sg) return;
    const semesters = g.semesters.filter(
      (s) => s.name || s.credits || s.points,
    );
    update({
      semesters: [
        ...semesters,
        {
          name: "Semester " + (semesters.length + 1),
          credits: String(+sg.credits.toFixed(6)),
          points: String(+sg.value.toFixed(8)),
        },
      ],
    });
    select(1);
    message(
      "Semester added as a snapshot. Edit it here if your grades change.",
    );
  }
  function storage(action: "save" | "load" | "delete") {
    try {
      if (action === "save") {
        localStorage.setItem(storageKey, JSON.stringify(g));
        message("Saved on this browser. Save again after making changes.");
      }
      if (action === "load") {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return message("No saved report in this browser.");
        set(readGrades(raw));
        message("Saved report loaded.");
      }
      if (action === "delete") {
        localStorage.removeItem(storageKey);
        message("Saved copy deleted. Current entries are still open.");
      }
    } catch {
      message(
        "Browser storage is unavailable or the saved report is invalid. You can still print.",
      );
    }
  }
  const score = tab === 0 ? sg : cg;
  const values = [
    sg ? fmt(sg.value) : "—",
    cg ? fmt(cg.value) : "—",
    pct === null ? "—" : fmt(pct) + "%",
    marks ?? "—",
    att ? fmt(att.value) + "%" : "—",
  ];
  const help = [
    "Use grade points from your institution. A failed subject can have zero points.",
    "Enter each semester’s total credits and SGPA. Each semester is weighted by credits.",
    "Example formula only. Set the offset and multiplier to match your university.",
    "Enter marks scored so far and the maximum marks available in your next exam.",
    "Count classes already held. The projection assumes each class has equal weight.",
  ];
  const hints = [
    "Enter positive credits and points from 0 to your scale for each subject.",
    "Enter positive credits and a valid SGPA for each semester.",
    "Enter a CGPA within your scale and a positive multiplier.",
    "Marks earned cannot exceed completed marks. Use a target from 0 to 100%.",
    "Use whole class counts, at least one class held and a target from 1 to 100%.",
  ];
  const graph = g.semesters.filter((r) => weighted([r], scale));
  function table(rows: Row[], name: string) {
    return (
      <table>
        <thead>
          <tr>
            <th>{name}</th>
            <th>Credits</th>
            <th>{name === "Subject" ? "Points" : "SGPA"}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) =>
            r.credits || r.points ? (
              <tr key={i}>
                <td>{r.name || name + " " + (i + 1)}</td>
                <td>{r.credits}</td>
                <td>{r.points}</td>
              </tr>
            ) : null,
          )}
        </tbody>
      </table>
    );
  }
  return (
    <div className="student-tool grades">
      {!embedded && (
        <h1>
          <Calculator />
          CGPA &amp; SGPA Calculator
        </h1>
      )}
      <p>
        Plan your semester and track attendance. Your results stay in this
        browser.
      </p>
      <div className="st-tabs">
        {tabs.map((t, i) => (
          <button
            key={t}
            aria-pressed={i === tab}
            onClick={() => {
              select(i);
              message("");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="st-columns">
        <section className="st-panel">
          <div className="st-row">
            <h2>
              {
                [
                  "Subject grades",
                  "Semester results",
                  "CGPA to percentage",
                  "Exam target",
                  "Class attendance",
                ][tab]
              }
            </h2>
            {tab < 3 && field("scale", "GPA scale")}
          </div>
          <p>{help[tab]}</p>
          {tab < 2 ? (
            <>
              <div className="st-fields">
                <span>{tab ? "Semester" : "Subject"}</span>
                <span>Credits</span>
                <span>{tab ? "SGPA" : "Points"}</span>
              </div>
              {rows.map((r, i) => (
                <div key={i} className="st-fields">
                  {(["name", "credits", "points"] as (keyof Row)[]).map((k) => (
                    <input
                      key={k}
                      type={k === "name" ? "text" : "number"}
                      step="any"
                      aria-label={
                        (tab ? "Semester " : "Subject ") +
                        (i + 1) +
                        " " +
                        (k === "points" && tab ? "SGPA" : k)
                      }
                      value={r[k]}
                      placeholder={
                        k === "name"
                          ? (tab ? "Sem " : "Subject ") + (i + 1)
                          : k === "credits"
                            ? tab
                              ? "20"
                              : "4"
                            : "8.5"
                      }
                      onChange={(e) =>
                        update({
                          [key]: rows.map((row, index) =>
                            index === i ? { ...row, [k]: e.target.value } : row,
                          ),
                        })
                      }
                    />
                  ))}
                  <button
                    aria-label={"Remove row " + (i + 1)}
                    onClick={() =>
                      update({
                        [key]:
                          rows.length === 1
                            ? [emptyRow()]
                            : rows.filter((_, j) => j !== i),
                      })
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
              <div className="st-row">
                <button
                  disabled={rows.length >= 50}
                  onClick={() => update({ [key]: [...rows, emptyRow()] })}
                >
                  <Plus />
                  Add {tab ? "semester" : "subject"}
                </button>
                {tab === 0 && (
                  <button
                    className="st-primary"
                    disabled={!sg || g.semesters.length >= 50}
                    onClick={addTerm}
                  >
                    Add to CGPA →
                  </button>
                )}
              </div>
            </>
          ) : tab === 2 ? (
            <>
              {field("cgpa", "CGPA", cg ? fmt(cg.value) : "e.g. 8.25")}
              {cg && (
                <button onClick={() => update({ cgpa: "" })}>
                  Use calculated CGPA · {fmt(cg.value)}
                </button>
              )}
              {field("offset", "Subtract from CGPA")}
              {field("factor", "Then multiply by")}
              <p>Percentage = (CGPA − offset) × multiplier</p>
            </>
          ) : tab === 3 ? (
            <>
              {field("earned", "Marks earned so far", "64")}
              {field("possible", "Maximum marks so far", "80")}
              {field("remaining", "Maximum remaining marks", "20")}
              {field("goal", "Target percentage")}
            </>
          ) : (
            <>
              {field("attended", "Classes attended", "32")}
              {field("held", "Classes held", "45")}
              {field("threshold", "Required attendance (%)")}
            </>
          )}
        </section>
        <aside className="st-panel st-result" aria-live="polite">
          <h2>{tabs[tab]}</h2>
          <strong>{values[tab]}</strong>
          {values[tab] === "—" ? (
            <p>
              {!scale && tab < 3 ? "Choose a scale from 1 to 100." : hints[tab]}
            </p>
          ) : tab < 2 && score ? (
            <p>
              Out of {scale} · {+score.credits.toFixed(4)} credits
            </p>
          ) : tab === 4 ? (
            <p>{att?.plan}</p>
          ) : tab === 2 && pct !== null && (pct < 0 || pct > 100) ? (
            <p role="alert">Outside 0–100%. Check your formula.</p>
          ) : null}
          {tab === 1 && graph.length > 0 && (
            <div className="st-chart">
              <h3>Semester performance</h3>
              {graph.map((r, i) => (
                <div key={i}>
                  <span>
                    {r.name || "Sem " + (i + 1)} · {fmt(Number(r.points))}
                  </span>
                  <meter min="0" max={scale} value={r.points} />
                </div>
              ))}
            </div>
          )}
          {tab < 2 && (
            <p>
              Sum of credits × grade points for each entry, divided by total
              credits.
            </p>
          )}
        </aside>
      </div>
      <div className="st-row st-actions">
        <button className="st-primary" onClick={() => storage("save")}>
          <Save />
          Save locally
        </button>
        <button onClick={() => storage("load")}>Load saved</button>
        <button onClick={() => storage("delete")}>Delete saved</button>
        <button onClick={() => window.print()}>
          <Printer />
          Print / Save PDF
        </button>
      </div>
      <p role="status">{info}</p>
      <section className="grade-report">
        <style>{"@page {size:A4;margin:16mm}"}</style>
        <h2>Academic report</h2>
        <p>StudySparks · GPA scale {g.scale}</p>
        {tabs.map((title, i) => (
          <p key={title}>
            <b>{title}</b> · {values[i]}
          </p>
        ))}
        {pct !== null && (
          <p>
            ({base} − {g.offset}) × {g.factor}
          </p>
        )}
        {marks && (
          <p>
            Target {g.goal}% · {g.earned} of {g.possible} marks earned
          </p>
        )}
        {att && (
          <p>
            {g.attended} of {g.held} attended · Target {g.threshold}% ·{" "}
            {att.plan}
          </p>
        )}
        {table(g.subjects, "Subject")}
        {table(g.semesters, "Semester")}
      </section>
    </div>
  );
}
