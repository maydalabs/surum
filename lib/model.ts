export const previous = 41;
export const current = 42;

export type Mode = "late" | "failed" | "healthy" | "lost" | "rollback";
export type Phase =
  | "build"
  | "verify"
  | "stale"
  | "expired"
  | "unknown"
  | "failed"
  | "ready"
  | "live"
  | "degraded"
  | "rolled";

export type Event =
  | { kind: "built" }
  | { kind: "probe"; release: number; attempt: number; result: "bad" | "ok" }
  | { kind: "timeout"; attempt?: number }
  | { kind: "retry" }
  | { kind: "switch" }
  | { kind: "spike" }
  | { kind: "rollback" };

export type State = Readonly<{
  phase: Phase;
  active: number;
  attempt: number;
  ignored: number;
  switches: number;
}>;

export const init: State = {
  phase: "build",
  active: previous,
  attempt: 1,
  ignored: 0,
  switches: 0,
};

// One candidate and one environment. Only explicit routing actions move traffic.
export function reduce(s: State, e: Event): State {
  switch (s.phase) {
    case "build":
      return e.kind === "built" ? { ...s, phase: "verify" } : s;

    case "verify":
    case "stale":
    case "expired":
      // An unnumbered timeout belongs to the initial check, never a retry.
      if (e.kind === "timeout" && (e.attempt ?? 1) === s.attempt)
        return { ...s, phase: "unknown" };
      if (e.kind !== "probe") return s;
      if (e.release !== current)
        return { ...s, phase: "stale", ignored: s.ignored + 1 };
      if (e.attempt !== s.attempt)
        return { ...s, phase: "expired", ignored: s.ignored + 1 };
      return { ...s, phase: e.result === "ok" ? "ready" : "failed" };

    case "unknown":
      return e.kind === "retry"
        ? { ...s, phase: "verify", attempt: s.attempt + 1 }
        : s;

    case "ready":
      return e.kind === "switch"
        ? { ...s, phase: "live", active: current, switches: s.switches + 1 }
        : s;

    case "live":
      return e.kind === "spike" ? { ...s, phase: "degraded" } : s;

    case "degraded":
      return e.kind === "rollback"
        ? { ...s, phase: "rolled", active: previous, switches: s.switches + 1 }
        : s;

    case "failed":
    case "rolled":
      return s;
  }
}

const healthy: Event[] = [
  { kind: "built" },
  { kind: "probe", attempt: 1, release: current, result: "ok" },
  { kind: "switch" },
];

export const paths: Record<Mode, Event[]> = {
  late: [
    { kind: "built" },
    { kind: "probe", attempt: 1, release: previous, result: "ok" },
    { kind: "probe", attempt: 1, release: current, result: "ok" },
    { kind: "switch" },
  ],
  failed: [
    { kind: "built" },
    { kind: "probe", attempt: 1, release: current, result: "bad" },
  ],
  healthy,
  lost: [
    { kind: "built" },
    { kind: "timeout" },
    { kind: "retry" },
    { kind: "probe", attempt: 1, release: current, result: "ok" },
    { kind: "probe", attempt: 2, release: current, result: "ok" },
    { kind: "switch" },
  ],
  rollback: [...healthy, { kind: "spike" }, { kind: "rollback" }],
};
