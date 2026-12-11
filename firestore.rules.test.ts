import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesSource = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('Dirty Dozen & Eight Pillars structural security assertions', () => {
  assert.match(rulesSource, /rules_version = '2';/);
  // 1. Default deny catch-all
  assert.match(rulesSource, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  // 2. Email verified check for admin and standard writes
  assert.match(rulesSource, /request\.auth\.token\.email_verified == true/);
  // 3. No client writes to /admins
  assert.match(rulesSource, /match \/admins\/\{adminId\}[\s\S]*allow list, create, update, delete: if false;/);
  // 4. PII isolation on /users
  assert.match(rulesSource, /match \/users\/\{userId\}[\s\S]*isOwner\(userId\) \|\| isAdmin\(\)/);
  // 5. Trade-in cannot auto-approve on create
  assert.match(rulesSource, /match \/tradeInRequests\/\{requestId\}[\s\S]*incoming\(\)\.status == 'pending_review'/);
  // 6. Import request starts pending without admin fields
  assert.match(rulesSource, /match \/importRequests\/\{requestId\}[\s\S]*incoming\(\)\.status == 'pending'/);
  // 7. Orders start pending
  assert.match(rulesSource, /match \/orders\/\{orderId\}[\s\S]*incoming\(\)\.status == 'pending'/);
  // 8. Owner-scoped list rules (no blanket isSignedIn() list)
  assert.doesNotMatch(rulesSource, /allow list:\s*if\s*isSignedIn\(\)\s*;/);
  // 9. Path ID hardening
  assert.match(rulesSource, /function isValidId\(id\)/);
});
