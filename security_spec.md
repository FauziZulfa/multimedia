# Security Specification — SINAU PRABHA

## 1. Data Invariants
1. `/settings/classControl` is the single shared classroom document controlling `meeting2Unlocked`.
   - Any signed-in or unauthenticated device may perform a single-document `get` only. Collection `list` is forbidden.
   - Only a teacher (`isAdmin()`) may `create` or `update` it with `updatedBy == request.auth.uid` and `updatedAt == request.time`.
2. `/admins/{adminId}` is a read-only self-check marker managed strictly in Firebase Console (`allow create, update, delete: if false`).
3. `/presence/{userId}` tracks active logged-in students in real time.
   - Only the owning student (`request.auth.uid == userId`) may `create` or `update` their own presence doc with `role == 'student'`, valid page/meeting enums, `name` (`1..60` chars), and `lastSeen == request.time`.
   - Students may `get` only their own doc. Only teachers (`isAdmin()`) may `list` `/presence` to see all online students.
4. `/submissions/{userId}` stores one student's submitted answers and teacher grading fields.
   - Students may only `get`, `create`, and `update` their own doc (`request.auth.uid == userId`). Students CANNOT `list` `/submissions` or read other students' answers.
   - On `create`, student MUST set `status == 'submitted'`, `teacherScore == null`, `teacherNote == ''`, `gradedAt == null`, `submittedAt == request.time`, and `updatedAt == request.time`.
   - On `update`, student `affectedKeys()` MUST exclude `teacherScore`, `teacherNote`, and `gradedAt`, and those fields MUST remain equal to `resource.data`.
   - Only a teacher (`isAdmin()`) may `list` `/submissions` and `update` ONLY `['teacherScore', 'teacherNote', 'status', 'gradedAt', 'updatedAt']` with `status == 'graded'`, `teacherScore` null or `0..100`, `teacherNote` `<= 1000` chars, `gradedAt == request.time`, and `updatedAt == request.time`.
5. Deletes are forbidden across all collections (`settings`, `admins`, `presence`, `submissions`, `test`).
6. No hardcoded passwords, API secrets, or unverified email claims are used for admin checks. `isAdmin()` requires either a verified owner email (`email_verified == true`) or an explicit Console-created `/admins/{uid}` document.

## 2. Attack Payloads That Must Return PERMISSION_DENIED
1. Unauthenticated write to `/settings/classControl`, `/presence/{uid}`, or `/submissions/{uid}`.
2. Anonymous student updating `/settings/classControl` to unlock Pertemuan 2.
3. Anonymous student calling `list` on `/presence` or `/submissions`.
4. Student A reading or overwriting `/submissions/{studentBUid}`.
5. Student forging `teacherScore: 100` or `status: 'graded'` on `/submissions/{ownUid}` create or update.
6. Student injecting shadow fields (`isAdmin: true`) into `/presence` or `/submissions`.
7. Student writing oversized `missionAnswers` (`> 120` keys) or `reflection` (`> 1500` chars).
8. Client forging `lastSeen`, `submittedAt`, `gradedAt`, or `updatedAt` timestamps (`!= request.time`).
9. Unverified email spoof matching owner email (`email_verified: false`) without `/admins/{uid}`.
10. Teacher update modifying student answer keys (`missionAnswers`) instead of grading fields only.
11. Self-promotion write to `/admins/{studentUid}`.
12. Delete attempt on any document in `/settings`, `/presence`, or `/submissions`.
