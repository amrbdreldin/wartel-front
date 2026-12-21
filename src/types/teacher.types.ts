import { AttendanceStatus, RequestStatus } from "./enums";

// ============================================================
// Teacher Types
// ============================================================

export interface TeacherGroup {
  id: string;
  name: string;
  student_count: number;
  schedule: string;
  meeting_link?: string;
}

export interface AttendanceEntry {
  student_id: string;
  student_name: string;
  status: AttendanceStatus;
  auto_detected: boolean;
}

export interface GradeEntry {
  student_id: string;
  student_name: string;
  score: number;
  max_score: number;
}

export interface TeacherRequest {
  id: string;
  type: "absence" | "postponement";
  start_date: string;
  end_date: string;
  reason: string;
  status: RequestStatus;
  created_at: string;
}

export interface SubmitAttendancePayload {
  group_id: string;
  session_date: string;
  entries: Array<{
    student_id: string;
    status: AttendanceStatus;
  }>;
}

export interface SubmitGradesPayload {
  group_id: string;
  exam_name: string;
  entries: Array<{
    student_id: string;
    score: number;
  }>;
}

export interface TeacherAbsenceRequest {
  type: "absence" | "postponement";
  start_date: string;
  end_date: string;
  reason: string;
}

export interface TeacherNote {
  id: string;
  student_id: string;
  content: string;
  created_at: string;
}

export interface TeacherDashboardGroup {
  id: number;
  name: string;
  is_multi_teacher?: boolean;
  student_count: number;
  session_days: Array<{
    day: string;
    time: string;
  }>;
}

export interface TeacherTodaySession {
  id?: number | string;
  session_id?: number | string;
  group_id?: number | string;
  name?: string;
  group_name?: string;
  url?: string | null;
  meeting_link?: string | null;
  has_points?: string | boolean;
  group?: {
    id?: number | string;
    name?: string;
  };
}

export interface TeacherDashboardData {
  total_groups: number;
  total_students: number;
  today_sessions_count: number;
  today_sessions: TeacherTodaySession[];
  groups: TeacherDashboardGroup[];
}

export interface TeacherGroupStudent {
  student_id: number;
  full_name: string;
}

export interface TeacherGroupWithStudents {
  group_id: number;
  name: string;
  has_chat?: boolean;
  track_id: string;
  course_id: string;
  track: {
    id: number;
    name: string;
  };
  course: {
    id: number;
    name: string;
  };
  students: TeacherGroupStudent[];
}

export interface StudentSessionNote {
  session_id: string | number;
  scheduled_at: string;
  comment: string | null;
  secret_comment: string | null;
  secret_note?: string | null;
  points?: string | number | null;
  degree?: string | null;
  status?: string | null;
}

export interface GroupStudentDetail {
  id: number;
  name: string;
  average_score: number;
  track_name: string;
  session_notes: StudentSessionNote[];
}

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface GroupStudentsDetailResponse {
  group_id: number;
  group_name: string;
  track_name: string;
  students: GroupStudentDetail[];
  pagination?: PaginationMeta;
}

export interface PaginatedGroupStudentsResponse {
  group_id: number;
  group_name: string;
  track_name: string;
  students: GroupStudentDetail[];
  pagination: PaginationMeta;
}

export interface SessionAttendanceStatus {
  id: number;
  name: string;
}

export interface SessionAttendanceStudent {
  id: number;
  full_name: string;
}

export interface SessionAttendanceSession {
  id: number;
  scheduled_at: string;
  group_id?: number | string;
  group_name?: string;
  name?: string;
  url?: string | null;
  meeting_link?: string | null;
  is_exam?: number;
  group?: {
    id?: number | string;
    name?: string;
  };
  late_absence_minutes?: number | null;
}

export interface SessionAttendanceRecord {
  attendance_id: number | null;
  session_id: string | number;
  student_id: string | number;
  status_id: string | number | null;
  status: SessionAttendanceStatus | null;
  joined_at?: string | null;
  joined_at_formatted?: string | null;
  absence_reason?: string | null;
  secret_note: string | null;
  comment: string | null;
  points: string | number;
  degree_id?: number | null;
  degree?: string | { id?: number; name?: string } | null;
  recorded_by: string | number | null;
  recorder: { id: number; full_name: string } | null;
  student: SessionAttendanceStudent;
  session?: SessionAttendanceSession;
}

export interface PaginatedSessionAttendanceSession {
  id: number;
  group_id: number;
  group_name: string | null;
  track_name: string | null;
  scheduled_at: string | null;
  url: string | null;
  is_exam: number;
  status_id: number;
  has_points?: string | boolean | null;
  late_absence_minutes?: number | null;
}

export interface SessionAttendanceSummary {
  total: number;
  present_count: number;
  absent_count: number;
  excused_count: number;
  detected_count: number;
  is_locked: boolean;
}

export interface PaginatedSessionAttendanceResponse {
  records: SessionAttendanceRecord[];
  session: PaginatedSessionAttendanceSession;
  summary: SessionAttendanceSummary;
  pagination: PaginationMeta;
}

export interface SubmitSessionAttendanceItem {
  student_id: number;
  status_id: number;
  comment: string | null;
  secret_note: string | null;
  points: number;
}

export interface SubmitSessionAttendancePayload {
  attendance: SubmitSessionAttendanceItem[];
  is_exam: 0 | 1;
  mark_all_present?: boolean;
}

export interface PreviousAttendanceRecord {
  attendance_id: number;
  session_id: number;
  student_id: number;
  status_id: number;
  status: {
    id: number;
    name: string;
  } | null;
  secret_note: string | null;
  comment: string | null;
  points: string | number;
  degree_id: number | null;
  degree: string | { id?: number; name?: string } | null;
  recorded_by: number | null;
  recorder: { id: number; full_name: string } | null;
  student: {
    id: number;
    full_name: string;
  };
  session: {
    id: number;
    group_id: number;
    scheduled_at: string;
    url: string | null;
    is_exam: number;
  };
}

export interface GroupPreviousSession {
  id: number;
  group_id: number;
  scheduled_at: string | null;
  status_id: number;
  is_exam: number;
  present_count: number;
  absent_count: number;
  excused_count: number;
}

export interface GroupPreviousSessionsResponse {
  group_id: number;
  group_name: string;
  track_name: string | null;
  sessions: GroupPreviousSession[];
}
