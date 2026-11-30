import { Route, Routes } from "react-router-dom";
import { AdminLayout, PublicOnly, RequireAuth, StudentLayout } from "./components/Layouts";
import { LinkButton } from "./components/ui";
import { Login, Register } from "./pages/AuthPages";
import Dashboard from "./pages/Dashboard";
import Catalogue from "./pages/Catalogue";
import CourseDetail from "./pages/CourseDetail";
import Lesson from "./pages/Lesson";
import Quiz from "./pages/Quiz";
import Result from "./pages/Result";
import Progress from "./pages/Progress";
import Profile from "./pages/Profile";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminCourses from "./pages/admin/AdminCourses";
import AdminCourseEdit from "./pages/admin/AdminCourseEdit";
import AdminQuiz from "./pages/admin/AdminQuiz";
import AdminStudent from "./pages/admin/AdminStudent";
import AdminCourseReport from "./pages/admin/AdminCourseReport";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminEnrollments from "./pages/admin/AdminEnrollments";

function NotFound() {
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <h1 className="text-3xl font-bold text-navy">Page not found</h1>
      <p className="mt-2 text-muted">The page you're looking for doesn't exist or has moved.</p>
      <div className="mt-6 flex justify-center"><LinkButton to="/">Go to home</LinkButton></div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnly />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route element={<RequireAuth role="student" />}>
        <Route element={<StudentLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="courses" element={<Catalogue />} />
          <Route path="courses/:id" element={<CourseDetail />} />
          <Route path="learn/:id" element={<Lesson />} />
          <Route path="quiz/:id" element={<Quiz />} />
          <Route path="results/:id" element={<Result />} />
          <Route path="progress" element={<Progress />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route element={<RequireAuth role="admin" />}>
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="courses" element={<AdminCourses />} />
          <Route path="courses/:id" element={<AdminCourseEdit />} />
          <Route path="quizzes/:id" element={<AdminQuiz />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="users/:id" element={<AdminStudent />} />
          <Route path="courses/:id/report" element={<AdminCourseReport />} />
          <Route path="enrollments" element={<AdminEnrollments />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
