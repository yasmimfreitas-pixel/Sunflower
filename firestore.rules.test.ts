/**
 * Firestore Security Rules Adversarial Test Specification ("Dirty Dozen")
 * Run with Firebase Emulator + @firebase/rules-unit-testing when verifying locally.
 */
import { readFileSync } from 'node:fs';

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Cross-Tenant Read', path: 'users/userA/tasks/t1', actor: 'userB', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Blanket User List', path: 'users', actor: 'userA', op: 'list', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Cross-Tenant List', path: 'users/userA/dailyLogs', actor: 'userB', op: 'list', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Owner Spoofing on Create', path: 'users/userA/tasks/t1', actor: 'userA', payload: { ownerId: 'userB' }, expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow Field Injection', path: 'users/userA', actor: 'userA', payload: { isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Unverified Email Write', path: 'users/userA/brainDumps/d1', actor: 'userA_unverified', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Client Timestamp Forgery', path: 'users/userA/tasks/t2', actor: 'userA', payload: { createdAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Immutable Owner Mutation', path: 'users/userA/tasks/t1', actor: 'userA', op: 'update', payload: { ownerId: 'userB' }, expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Path Variable ID Poisoning', path: 'users/userA/tasks/bad..id$!', actor: 'userA', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Title Size Overflow', path: 'users/userA/tasks/t3', actor: 'userA', payload: { title: 'x'.repeat(500) }, expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Unbounded Array Injection', path: 'users/userA/tasks/t4', actor: 'userA', payload: { substeps: Array(20).fill('step') }, expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Invalid Enum / Range Poisoning', path: 'users/userA/dailyLogs/2026-12-13', actor: 'userA', payload: { energyCheckIn: 'invalid' }, expected: 'PERMISSION_DENIED' },
] as const;

export function verifyRulesFilePresent(): boolean {
  const rules = readFileSync('./firestore.rules', 'utf8');
  return rules.includes("rules_version = '2';") && rules.includes('isValidTaskItem');
}
