import type { Criterion, CriterionProgress, Item, ItemProgress, Project, ProjectItem, ProjectProgress, Status, Topic, TopicProgress } from "./types";

export interface Snapshot {
  topics: Topic[]; items: Item[]; checklist: Record<string, ItemProgress>; topicProgress: Record<string, TopicProgress>;
  projects: Project[]; criteria: Criterion[]; criteriaProgress: Record<string, CriterionProgress>;
  projectItems: ProjectItem[]; projectItemProgress: Record<string, boolean>; projectProgress: Record<string, ProjectProgress>;
}

/** Completion rules:
 *  topic   = every REQUIRED checklist item is done
 *  project = every REQUIRED acceptance criterion is verified
 *  Optional bridges are reported separately and never counted in overall progress. */
export function topicStats(s: Snapshot, id: string) {
  const items = s.items.filter((i) => i.topic_id === id);
  const req = items.filter((i) => i.is_required);
  const done = req.filter((i) => s.checklist[i.id]?.done).length;
  const extra = items.filter((i) => !i.is_required);
  const tp = s.topicProgress[id];
  const pctDone = req.length ? Math.round((done / req.length) * 100) : 0;
  const complete = req.length > 0 && done === req.length;
  const status: Status = tp?.needs_revision ? "Needs Revision" : complete ? "Completed" : done > 0 || extra.some((i) => s.checklist[i.id]?.done) || tp?.started ? "In Progress" : "Not Started";
  const ordered = orderItems(s, items);
  const next = ordered.find((i) => i.is_required && !s.checklist[i.id]?.done) ?? null;
  return {
    total: req.length, done, pct: pctDone, complete, status, next,
    allDone: items.filter((i) => s.checklist[i.id]?.done).length, allTotal: items.length,
    extraTotal: extra.length, extraDone: extra.filter((i) => s.checklist[i.id]?.done).length,
  };
}

export function orderItems(s: Pick<Snapshot, "checklist">, items: Item[]) {
  return [...items].sort((a, b) => {
    const pa = s.checklist[a.id]?.position ?? a.sort_order, pb = s.checklist[b.id]?.position ?? b.sort_order;
    return pa - pb || a.sort_order - b.sort_order;
  });
}

export function projectStats(s: Snapshot, id: string) {
  const crit = s.criteria.filter((c) => c.project_id === id);
  const req = crit.filter((c) => c.required);
  const verified = req.filter((c) => s.criteriaProgress[c.id]?.verified).length;
  const items = s.projectItems.filter((i) => i.project_id === id);
  const itemsDone = items.filter((i) => s.projectItemProgress[i.id]).length;
  const pp = s.projectProgress[id];
  const complete = req.length > 0 && verified === req.length;
  const status: Status = complete ? "Completed" : verified > 0 || itemsDone > 0 || pp?.started ? "In Progress" : "Not Started";
  return { total: req.length, verified, itemsTotal: items.length, itemsDone, complete, status, pct: req.length ? Math.round((verified / req.length) * 100) : 0 };
}

export function overall(s: Snapshot) {
  const theory = s.topics.filter((t) => t.kind === "theory");
  const bridges = s.topics.filter((t) => t.kind === "bridge");
  const sum = (ts: Topic[]) => ts.reduce((a, t) => { const x = topicStats(s, t.id); return { done: a.done + x.done, total: a.total + x.total, topicsDone: a.topicsDone + (x.complete ? 1 : 0) }; }, { done: 0, total: 0, topicsDone: 0 });
  const th = sum(theory), br = sum(bridges);
  const pr = s.projects.reduce((a, p) => { const x = projectStats(s, p.id); return { done: a.done + x.verified, total: a.total + x.total, projectsDone: a.projectsDone + (x.complete ? 1 : 0) }; }, { done: 0, total: 0, projectsDone: 0 });
  // Overall = mandatory work only: theory checklist items + required acceptance criteria.
  const mandatoryDone = th.done + pr.done, mandatoryTotal = th.total + pr.total;
  const allItemsDone = s.items.filter((i) => s.checklist[i.id]?.done).length;
  return {
    overall: mandatoryTotal ? Math.round((mandatoryDone / mandatoryTotal) * 100) : 0,
    theory: { ...th, pct: th.total ? Math.round((th.done / th.total) * 100) : 0, topics: theory.length },
    projects: { ...pr, pct: pr.total ? Math.round((pr.done / pr.total) * 100) : 0, count: s.projects.length },
    bridges: { ...br, pct: br.total ? Math.round((br.done / br.total) * 100) : 0, topics: bridges.length },
    checklistDone: allItemsDone,
  };
}
