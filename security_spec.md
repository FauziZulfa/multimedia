# Security Specification — SINAU PRABHA

## 1. Data Invariants
1. `/settings/classControl` is the single shared classroom document controlling `meeting2Unlocked`.
   - Single-document `get` allowed; collection `list` forbidden.
   - Only `isAdmin()` may `create` or `update` with `updatedBy == request.auth.uid` and `updatedAt == request.time`.
2. `/admins/{adminId}` is a read-only self-check marker managed strictly in Firebase Console (`allow create, update, delete: if false`).
3. `/presence/{userId}` tracks active logged-in students in real time.
   - Only owning student (`request.auth.uid == userId`) may `create` or `update` their own doc with `role == 'student'`, valid `className` (`1..20` chars), valid page/meeting enums, `name` (`1..60` chars), and `lastSeen == request.time`.
   - Students may `get` only their own doc (used to detect teacher removal and force logout).
   - Only `isAdmin()` may `list` and `delete` `/presence/{userId}`.
4. `/submissions/{userId}` stores one student's submitted answers, interactive diagrams (`missionDiagrams`), and teacher grading fields.
   - Students may only `get`, `create`, and `update` their own doc (`request.auth.uid == userId`). Students CANNOT `list` or `delete` submissions.
   - On `create`, student MUST set `status == 'submitted'`, `teacherScore == null`, `teacherNote == ''`, `gradedAt == null`, `submittedAt == request.time`, and `updatedAt == request.time`.
   - On `update`, student `affectedKeys()` MUST exclude `teacherScore`, `teacherNote`, and `gradedAt`, and those fields MUST remain equal to `resource.data`.
   - Only `isAdmin()` may `list`, `delete`, and `update` strictly `['teacherScore', 'teacherNote', 'questionScores', 'status', 'gradedAt', 'updatedAt']` with `status == 'graded'`, `teacherScore` null or `0..1000`, `questionScores` map (`<= 120` keys), `teacherNote` `<= 1000` chars, `gradedAt == request.time`, and `updatedAt == request.time`.
5. No hardcoded passwords, API secrets, or unverified email claims are used for admin checks.

## 2. Attack Payloads That Must Return PERMISSION_DENIED
1. Student deleting any `/presence/{uid}` or `/submissions/{uid}` document.
2. Student listing `/presence` or `/submissions`.
3. Student forging `teacherScore` or `status: 'graded'` on `/submissions/{ownUid}`.
4. Student injecting shadow fields (`isAdmin: true`) or oversized `missionDiagrams` (`> 20` keys) / `missionAnswers` (`> 120` keys).
5. Unauthenticated write or delete on any collection.
6. Self-promotion write to `/admins/{studentUid}`.
