import type { Page } from '@playwright/test';
import { expect } from '../fixtures';

export class AuthPage {
  constructor(private page: Page) {}

  async gotoLogin() {
    await this.page.goto('/login');
    await expect(this.page.getByRole('heading')).toContainText('Вход');
  }

  // Регистрация больше не используется — вход через Magic Link

  async loginViaMagicLink(email: string) {
    await this.gotoLogin();
    await this.page.getByLabel('Email').click();
    await this.page.getByLabel('Email').fill(email);
    await this.page.getByRole('button', { name: 'Создать Magic Link' }).click();
    await this.expectToastToContain('Magic link создан');
    const magicLink = await this.page
      .getByRole('link', { name: /http:\/\/|https:\/\// })
      .first();
    await magicLink.click();
  }

  async logoutViaMagicLink(email: string) {
    await this.loginViaMagicLink(email);
    await this.page.waitForURL('/');

    await this.openSidebar();

    const userNavButton = this.page.getByTestId('user-nav-button');
    await expect(userNavButton).toBeVisible();

    await userNavButton.click();
    const userNavMenu = this.page.getByTestId('user-nav-menu');
    await expect(userNavMenu).toBeVisible();

    const authMenuItem = this.page.getByTestId('user-nav-item-auth');
    await expect(authMenuItem).toContainText('Выйти');

    await authMenuItem.click();

    const userEmail = this.page.getByTestId('user-email');
    await expect(userEmail).toContainText('Гость');
  }

  async expectToastToContain(text: string) {
    await expect(this.page.getByTestId('toast')).toContainText(text);
  }

  async openSidebar() {
    const sidebarToggleButton = this.page.getByTestId('sidebar-toggle-button');
    await sidebarToggleButton.click();
  }
}
