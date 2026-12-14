import React, { useState } from "react";
import RoadmapDeveloper from "./RoadmapDeveloper";
import ToDoList from "./ToDoList/ToDoList";
import StudentTimer from "./StudentTimer";
import ToolLayout from "./shared/ToolLayout";
import HistoryDrawer from "./shared/HistoryDrawer";
import { useToolHistory } from "../../hooks/useToolHistory";

export default function StudyPlanner() {
  const [tab, setTab] = useState("roadmap");
  const [historyOpen, setHistoryOpen] = useState(false);
  const history = useToolHistory("all");

  return (
    <ToolLayout
      title="Study Planner"
      fullBleed
      tabs={[
        { id: "roadmap", label: "Roadmaps" },
        { id: "notes", label: "Notes & To-Do" },
        { id: "timer", label: "Focus timer" },
      ]}
      activeTab={tab}
      onTabChange={setTab}
      onOpenHistory={() => setHistoryOpen(true)}
      historyCount={history.items.length}
    >
      <div className="flex-1 min-h-0 overflow-y-auto bg-[#0c0c0d]">
        <div className="max-w-5xl mx-auto">
          {tab === "roadmap" && <RoadmapDeveloper />}
          {tab === "notes" && <ToDoList />}
          {tab === "timer" && <StudentTimer />}
        </div>
      </div>

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Workspace history"
        items={history.items}
        loading={history.loading}
        onSearch={(q) => history.fetchHistory(q, "all")}
        onDelete={history.deleteEntry}
        onClearAll={history.clearAll}
      />
    </ToolLayout>
  );
}
