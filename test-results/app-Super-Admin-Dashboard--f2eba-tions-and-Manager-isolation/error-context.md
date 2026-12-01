# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: app.spec.ts >> Super Admin Dashboard E2E >> Login validation, Super Admin flows (Add YT/IG, Settings, Team, Notifications), and Manager isolation
- Location: e2e\app.spec.ts:4:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('YouTube Channels')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('YouTube Channels') with timeout 5000ms
  - waiting for getByText('YouTube Channels')

```

```yaml
- text: S
- heading "Super Admin Dashboard" [level=1]
- paragraph: Sign in to manage YouTube & Instagram channels
- text: Invalid credentials Username
- img
- textbox "admin"
- text: Password
- img
- textbox "••••••••": admin123
- button "Sign In"
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | test.describe('Super Admin Dashboard E2E', () => {
  4   |   test('Login validation, Super Admin flows (Add YT/IG, Settings, Team, Notifications), and Manager isolation', async ({
  5   |     page,
  6   |   }) => {
  7   |     // 1. Wrong password shows error
  8   |     await page.goto('/login');
  9   |     await page.fill('input[placeholder="admin"]', 'admin');
  10  |     await page.fill('input[placeholder="••••••••"]', 'wrongpass');
  11  |     await page.click('button[type="submit"]');
  12  |     await expect(page.getByText('Invalid credentials')).toBeVisible();
  13  | 
  14  |     // 2. Valid Super Admin login
  15  |     await page.fill('input[placeholder="admin"]', 'admin');
  16  |     await page.fill('input[placeholder="••••••••"]', 'admin123');
  17  |     await page.click('button[type="submit"]');
  18  | 
  19  |     // Handle forced password change modal if present
  20  |     const changeModal = page.getByText('Change Default Password');
  21  |     if (await changeModal.isVisible({ timeout: 2000 }).catch(() => false)) {
  22  |       await page.fill('input[placeholder="Current Password"]', 'admin123');
  23  |       await page.fill('input[placeholder="New Password (min 6 chars)"]', 'admin123');
  24  |       await page.click('button:has-text("Update Password")');
  25  |       await expect(changeModal).toBeHidden();
  26  |     }
  27  | 
> 28  |     await expect(page.getByText('YouTube Channels')).toBeVisible();
      |                                                      ^ Error: expect(locator).toBeVisible() failed
  29  |     await expect(page.getByText('Instagram Accounts')).toBeVisible();
  30  | 
  31  |     // 3. Navigate to Settings and add YouTube + Instagram accounts
  32  |     await page.click('a:has-text("Settings")');
  33  |     await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  34  | 
  35  |     // Add YouTube account
  36  |     await page.selectOption('select[aria-label="Platform"]', 'YOUTUBE');
  37  |     await page.fill('input[placeholder="Account Name *"]', 'E2E Test YouTube');
  38  |     await page.selectOption('select[aria-label="Assign Manager"]', { label: 'Giri' });
  39  |     await page.click('button:has-text("Add Account")');
  40  |     await expect(page.getByText('Account added')).toBeVisible();
  41  |     await expect(page.getByText('E2E Test YouTube')).toBeVisible();
  42  |     await expect(page.getByText('Not connected').first()).toBeVisible();
  43  | 
  44  |     // Add Instagram account
  45  |     await page.selectOption('select[aria-label="Platform"]', 'INSTAGRAM');
  46  |     await page.fill('input[placeholder="Account Name *"]', 'E2E Test Instagram');
  47  |     await page.click('button:has-text("Add Account")');
  48  |     await expect(page.getByText('Account added')).toBeVisible();
  49  |     await expect(page.getByText('E2E Test Instagram')).toBeVisible();
  50  | 
  51  |     // Save Settings
  52  |     await page.click('button:has-text("Save Settings")');
  53  |     await expect(page.getByText('Settings saved')).toBeVisible();
  54  | 
  55  |     // Trigger 12:00 PM notification check
  56  |     await page.click('button:has-text("Send 12:00 PM check now")');
  57  |     await expect(page.getByText(/Sent \d+ notification/)).toBeVisible();
  58  | 
  59  |     // Open Notification Bell
  60  |     await page.click('button[title="Notifications"]');
  61  |     await expect(page.getByText('Notifications', { exact: true })).toBeVisible();
  62  | 
  63  |     // 4. Go to Dashboard and verify new accounts appear immediately
  64  |     await page.click('a:has-text("Dashboard")');
  65  |     await expect(page.getByText('E2E Test YouTube')).toBeVisible();
  66  |     await expect(page.getByText('E2E Test Instagram')).toBeVisible();
  67  |     await expect(page.getByText('Waiting for connection').first()).toBeVisible();
  68  | 
  69  |     // Click card -> Insights page -> Back button
  70  |     await page.click('text=E2E Test YouTube');
  71  |     await expect(page.getByRole('button', { name: 'Back' })).toBeVisible();
  72  |     await page.click('button:has-text("Back")');
  73  | 
  74  |     // 5. Team page: create & delete manager
  75  |     await page.click('a:has-text("Team")');
  76  |     await page.fill('input[placeholder="Full Name"]', 'Test Manager');
  77  |     await page.fill('input[placeholder="Username"]', 'testmgr');
  78  |     await page.fill('input[placeholder="Password (min 6 chars)"]', 'pass123');
  79  |     await page.click('button:has-text("Create Manager")');
  80  |     await expect(page.getByText('Test Manager')).toBeVisible();
  81  | 
  82  |     // Delete Test Manager with confirmation
  83  |     page.once('dialog', (d) => d.accept());
  84  |     await page.locator('button[title="Delete Manager"]').last().click();
  85  | 
  86  |     // 6. Clean up E2E accounts in Settings
  87  |     await page.click('a:has-text("Settings")');
  88  |     page.on('dialog', (d) => d.accept());
  89  |     const deleteBtns = page.locator('button[title="Delete account"]');
  90  |     while ((await deleteBtns.count()) > 0) {
  91  |       await deleteBtns.first().click();
  92  |       await page.waitForTimeout(300);
  93  |     }
  94  | 
  95  |     // 7. Logout & login as Manager (giri / pass123)
  96  |     await page.click('button[title="Logout"]');
  97  |     await expect(page).toHaveURL(/\/login/);
  98  |     await page.fill('input[placeholder="admin"]', 'giri');
  99  |     await page.fill('input[placeholder="••••••••"]', 'pass123');
  100 |     await page.click('button[type="submit"]');
  101 |     await expect(page.getByText('Welcome, Giri')).toBeVisible();
  102 |   });
  103 | });
  104 | 
```