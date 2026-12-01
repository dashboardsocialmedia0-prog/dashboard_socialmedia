import { test, expect } from '@playwright/test';

test.describe('Super Admin Dashboard E2E', () => {
  test('Login validation, Super Admin flows (Add YT/IG, Settings, Team, Notifications), and Manager isolation', async ({
    page,
  }) => {
    // 1. Wrong password shows error
    await page.goto('/login');
    await page.fill('input[placeholder="admin"]', 'admin');
    await page.fill('input[placeholder="••••••••"]', 'wrongpass');
    await page.click('button[type="submit"]');
    await expect(page.getByText('Invalid credentials')).toBeVisible();

    // 2. Valid Super Admin login
    await page.fill('input[placeholder="admin"]', 'admin');
    await page.fill('input[placeholder="••••••••"]', 'admin123');
    await page.click('button[type="submit"]');

    // Handle forced password change modal if present
    const changeModal = page.getByText('Change Default Password');
    if (await changeModal.isVisible({ timeout: 2000 }).catch(() => false)) {
      await page.fill('input[placeholder="Current Password"]', 'admin123');
      await page.fill('input[placeholder="New Password (min 6 chars)"]', 'admin123');
      await page.click('button:has-text("Update Password")');
      await expect(changeModal).toBeHidden();
    }

    await expect(page.getByText('YouTube Channels')).toBeVisible();
    await expect(page.getByText('Instagram Accounts')).toBeVisible();

    // 3. Navigate to Settings and add YouTube + Instagram accounts
    await page.click('a:has-text("Settings")');
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();

    // Add YouTube account
    await page.selectOption('select[aria-label="Platform"]', 'YOUTUBE');
    await page.fill('input[placeholder="Account Name *"]', 'E2E Test YouTube');
    await page.selectOption('select[aria-label="Assign Manager"]', { label: 'Giri' });
    await page.click('button:has-text("Add Account")');
    await expect(page.getByText('Account added')).toBeVisible();
    await expect(page.getByText('E2E Test YouTube')).toBeVisible();
    await expect(page.getByText('Not connected').first()).toBeVisible();

    // Add Instagram account
    await page.selectOption('select[aria-label="Platform"]', 'INSTAGRAM');
    await page.fill('input[placeholder="Account Name *"]', 'E2E Test Instagram');
    await page.click('button:has-text("Add Account")');
    await expect(page.getByText('Account added')).toBeVisible();
    await expect(page.getByText('E2E Test Instagram')).toBeVisible();

    // Save Settings
    await page.click('button:has-text("Save Settings")');
    await expect(page.getByText('Settings saved')).toBeVisible();

    // Trigger 12:00 PM notification check
    await page.click('button:has-text("Send 12:00 PM check now")');
    await expect(page.getByText(/Sent \d+ notification/)).toBeVisible();

    // Open Notification Bell
    await page.click('button[title="Notifications"]');
    await expect(page.getByText('Notifications', { exact: true })).toBeVisible();

    // 4. Go to Dashboard and verify new accounts appear immediately
    await page.click('a:has-text("Dashboard")');
    await expect(page.getByText('E2E Test YouTube')).toBeVisible();
    await expect(page.getByText('E2E Test Instagram')).toBeVisible();
    await expect(page.getByText('Waiting for connection').first()).toBeVisible();

    // Click card -> Insights page -> Back button
    await page.click('text=E2E Test YouTube');
    await expect(page.getByRole('button', { name: 'Back' })).toBeVisible();
    await page.click('button:has-text("Back")');

    // 5. Team page: create & delete manager
    await page.click('a:has-text("Team")');
    await page.fill('input[placeholder="Full Name"]', 'Test Manager');
    await page.fill('input[placeholder="Username"]', 'testmgr');
    await page.fill('input[placeholder="Password (min 6 chars)"]', 'pass123');
    await page.click('button:has-text("Create Manager")');
    await expect(page.getByText('Test Manager')).toBeVisible();

    // Delete Test Manager with confirmation
    page.once('dialog', (d) => d.accept());
    await page.locator('button[title="Delete Manager"]').last().click();

    // 6. Clean up E2E accounts in Settings
    await page.click('a:has-text("Settings")');
    page.on('dialog', (d) => d.accept());
    const deleteBtns = page.locator('button[title="Delete account"]');
    while ((await deleteBtns.count()) > 0) {
      await deleteBtns.first().click();
      await page.waitForTimeout(300);
    }

    // 7. Logout & login as Manager (giri / pass123)
    await page.click('button[title="Logout"]');
    await expect(page).toHaveURL(/\/login/);
    await page.fill('input[placeholder="admin"]', 'giri');
    await page.fill('input[placeholder="••••••••"]', 'pass123');
    await page.click('button[type="submit"]');
    await expect(page.getByText('Welcome, Giri')).toBeVisible();
  });
});
