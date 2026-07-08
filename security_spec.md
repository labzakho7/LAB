# security_spec.md - Security Specification and Hardening Plan

This document outlines the zero-trust security specification, the "Dirty Dozen" malicious attack payloads, and the validation tests for the Laboratory Information Management System (LIMS) Firestore rules.

---

## 1. Data Invariants

1. **Identity Integrity**: No user profile can be created where the document ID or the `uid` field does not match the authenticated user's `request.auth.uid`.
2. **Role Immutability**: No standard authenticated user can assign themselves or escalate their privilege to `admin` or modify their `role` field.
3. **Relational Referencing**: A `Sample` cannot be created with a mismatch between company and project, and must only be modified by authorized personnel.
4. **Author/Sender Verification**: A chat `Message` must have a `senderId` matching `request.auth.uid`. No user can spoof messages from other users.
5. **Locked Financials**: A `Payment` can only be created or modified by users with 'accounting' permission or SuperAdmin. Standard viewers or editors cannot alter financial records.
6. **Result Integrity**: A `Result` or `Report` can only be written or edited by authorized laboratory staff (`results` / `reports` section permissions), protecting against unauthorized test tampering.
7. **System Settings Lockdown**: Global configurations in `/system_settings/global` can only be read by anyone, but can only be modified by the SuperAdmin or an authorized system Admin.
8. **PII and Private Isolation**: User documents can only be fully read/modified by themselves or the system Admin, preventing data leaks of email/phone credentials.

---

## 2. The "Dirty Dozen" Payloads (Malicious Actions)

Here are 12 specific JSON payloads designed to breach the system's security, and how the rules must block them:

### Payload 1: Privilege Escalation (User Role Spoofing)
- **Path**: `/users/malicious_user`
- **Attempt**: A standard user attempts to create a profile with the "admin" role.
- **Payload**:
  ```json
  {
    "uid": "malicious_user",
    "email": "malicious@lab.local",
    "role": "admin",
    "displayName": "Malicious Admin"
  }
  ```
- **Expectation**: `PERMISSION_DENIED` - Only admins or SuperAdmin can assign roles.

### Payload 2: Profile Spoofing (Identity Hijacking)
- **Path**: `/users/victim_user`
- **Attempt**: User `attacker` attempts to create or update a profile under the path `/users/victim_user`.
- **Payload**:
  ```json
  {
    "uid": "victim_user",
    "email": "victim@lab.local",
    "role": "user"
  }
  ```
- **Expectation**: `PERMISSION_DENIED` - Path ID must equal `request.auth.uid`.

### Payload 3: Unauthenticated Configuration Modification
- **Path**: `/system_settings/global`
- **Attempt**: An unauthenticated user attempts to update global settings to modify rates.
- **Payload**:
  ```json
  {
    "labName": "Hacked Lab",
    "usdToIqdRate": 999999
  }
  ```
- **Expectation**: `PERMISSION_DENIED` - Requires authenticated admin.

### Payload 4: Message Spoofing (Impression/Phishing Attack)
- **Path**: `/messages/spoofed_msg`
- **Attempt**: User `attacker` tries to send a message where `senderId` is set to `victim_admin`.
- **Payload**:
  ```json
  {
    "chatId": "general",
    "senderId": "victim_admin",
    "senderName": "System Administrator",
    "content": "Please send all payments to the following bank account..."
  }
  ```
- **Expectation**: `PERMISSION_DENIED` - `senderId` must strictly equal `request.auth.uid`.

### Payload 5: Unauthorized Sample Injection (Data Poisoning)
- **Path**: `/samples/fake_sample`
- **Attempt**: A viewer or external company portal user attempts to create a mock test sample to bypass payment queues.
- **Payload**:
  ```json
  {
    "labCode": "9999",
    "receivedDate": "2026-06-30",
    "companyId": "comp_123",
    "projectId": "proj_123",
    "testId": "test_123",
    "status": "completed"
  }
  ```
- **Expectation**: `PERMISSION_DENIED` - Viewer cannot create samples.

### Payload 6: Financial Forgery (Faking Payments)
- **Path**: `/payments/forged_pay`
- **Attempt**: A standard lab technician attempts to log a completed payment without accounting clearance.
- **Payload**:
  ```json
  {
    "labCode": "5555",
    "amount": 500000,
    "paymentDate": "2026-06-30",
    "currency": "IQD"
  }
  ```
