# Live walkthrough script (about 10 minutes)

Prepare: run the app (or open the deployed URL), reseed if needed (`python -m app.seed`), have two browser windows (student and admin) and `/docs` open in a third tab.

## Part 1: Student (4 min)
1. **Register** a new student (show validation: weak password, mismatched confirm). Land on an empty dashboard (empty state).
2. **Catalogue**: search "sql", filter by category, sort by popularity. Open a course and **Enroll**.
3. **Lesson**: read, **Mark as complete**; the segmented bar fills. Next lesson. Show the outline sidebar.
4. **Quiz**: answer, jump between questions, submit with one unanswered (confirmation dialog). **Result**: score, pass/fail, correct vs chosen answers. **Retake**.
5. **My progress**: stats, per-course bars, quiz history. **Profile**: change name and password.
6. Resize to tablet and phone width; show the bottom navigation.

## Part 2: Admin (4 min)
1. Sign in as admin. **Overview**: learners, courses, enrollments, pass rate, top courses.
2. **Courses, New course**: create "Demo course" (draft). Add a module and two lessons (text + link); reorder with the arrows.
3. **New quiz**: add a multiple-choice and a true/false question; show it can't publish while empty; publish the quiz, then the course.
4. Switch to the student window: the new course is in the catalogue immediately (database-backed).
5. **Course report** (completion per lesson, hardest questions, learners). **Users, student activity**; change a role; deactivate an account and show that user can no longer sign in.
6. **Enrollments**: enroll a student manually, then remove.

## Part 3: Security and API (2 min)
1. As a student open `/admin`: redirected. In Swagger with a student token, `GET /api/admin/analytics` returns 403.
2. In `/docs`: **Authorize** with a token, run `POST /api/assessments/{id}/submit`; show the validation error format.
3. Show the session-expiry notice (delete the token in dev tools, click any action) and the rate-limit message after 5 wrong passwords.
4. Mention: bcrypt hashes, secrets only in `.env`, Alembic migrations, CI running tests and a live smoke test on PostgreSQL.
