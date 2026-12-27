import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Users,
  GraduationCap,
  Award,
  AlertCircle,
  TrendingUp,
  Building2,
  Layers,
  Search,
  Download,
  CheckCircle2,
  Clock,
  BookOpen,
  Copy,
  Mail,
  Phone,
} from "lucide-react";
import toast from "react-hot-toast";
import { analyticsService } from "../../services/analytics.service";
import type { YearWiseAnalyticsItem, DrilldownStudent } from "../../services/analytics.service";
import { academicService } from "../../services/academic.service";
import { BarChartCard } from "../../components/charts/BarChartCard";
import { Select } from "../../components/ui/Select";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { LoadingScreen } from "../../components/shared/LoadingScreen";

export const AdminAnalytics: React.FC = () => {
  const [departmentFilter, setDepartmentFilter] = useState<string>("");
  const [sessionFilter, setSessionFilter] = useState<string>("");
  const [selectedYearTab, setSelectedYearTab] = useState<number | "all">("all");

  // Drilldown modal states
  const [isDrilldownOpen, setIsDrilldownOpen] = useState<boolean>(false);
  const [drilldownParams, setDrilldownParams] = useState<{
    year: number | "all";
    metric: "backlog" | "grade" | "year" | "unclassified" | "graduated" | "mismatch";
    value: string;
    label: string;
  } | null>(null);
  const [drilldownSearch, setDrilldownSearch] = useState<string>("");
  const [drilldownPage, setDrilldownPage] = useState<number>(1);
  const [isExportingCsv, setIsExportingCsv] = useState<boolean>(false);

  // Load real departments from PostgreSQL
  const { data: departments = [] } = useQuery({
    queryKey: ["analyticsDepartmentsList"],
    queryFn: () => academicService.getDepartments(),
  });

  // Load real academic sessions from PostgreSQL
  const { data: sessions = [] } = useQuery({
    queryKey: ["analyticsSessionsList"],
    queryFn: () => academicService.getSessions(),
  });

  // Fetch PostgreSQL overview analytics
  const { data: analytics, isLoading: isOverviewLoading } = useQuery({
    queryKey: ["adminAnalyticsOverview", departmentFilter, sessionFilter],
    queryFn: () =>
      analyticsService.getOverview({
        departmentId: departmentFilter || undefined,
        academicSessionId: sessionFilter || undefined,
      }),
  });

  // Fetch Session-Aware Year-Wise Analytics
  const { data: yearWiseResp, isLoading: isYearWiseLoading } = useQuery({
    queryKey: ["adminAnalyticsYearWise", departmentFilter, sessionFilter],
    queryFn: () =>
      analyticsService.getYearWise(
        departmentFilter || undefined,
        sessionFilter || undefined
      ),
  });

  const yearWiseData: YearWiseAnalyticsItem[] = yearWiseResp?.years || [];
  const activeSessionInfo = yearWiseResp?.session;
  const graduatedCount = yearWiseResp?.graduatedCount || 0;
  const unclassifiedCount = yearWiseResp?.unclassifiedCount || 0;
  const mismatchCount = yearWiseResp?.mismatchCount || 0;

  // Fetch department breakdown
  const { data: deptData = [] } = useQuery({
    queryKey: ["adminAnalyticsDeptBreakdown", departmentFilter],
    queryFn: () => analyticsService.getDepartments({ departmentId: departmentFilter || undefined }),
  });

  // Fetch paginated drill-down students (dynamic search by HT / Name / Email / Phone)
  const { data: drilldownData, isLoading: isDrilldownLoading } = useQuery({
    queryKey: [
      "adminAnalyticsDrilldown",
      drilldownParams?.year,
      drilldownParams?.metric,
      drilldownParams?.value,
      drilldownSearch,
      drilldownPage,
      departmentFilter,
      sessionFilter,
    ],
    queryFn: () => {
      if (!drilldownParams) return null;
      return analyticsService.getStudentsDrilldown({
        year: drilldownParams.year === "all" ? undefined : drilldownParams.year,
        metric: drilldownParams.metric,
        value: drilldownParams.value,
        search: drilldownSearch.trim() || undefined,
        departmentId: departmentFilter || undefined,
        academicSessionId: sessionFilter || undefined,
        page: drilldownPage,
        limit: 50,
      });
    },
    enabled: Boolean(drilldownParams && isDrilldownOpen),
  });

  const isLoading = isOverviewLoading || isYearWiseLoading;
  if (isLoading) return <LoadingScreen />;

  // Filter dropdown options
  const departmentOptions = [
    { label: "All Departments", value: "" },
    ...departments.map((d: any) => ({
      label: `${d.departmentCode} - ${d.departmentName}`,
      value: String(d.id),
    })),
  ];

  const sessionOptions = [
    { label: `Active Session${activeSessionInfo ? ` (${activeSessionInfo.sessionName})` : ""}`, value: "" },
    ...sessions.map((sess: any) => ({
      label: `${sess.sessionName}${sess.isActive ? " (Active)" : ""}`,
      value: String(sess.id),
    })),
  ];

  // Active Year Data
  const currentYearData: YearWiseAnalyticsItem | null =
    selectedYearTab === "all"
      ? null
      : yearWiseData.find((y) => y.year === selectedYearTab) || null;

  // Active Backlog Bar Data
  const activeBacklogs = currentYearData
    ? currentYearData.backlogDistribution
    : {
        zeroBacklogs: yearWiseData.reduce((acc, y) => acc + (y.backlogDistribution.zeroBacklogs || 0), 0),
        oneBacklog: yearWiseData.reduce((acc, y) => acc + (y.backlogDistribution.oneBacklog || 0), 0),
        twoBacklogs: yearWiseData.reduce((acc, y) => acc + (y.backlogDistribution.twoBacklogs || 0), 0),
        threeOrMoreBacklogs: yearWiseData.reduce((acc, y) => acc + (y.backlogDistribution.threeOrMoreBacklogs || 0), 0),
      };

  const backlogBarChartData = [
    {
      category: "0 Backlogs (Clear)",
      count: activeBacklogs.zeroBacklogs,
      key: "0",
      color: "#10B981", // Emerald-500
    },
    {
      category: "1 Backlog",
      count: activeBacklogs.oneBacklog,
      key: "1",
      color: "#F59E0B", // Amber-500
    },
    {
      category: "2 Backlogs",
      count: activeBacklogs.twoBacklogs,
      key: "2",
      color: "#F97316", // Orange-500
    },
    {
      category: "3+ Backlogs",
      count: activeBacklogs.threeOrMoreBacklogs,
      key: "3+",
      color: "#EF4444", // Rose-500
    },
  ];

  // Active Grade Bar Data
  const activeGrades = currentYearData
    ? currentYearData.gradeDistribution
    : {
        "O (9.0 - 10.0)": yearWiseData.reduce((acc, y) => acc + (y.gradeDistribution["O (9.0 - 10.0)"] || 0), 0),
        "A+ (8.0 - 8.99)": yearWiseData.reduce((acc, y) => acc + (y.gradeDistribution["A+ (8.0 - 8.99)"] || 0), 0),
        "A (7.0 - 7.99)": yearWiseData.reduce((acc, y) => acc + (y.gradeDistribution["A (7.0 - 7.99)"] || 0), 0),
        "B+ (6.0 - 6.99)": yearWiseData.reduce((acc, y) => acc + (y.gradeDistribution["B+ (6.0 - 6.99)"] || 0), 0),
        "B (5.5 - 5.99)": yearWiseData.reduce((acc, y) => acc + (y.gradeDistribution["B (5.5 - 5.99)"] || 0), 0),
        "F / Arrears (< 5.5)": yearWiseData.reduce((acc, y) => acc + (y.gradeDistribution["F / Arrears (< 5.5)"] || 0), 0),
      };

  const gradeBarChartData = [
    {
      range: "O (9.0 - 10.0)",
      count: activeGrades["O (9.0 - 10.0)"],
      key: "O",
      color: "#6366F1", // Indigo-500
    },
    {
      range: "A+ (8.0 - 8.99)",
      count: activeGrades["A+ (8.0 - 8.99)"],
      key: "A+",
      color: "#3B82F6", // Blue-500
    },
    {
      range: "A (7.0 - 7.99)",
      count: activeGrades["A (7.0 - 7.99)"],
      key: "A",
      color: "#06B6D4", // Cyan-500
    },
    {
      range: "B+ (6.0 - 6.99)",
      count: activeGrades["B+ (6.0 - 6.99)"],
      key: "B+",
      color: "#14B8A6", // Teal-500
    },
    {
      range: "B (5.5 - 5.99)",
      count: activeGrades["B (5.5 - 5.99)"],
      key: "B",
      color: "#F59E0B", // Amber-500
    },
    {
      range: "F / Arrears (< 5.5)",
      count: activeGrades["F / Arrears (< 5.5)"],
      key: "F",
      color: "#F43F5E", // Rose-500
    },
  ];

  // Active summary KPI values
  const totalStudents = currentYearData ? currentYearData.totalStudents : (analytics?.totalStudents ?? 0);
  const studentsWithResults = currentYearData ? currentYearData.studentsWithResults : (analytics?.studentsWithResults ?? 0);
  const passPercentage = currentYearData ? currentYearData.passPercentage : analytics?.passPercentage;
  const averageSGPA = currentYearData ? currentYearData.averageSGPA : analytics?.averageSGPA;
  const averageCGPA = currentYearData ? currentYearData.averageCGPA : analytics?.averageCGPA;
  const totalBacklogStudents = currentYearData
    ? currentYearData.backlogDistribution.totalBacklogStudents
    : (analytics?.backlogDistribution?.totalBacklogStudents ?? 0);

  // Handle bar clicks to trigger student drilldown modal
  const handleBacklogBarClick = (entry: any) => {
    const key = entry.key || (entry.category?.includes("0") ? "0" : entry.category?.includes("1") ? "1" : entry.category?.includes("2") ? "2" : "3+");
    setDrilldownParams({
      year: selectedYearTab,
      metric: "backlog",
      value: key,
      label: `${selectedYearTab === "all" ? "All Years" : `Year ${selectedYearTab}`} • ${entry.category || `${key} Backlog`}`,
    });
    setDrilldownSearch("");
    setDrilldownPage(1);
    setIsDrilldownOpen(true);
  };

  const handleGradeBarClick = (entry: any) => {
    const key = entry.key || (entry.range?.startsWith("O") ? "O" : entry.range?.startsWith("A+") ? "A+" : entry.range?.startsWith("A") ? "A" : entry.range?.startsWith("B+") ? "B+" : entry.range?.startsWith("B") ? "B" : "F");
    setDrilldownParams({
      year: selectedYearTab,
      metric: "grade",
      value: key,
      label: `${selectedYearTab === "all" ? "All Years" : `Year ${selectedYearTab}`} • Grade ${entry.range || key}`,
    });
    setDrilldownSearch("");
    setDrilldownPage(1);
    setIsDrilldownOpen(true);
  };

  // Export ALL matching drilldown students (across all pages) to CSV
  const handleExportDrilldownCsv = async () => {
    if (!drilldownParams) return;
    try {
      setIsExportingCsv(true);
      const allResp = await analyticsService.getStudentsDrilldown({
        year: drilldownParams.year === "all" ? undefined : drilldownParams.year,
        metric: drilldownParams.metric,
        value: drilldownParams.value,
        search: drilldownSearch.trim() || undefined,
        departmentId: departmentFilter || undefined,
        academicSessionId: sessionFilter || undefined,
        exportAll: true,
      });
      const allStudents = allResp?.students || [];
      if (allStudents.length === 0) {
        toast.error("No matching students to export.");
        return;
      }

      const csvEsc = (v: unknown) => {
        let str = String(v ?? "");
        if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
        return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
      };

      const headers = [
        "Hall Ticket Number",
        "Student Name",
        "Student Email",
        "Phone Number",
        "Year",
        "Semester",
        "Backlog Count",
        "Failed Subjects",
        "Result Status",
      ];

      const rows = allStudents.map((s: DrilldownStudent) => [
        csvEsc(s.hallTicketNumber),
        csvEsc(s.fullName),
        csvEsc(s.email || s.collegeEmail || "Not Available"),
        csvEsc(s.phoneNumber || "Not Available"),
        csvEsc(s.yearName),
        csvEsc(s.currentSemester || "Current"),
        s.backlogCount,
        csvEsc((s.failedSubjects || []).map((f) => `${f.subjectCode} (${f.grade})`).join("; ")),
        csvEsc(s.overallResult),
      ]);

      const csvContent = [headers.join(","), ...rows.map((r: any[]) => r.join(","))].join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `acanexa_student_roster_${drilldownParams.metric}_${drilldownParams.value || "all"}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Exported ${allStudents.length} student record(s) to CSV.`);
    } catch (err: any) {
      toast.error(err.message || "Failed to export CSV.");
    } finally {
      setIsExportingCsv(false);
    }
  };

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Could not copy ${label.toLowerCase()}`);
    }
  };

  const visibleStudents: DrilldownStudent[] = drilldownData?.students || [];
  const drilldownPagination = drilldownData?.pagination;

  return (
    <div className="space-y-6 text-left">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Layers className="w-6 h-6 text-primary-600" /> Institutional Academic Analytics
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Year-wise performance analytics, 1/2/3+ backlog member distribution, grade curves, and interactive student drill-downs.
          </p>
        </div>

        {/* Global Filter Controls */}
        <div className="flex items-center gap-3">
          <div className="w-52">
            <Select
              options={departmentOptions}
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              id="analytics-dept-filter"
            />
          </div>
          <div className="w-52">
            <Select
              options={sessionOptions}
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value)}
              id="analytics-session-filter"
            />
          </div>
        </div>
      </div>

      {/* Session Context & Edge-Case Review Bar */}
      {(activeSessionInfo || graduatedCount > 0 || unclassifiedCount > 0 || mismatchCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Clock className="w-3.5 h-3.5 text-primary-500" />
            <span>
              Classifying by Session:{" "}
              <strong className="text-slate-900 dark:text-white">
                {activeSessionInfo?.sessionName || "Active"}
              </strong>{" "}
              (Admission Year / Batch / HT Prefix, Program Duration &amp; Lateral Entry)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {graduatedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setDrilldownParams({
                    year: "all",
                    metric: "graduated",
                    value: "graduated",
                    label: `${activeSessionInfo?.sessionName || "Session"} • Graduated / Completed`,
                  });
                  setDrilldownSearch("");
                  setIsDrilldownOpen(true);
                }}
                className="px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/50 font-semibold hover:opacity-90"
              >
                Graduated: {graduatedCount}
              </button>
            )}
            {unclassifiedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setDrilldownParams({
                    year: "all",
                    metric: "unclassified",
                    value: "unclassified",
                    label: `${activeSessionInfo?.sessionName || "Session"} • Unclassified Students (Review)`,
                  });
                  setDrilldownSearch("");
                  setIsDrilldownOpen(true);
                }}
                className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50 font-semibold hover:opacity-90"
              >
                Unclassified: {unclassifiedCount}
              </button>
            )}
            {mismatchCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setDrilldownParams({
                    year: "all",
                    metric: "mismatch",
                    value: "mismatch",
                    label: `${activeSessionInfo?.sessionName || "Session"} • HT / Admission Year Mismatches`,
                  });
                  setDrilldownSearch("");
                  setIsDrilldownOpen(true);
                }}
                className="px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/50 font-semibold hover:opacity-90"
              >
                Year Mismatches: {mismatchCount}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Year Selection Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setSelectedYearTab("all")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
            selectedYearTab === "all"
              ? "bg-primary-600 text-white shadow-sm"
              : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800"
          }`}
        >
          <Layers className="w-3.5 h-3.5" /> All 4 Years (Overview)
        </button>

        {yearWiseData.map((y) => (
          <button
            key={y.year}
            type="button"
            onClick={() => setSelectedYearTab(y.year)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
              selectedYearTab === y.year
                ? "bg-primary-600 text-white shadow-sm"
                : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            <span>{y.yearName}</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                selectedYearTab === y.year
                  ? "bg-white/20 text-white"
                  : "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
              }`}
            >
              {y.totalStudents}
            </span>
          </button>
        ))}
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-primary-500" /> Total Students
          </p>
          <p className="text-2xl font-bold text-slate-850 dark:text-slate-100 mt-1">
            {totalStudents}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {selectedYearTab === "all" ? "Across all 4 years" : `Enrolled in ${currentYearData?.yearName}`}
          </p>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1.5">
            <GraduationCap className="w-3.5 h-3.5 text-emerald-500" /> With Exam Results
          </p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {studentsWithResults}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {totalStudents > 0 ? `${Math.round((studentsWithResults / totalStudents) * 100)}% evaluated` : "No roster"}
          </p>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-sky-500" /> Pass Rate
          </p>
          <p className="text-2xl font-bold text-sky-600 dark:text-sky-400 mt-1">
            {passPercentage !== null ? `${passPercentage}%` : "—"}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Cleared all registered courses</p>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-rose-500" /> Students with Backlogs
          </p>
          <p className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">
            {totalBacklogStudents}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">1 or more active failed courses</p>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-purple-500" /> Average SGPA / CGPA
          </p>
          <p className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">
            {averageSGPA !== null ? `${averageSGPA} / 10` : (averageCGPA !== null ? `${averageCGPA} / 10` : "—")}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Institutional grade average</p>
        </div>
      </div>

      {/* Instructions & Interactive Tip */}
      <div className="p-3 bg-primary-50 dark:bg-primary-950/30 border border-primary-200 dark:border-primary-800/50 rounded-2xl flex items-center justify-between text-xs text-primary-700 dark:text-primary-300">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-primary-500 shrink-0" />
          <span>
            <strong>Interactive Drill-Down Enabled:</strong> Click on any bar in the charts below (e.g. <em>1 Backlog</em> or <em>Grade A+</em>) to view the complete list of students with their hall ticket numbers and failed courses.
          </span>
        </div>
        <span className="text-[11px] font-semibold text-primary-600 dark:text-primary-400 shrink-0 hidden sm:inline">
          {selectedYearTab === "all" ? "Viewing All Years Combined" : `Viewing ${currentYearData?.yearName}`}
        </span>
      </div>

      {/* Main Interactive Bar Graphs (Separate Backlog & Grade Graphs) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Graph 1: Backlog Distribution */}
        <BarChartCard
          title={
            selectedYearTab === "all"
              ? "Backlog Member Distribution (All Years)"
              : `Backlog Member Distribution — ${currentYearData?.yearName}`
          }
          subtitle="Count of students with 0 backlogs (Clear), 1 backlog, 2 backlogs, and 3+ backlogs"
          data={backlogBarChartData}
          xKey="category"
          yKey="count"
          color="#F59E0B"
          onBarClick={handleBacklogBarClick}
          id="year-backlog-bar-chart"
        />

        {/* Graph 2: Grade-Wise Distribution */}
        <BarChartCard
          title={
            selectedYearTab === "all"
              ? "Grade & Performance Distribution (All Years)"
              : `Grade & Performance Distribution — ${currentYearData?.yearName}`
          }
          subtitle="Count of students by CGPA brackets: O (9-10), A+ (8-9), A (7-8), B+ (6-7), B (5.5-6), F (<5.5)"
          data={gradeBarChartData}
          xKey="range"
          yKey="count"
          color="#6366F1"
          onBarClick={handleGradeBarClick}
          id="year-grade-bar-chart"
        />
      </div>

      {/* Year-Wise Side-by-Side Comparison Cards (When All Years is selected) */}
      {selectedYearTab === "all" && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-primary-500" /> Year-Wise Separate Performance Comparison
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {yearWiseData.map((y) => (
              <div
                key={y.year}
                className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm space-y-3 cursor-pointer hover:border-primary-500/50 transition-all"
                onClick={() => setSelectedYearTab(y.year)}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-slate-800 dark:text-slate-200">
                    {y.yearName}
                  </span>
                  <Badge variant="info">{y.totalStudents} Students</Badge>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-500">
                    <span>Evaluated:</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {y.studentsWithResults}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Pass Rate:</span>
                    <span className="font-bold text-emerald-600">
                      {y.passPercentage !== null ? `${y.passPercentage}%` : "—"}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Avg SGPA:</span>
                    <span className="font-semibold text-purple-600 dark:text-purple-400">
                      {y.averageSGPA !== null ? y.averageSGPA : "—"}
                    </span>
                  </div>
                </div>

                {/* Backlog mini breakdown */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                    Backlog Members
                  </span>
                  <div className="grid grid-cols-3 gap-1 text-center text-[10px]">
                    <div
                      className="p-1.5 bg-amber-50 dark:bg-amber-950/30 rounded-lg text-amber-700 dark:text-amber-400 font-bold"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDrilldownParams({
                          year: y.year,
                          metric: "backlog",
                          value: "1",
                          label: `${y.yearName} • 1 Backlog`,
                        });
                        setDrilldownSearch("");
                        setIsDrilldownOpen(true);
                      }}
                    >
                      <div className="text-[9px] uppercase font-semibold">1 Backlog</div>
                      <div className="text-xs">{y.backlogDistribution.oneBacklog}</div>
                    </div>
                    <div
                      className="p-1.5 bg-orange-50 dark:bg-orange-950/30 rounded-lg text-orange-700 dark:text-orange-400 font-bold"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDrilldownParams({
                          year: y.year,
                          metric: "backlog",
                          value: "2",
                          label: `${y.yearName} • 2 Backlogs`,
                        });
                        setDrilldownSearch("");
                        setIsDrilldownOpen(true);
                      }}
                    >
                      <div className="text-[9px] uppercase font-semibold">2 Backlogs</div>
                      <div className="text-xs">{y.backlogDistribution.twoBacklogs}</div>
                    </div>
                    <div
                      className="p-1.5 bg-rose-50 dark:bg-rose-950/30 rounded-lg text-rose-700 dark:text-rose-400 font-bold"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDrilldownParams({
                          year: y.year,
                          metric: "backlog",
                          value: "3+",
                          label: `${y.yearName} • 3+ Backlogs`,
                        });
                        setDrilldownSearch("");
                        setIsDrilldownOpen(true);
                      }}
                    >
                      <div className="text-[9px] uppercase font-semibold">3+ Backlogs</div>
                      <div className="text-xs">{y.backlogDistribution.threeOrMoreBacklogs}</div>
                    </div>
                  </div>
                </div>

                <Button variant="ghost" size="sm" className="w-full text-xs text-primary-600 mt-1">
                  View Detailed Year Charts &rarr;
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Department Breakdown Table */}
      {deptData.length > 0 && (
        <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-primary-500" /> Department Performance Breakdown
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase">
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3 text-center">Total Students</th>
                  <th className="py-2.5 px-3 text-center">Appeared</th>
                  <th className="py-2.5 px-3 text-center">Passed</th>
                  <th className="py-2.5 px-3 text-center">Failed</th>
                  <th className="py-2.5 px-3 text-center">Pass %</th>
                  <th className="py-2.5 px-3 text-center">Avg SGPA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {deptData.map((d) => (
                  <tr key={d.departmentId} className="hover:bg-slate-50 dark:hover:bg-slate-850/50">
                    <td className="py-3 px-3 font-semibold text-slate-800 dark:text-slate-200">
                      {d.departmentCode} — {d.departmentName}
                    </td>
                    <td className="py-3 px-3 text-center">{d.totalStudents}</td>
                    <td className="py-3 px-3 text-center">{d.studentsWithResults}</td>
                    <td className="py-3 px-3 text-center text-emerald-600 font-bold">{d.passedStudents}</td>
                    <td className="py-3 px-3 text-center text-rose-500 font-bold">{d.failedStudents}</td>
                    <td className="py-3 px-3 text-center font-bold">
                      {d.passPercentage !== null ? `${d.passPercentage}%` : "—"}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {d.averageSGPA !== null ? d.averageSGPA : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Interactive Student Drilldown Modal */}
      <Modal
        isOpen={isDrilldownOpen}
        onClose={() => setIsDrilldownOpen(false)}
        size="xl"
        title={drilldownParams?.label || "Student Roster Drilldown"}
      >
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">
                Total Matching Students:
              </span>
              <Badge variant="info" className="text-xs px-2.5 py-0.5">
                {drilldownData?.totalCount ?? 0} Students
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-72">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search Hall Ticket, Name, Email, Phone..."
                  value={drilldownSearch}
                  onChange={(e) => {
                    setDrilldownSearch(e.target.value);
                    setDrilldownPage(1);
                  }}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                isLoading={isExportingCsv}
                onClick={handleExportDrilldownCsv}
                disabled={!drilldownData?.totalCount}
              >
                <Download className="w-3.5 h-3.5 mr-1.5" /> Export CSV
              </Button>
            </div>
          </div>

          {isDrilldownLoading ? (
            <div className="py-12 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
              <Clock className="w-4 h-4 animate-spin text-primary-500" />
              Loading student roster records...
            </div>
          ) : visibleStudents.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              No students found matching this criteria or search term.
            </div>
          ) : (
            <div className="max-h-[440px] overflow-y-auto overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full min-w-[980px] text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 z-10">
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold uppercase text-[10px]">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Hall Ticket Number</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Student Name</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Student Email</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Phone Number</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Year / Semester</th>
                    <th className="py-2.5 px-3 text-center whitespace-nowrap">
                      {drilldownParams?.metric === "grade" ? "CGPA" : "Backlogs"}
                    </th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Failed Subjects</th>
                    <th className="py-2.5 px-3 text-center whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                  {visibleStudents.map((s, idx) => {
                    const serial = ((drilldownPagination?.page || 1) - 1) * (drilldownPagination?.limit || 50) + idx + 1;
                    return (
                      <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="py-2.5 px-3 text-slate-400 font-mono text-[11px]">{serial}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                          {s.hallTicketNumber}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {s.fullName}
                        </td>
                        <td className="py-2.5 px-3 max-w-[230px]">
                          {s.email || s.collegeEmail ? (
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate text-slate-700 dark:text-slate-300" title={s.email || s.collegeEmail || ""}>
                                {s.email || s.collegeEmail}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopy(s.email || s.collegeEmail || "", "Student email")}
                                className="p-0.5 text-slate-400 hover:text-primary-500 shrink-0"
                                title="Copy student email"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500 italic">Not Available</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {s.phoneNumber ? (
                            <div className="flex items-center gap-1.5">
                              <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="font-mono text-slate-700 dark:text-slate-300">{s.phoneNumber}</span>
                              <button
                                type="button"
                                onClick={() => handleCopy(s.phoneNumber!, "Phone number")}
                                className="p-0.5 text-slate-400 hover:text-primary-500 shrink-0"
                                title="Copy phone number"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500 italic">Not Available</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 text-[11px] whitespace-nowrap">
                          {s.yearName} • {s.currentSemester || "Current"}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {drilldownParams?.metric === "grade" ? (
                            <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                              {s.cgpa !== null ? s.cgpa.toFixed(2) : "—"}
                            </span>
                          ) : (
                            <span
                              className={`px-2 py-0.5 rounded-full font-bold text-xs ${
                                s.backlogCount === 0
                                  ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                                  : s.backlogCount === 1
                                  ? "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                                  : "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                              }`}
                            >
                              {s.backlogCount}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {s.failedSubjects && s.failedSubjects.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {s.failedSubjects.map((f, fIdx) => (
                                <span
                                  key={fIdx}
                                  className="px-1.5 py-0.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded text-[10px] font-mono"
                                  title={`${f.subjectName} (${f.grade})`}
                                >
                                  {f.subjectCode} ({f.grade})
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-emerald-600 dark:text-emerald-400 text-[11px] flex items-center gap-1 whitespace-nowrap">
                              <CheckCircle2 className="w-3 h-3" /> All Cleared
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <Badge
                            variant={
                              s.overallResult === "PASS"
                                ? "success"
                                : s.overallResult === "FAIL"
                                ? "danger"
                                : "warning"
                            }
                          >
                            {s.overallResult}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {drilldownPagination && drilldownPagination.totalPages > 1 ? (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={drilldownPage <= 1}
                  onClick={() => setDrilldownPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <span className="tabular-nums">
                  Page {drilldownPagination.page} of {drilldownPagination.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={drilldownPage >= drilldownPagination.totalPages}
                  onClick={() => setDrilldownPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            ) : (
              <div />
            )}
            <Button variant="outline" size="sm" onClick={() => setIsDrilldownOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
