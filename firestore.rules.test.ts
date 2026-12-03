/**
 * Phase 0: Security Rules Verification Spec
 * Verifies that all "Dirty Dozen" adversarial payloads are rejected (PERMISSION_DENIED)
 * and legitimate owner workflows succeed against firestore.rules.
 */
export interface SecurityTestCase {
  id: string;
  description: string;
  actorUid: string | null;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'ALLOW' | 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    description: 'Unauthenticated user cannot read a user profile',
    actorUid: null,
    operation: 'get',
    path: 'users/user_abc',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    description: 'User A cannot read User B profile (PII isolation)',
    actorUid: 'uid_A',
    operation: 'get',
    path: 'users/uid_B',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    description: 'User A cannot list /users collection',
    actorUid: 'uid_A',
    operation: 'list',
    path: 'users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    description: 'User A cannot create an interview claiming userId = uid_B',
    actorUid: 'uid_A',
    operation: 'create',
    path: 'interviews/int_01',
    payload: { interviewId: 'int_01', userId: 'uid_B', status: 'in_progress' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    description: 'User A cannot inject ghost field isAdmin into profile',
    actorUid: 'uid_A',
    operation: 'create',
    path: 'users/uid_A',
    payload: { uid: 'uid_A', name: 'Alice', email: 'a@example.com', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    description: 'User A cannot mutate immutable email or createdAt on profile update',
    actorUid: 'uid_A',
    operation: 'update',
    path: 'users/uid_A',
    payload: { email: 'spoofed@example.com' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    description: 'User A cannot modify overallScore once interview is completed',
    actorUid: 'uid_A',
    operation: 'update',
    path: 'interviews/int_completed',
    payload: { overallScore: 100 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    description: 'User A cannot create an orphaned response for missing interview',
    actorUid: 'uid_A',
    operation: 'create',
    path: 'interviews/missing_int/responses/resp_1',
    payload: { responseId: 'resp_1', interviewId: 'missing_int', userId: 'uid_A' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    description: 'User A cannot write a response inside User B interview',
    actorUid: 'uid_A',
    operation: 'create',
    path: 'interviews/int_owned_by_B/responses/resp_1',
    payload: { responseId: 'resp_1', interviewId: 'int_owned_by_B', userId: 'uid_A' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    description: 'Invalid document ID characters are rejected',
    actorUid: 'uid_A',
    operation: 'create',
    path: 'interviews/invalid$id!@#',
    payload: { interviewId: 'invalid$id!@#', userId: 'uid_A' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    description: 'Oversized answer (> 8000 chars) is rejected',
    actorUid: 'uid_A',
    operation: 'create',
    path: 'interviews/int_01/responses/resp_big',
    payload: { responseId: 'resp_big', interviewId: 'int_01', userId: 'uid_A', answer: 'x'.repeat(9000) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    description: 'Unfiltered list query on interviews without userId match is rejected',
    actorUid: 'uid_A',
    operation: 'list',
    path: 'interviews',
    expected: 'PERMISSION_DENIED',
  },
];