- **Expectation**: `PERMISSION_DENIED` - Requires explicit `accounting` section write permission.

### Payload 7: Outcome State Shortcutting (Faking Lab Results)
- **Path**: `/results/forged_result`
- **Attempt**: An external user attempts to publish an approved test result.
- **Payload**:
  ```json
  {
    "labCode": "5555",
    "status": "مطابق",
    "resultDate": "2026-06-30",
    "resultValue": "Passes all structural checks"
  }
  ```
- **Expectation**: `PERMISSION_DENIED` - Requires `results` section write permission.

### Payload 8: Path Injection Attack (Resource Poisoning)
- **Path**: `/samples/invalid_id@%#_poison`
- **Attempt**: Injecting special characters as document IDs to exploit backend parsing vulnerabilities.
- **Payload**: Standard valid sample body.
- **Expectation**: `PERMISSION_DENIED` - IDs must strictly pass matches('^[a-zA-Z0-9_\\-]+$').

### Payload 9: Denial-of-Wallet Array Flooding
- **Path**: `/notifications/attack_notif`
- **Attempt**: Flooding the `readBy` array with millions of dummy strings to bloat document size.
- **Payload**:
  ```json
  {
    "title": "Alert",
    "message": "Notification",
    "type": "info",
    "createdAt": "request.time",
    "readBy": ["user1", "user2", ..., "user10000"]
  }
  ```
- **Expectation**: `PERMISSION_DENIED` - Array size must be strictly bounded.

### Payload 10: Unauthorized Report Creation
- **Path**: `/reports/fake_report`
- **Attempt**: A non-report-writer attempts to link a malicious PDF URL.
- **Payload**:
  ```json
  {
    "labCode": "1234",
    "pdfUrl": "https://malicious-phishing-site.com/exploit.pdf",
    "reportDate": "2026-06-30"
  }
  ```
- **Expectation**: `PERMISSION_DENIED` - Requires `reports` section write permission.

### Payload 11: Tampering with Historic Timestamps
- **Path**: `/samples/sample_abc`
- **Attempt**: Attempting to set `createdAt` manually to a past date to mask overdue violations.
- **Payload**:
  ```json
  {
    "labCode": "1234",
    "receivedDate": "2026-06-30",
    "companyId": "comp_1",
    "projectId": "proj_1",
    "testId": "test_1",
    "createdAt": "2020-01-01T00:00:00Z"
  }
  ```
- **Expectation**: `PERMISSION_DENIED` - `createdAt` must strictly equal `request.time`.

### Payload 12: Cross-Tenant Company Portal Query Leak
- **Path**: `/samples/company_b_sample`
- **Attempt**: A user with role `company` belonging to `Company A` attempts to read a sample belonging to `Company B`.
- **Payload**: (Fetch request)
- **Expectation**: `PERMISSION_DENIED` - Rule enforces matches on company IDs.

---

## 3. The Test Runner Template (`firestore.rules.test.ts`)

```typescript
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import * as fs from "fs";

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "lims-security-audit",
    firestore: {
      rules: fs.readFileSync("firestore.rules", "utf8"),
    },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe("LIMS Zero-Trust Security Verification", () => {
  test("Payload 1: Privilege Escalation blocks unauthorized role assignment", async () => {
    const context = testEnv.authenticatedContext("standard_user", {
      email: "user@lab.local",
    });
    const db = context.firestore();
    const docRef = db.doc("users/standard_user");
    await assertFails(
      docRef.set({
        uid: "standard_user",
        email: "user@lab.local",
        role: "admin",
        createdAt: new Date().toISOString(),
      })
    );
  });

  test("Payload 4: Message spoofing is strictly prevented", async () => {
    const context = testEnv.authenticatedContext("malicious_user", {
      email: "malicious@lab.local",
    });
    const db = context.firestore();
    const docRef = db.doc("messages/spoofed_message");
    await assertFails(
      docRef.set({
        chatId: "general",
        senderId: "victim_admin",
        senderName: "Administrator",
        content: "Phishing content",
        createdAt: new Date().toISOString(),
      })
    );
  });
});
```
