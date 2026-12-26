import {
  AdminScreenOne,
  AdminScreenThree,
  AdminScreenTwo,
  HrScreenOne,
  HrScreenThree,
  HrScreenTwo,
  PayrollScreenOne,
  PayrollScreenThree,
  PayrollScreenTwo,
  SettingsScreenOne,
  SettingsScreenThree,
  SettingsScreenTwo,
} from "./company-screens";
import {
  FilesScreenOne,
  FilesScreenThree,
  FilesScreenTwo,
  WhiteboardsScreenOne,
  WhiteboardsScreenThree,
  WhiteboardsScreenTwo,
} from "./knowledge-screens";
import {
  CalendarScreenOne,
  CalendarScreenThree,
  CalendarScreenTwo,
  ChatScreenOne,
  ChatScreenThree,
  ChatScreenTwo,
  MailScreenOne,
  MailScreenThree,
  MailScreenTwo,
  TicketsScreenOne,
  TicketsScreenThree,
  TicketsScreenTwo,
} from "./talk-screens";
import {
  DashboardScreenOne,
  DashboardScreenThree,
  DashboardScreenTwo,
  ProjectsScreenOne,
  ProjectsScreenThree,
  ProjectsScreenTwo,
} from "./work-screens";

export function ModuleCustomScreen({
  slug,
  slot,
}: {
  slug: string;
  slot: 1 | 2 | 3;
}) {
  switch (slug) {
    case "projects":
      return slot === 1 ? (
        <ProjectsScreenOne />
      ) : slot === 2 ? (
        <ProjectsScreenTwo />
      ) : (
        <ProjectsScreenThree />
      );
    case "dashboard":
      return slot === 1 ? (
        <DashboardScreenOne />
      ) : slot === 2 ? (
        <DashboardScreenTwo />
      ) : (
        <DashboardScreenThree />
      );
    case "files":
      return slot === 1 ? (
        <FilesScreenOne />
      ) : slot === 2 ? (
        <FilesScreenTwo />
      ) : (
        <FilesScreenThree />
      );
    case "whiteboards":
      return slot === 1 ? (
        <WhiteboardsScreenOne />
      ) : slot === 2 ? (
        <WhiteboardsScreenTwo />
      ) : (
        <WhiteboardsScreenThree />
      );
    case "chat":
      return slot === 1 ? (
        <ChatScreenOne />
      ) : slot === 2 ? (
        <ChatScreenTwo />
      ) : (
        <ChatScreenThree />
      );
    case "mail":
      return slot === 1 ? (
        <MailScreenOne />
      ) : slot === 2 ? (
        <MailScreenTwo />
      ) : (
        <MailScreenThree />
      );
    case "calendar":
      return slot === 1 ? (
        <CalendarScreenOne />
      ) : slot === 2 ? (
        <CalendarScreenTwo />
      ) : (
        <CalendarScreenThree />
      );
    case "tickets":
      return slot === 1 ? (
        <TicketsScreenOne />
      ) : slot === 2 ? (
        <TicketsScreenTwo />
      ) : (
        <TicketsScreenThree />
      );
    case "settings":
      return slot === 1 ? (
        <SettingsScreenOne />
      ) : slot === 2 ? (
        <SettingsScreenTwo />
      ) : (
        <SettingsScreenThree />
      );
    case "admin":
      return slot === 1 ? (
        <AdminScreenOne />
      ) : slot === 2 ? (
        <AdminScreenTwo />
      ) : (
        <AdminScreenThree />
      );
    case "hr":
      return slot === 1 ? (
        <HrScreenOne />
      ) : slot === 2 ? (
        <HrScreenTwo />
      ) : (
        <HrScreenThree />
      );
    case "payroll":
      return slot === 1 ? (
        <PayrollScreenOne />
      ) : slot === 2 ? (
        <PayrollScreenTwo />
      ) : (
        <PayrollScreenThree />
      );
    default:
      return null;
  }
}
