import {
  AdminPreview,
  HrPreview,
  PayrollPreview,
  SettingsPreview,
} from "./company-previews";
import {
  DocsPreview,
  FilesPreview,
  WhiteboardsPreview,
} from "./knowledge-previews";
import {
  CalendarPreview,
  ChatPreview,
  MailPreview,
  TicketsPreview,
} from "./talk-previews";
import {
  DashboardPreview,
  ProjectsPreview,
  TasksPreview,
} from "./work-previews";

export function ModulePreview({ id }: { id?: string }) {
  switch (id) {
    case "proj":
      return <ProjectsPreview />;
    case "tasks":
      return <TasksPreview />;
    case "dashboard":
      return <DashboardPreview />;
    case "docs":
      return <DocsPreview />;
    case "files":
      return <FilesPreview />;
    case "whiteboards":
      return <WhiteboardsPreview />;
    case "chat":
      return <ChatPreview />;
    case "mail":
      return <MailPreview />;
    case "calendar":
      return <CalendarPreview />;
    case "tickets":
      return <TicketsPreview />;
    case "roles":
      return <SettingsPreview />;
    case "admin":
      return <AdminPreview />;
    case "hr":
      return <HrPreview />;
    case "payroll":
      return <PayrollPreview />;
    default:
      return null;
  }
}
