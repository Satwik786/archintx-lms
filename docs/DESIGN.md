# Design: user flows and wireframes (Day 1 deliverable)

## User flows

```mermaid
flowchart LR
  A[Visit site] --> B{Signed in?}
  B -- no --> C[Register / Sign in]
  C --> D[Student dashboard]
  B -- yes --> D
  D --> E[Course catalogue: search, filter, sort]
  E --> F[Course details]
  F -- Enroll --> G[Lesson viewer]
  G -- Mark complete --> G
  G --> H[Quiz: answer, save and continue]
  H -- Submit --> I[Result + answer review]
  I -- Retake --> H
  I --> J[My progress]
  D --> J
  D --> K[Profile / change password]
```

```mermaid
flowchart LR
  A[Admin sign in] --> B[Overview: analytics]
  B --> C[Courses list]
  C --> D[Course editor: details, modules, lessons, quizzes]
  D --> E[Quiz editor: settings + questions]
  D --> R[Course report: completion, hardest questions, learners]
  B --> U[Users: roles, activate / deactivate]
  U --> S[Student activity: courses, progress, results]
  B --> N[Enrollments: enroll / remove]
```

## Wireframes (low-fidelity)

Student dashboard (desktop)
```
+--------------------------------------------------------------------+
| ArchintX LearnX     Dashboard  Courses  My progress  Profile  [Sign out] |
+--------------------------------------------------------------------+
| Good morning, Asha                                                  |
| +------------------+ +------------------+                           |
| | Python Fund.     | | SQL for Begin.   |   one segment per lesson  |
| | 67% completed    | | 0% completed     |                           |
| | [##][##][##][  ] | | [  ][  ][  ]     |                           |
| | [ Continue ]     | | [ Start ]        |                           |
| +------------------+ +------------------+                           |
| Upcoming activities           | Recent results                      |
| Module 1 quiz  [Take quiz]    | Quiz A   80%  Passed                |
+--------------------------------------------------------------------+
```

Quiz
```
+---------------------------------------------+
| Module 1 quiz                 Question 2 / 5|
| [##][  ][  ][  ][  ]   (answered so far)    |
| Which keyword defines a function?           |
| ( ) A. function  (o) B. def  ( ) C. define  |
| [Back]                    [Save & continue] |
| Jump to: 1 2 3 4 5                           |
+---------------------------------------------+
```

Mobile (390px): one column; bottom tab bar Home / Courses / Progress / Profile. The admin header wraps its navigation to a second row below 1024px; tables scroll inside their own container.

Final screens: see `docs/screenshots/`.

## Design decisions
- Palette from the brief's mockups: navy `#13355b`, blue `#1d6fe8`, cool paper grey.
- Progress is drawn as one segment per lesson (quizzes: one per question), so a bar shows how much work is done, not just a percentage.
- Every screen handles loading, empty, error and success states; errors say what happened and how to fix it.
