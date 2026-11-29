import { test, expect } from "@playwright/test";

test.use({ baseURL: process.env.CLUB_TEST_URL || "http://127.0.0.1:8000" });

test("staff recognition, ban, member feedback and administrator reactivation", async ({
    page,
    browser,
}) => {
    test.setTimeout(180000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const baseURL = process.env.CLUB_TEST_URL || "http://127.0.0.1:8000";
    async function login(target, email, password) {
        await target.addInitScript(() =>
            localStorage.setItem("club-language", "en"),
        );
        await target.goto(baseURL + "/space");
        await target.getByLabel("Email or phone number").fill(email);
        await target.getByLabel("Password", { exact: true }).fill(password);
        await target
            .getByRole("button", { name: "Sign in", exact: true })
            .click();
        await expect(target.locator(".sidebar")).toBeVisible();
    }
    const memberContext = await browser.newContext();
    const memberPage = await memberContext.newPage();
    await login(memberPage, "amine@example.com", "GatherMember!2026");
    const memberSession = await memberPage.evaluate(async () =>
        (await fetch("/api/me")).json(),
    );
    await login(page, "admin@gather.test", "GatherAdmin!2026");
    const nav = page.locator(".sidebar nav");
    await nav.getByRole("button", { name: "Norms", exact: true }).click();
    const title = `Helpful contribution ${Date.now()}`;
    await page.getByLabel("Norm title").fill(title);
    await page.getByLabel("Points", { exact: true }).fill("4");
    await page.getByRole("button", { name: "Save norm", exact: true }).click();
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    await nav.getByRole("button", { name: "Users", exact: true }).click();
    const staffRow = page
        .getByRole("row")
        .filter({ hasText: "sara@example.com" });
    await staffRow
        .getByRole("button", { name: "Make staff", exact: true })
        .click();
    await expect(staffRow.locator(".badge")).toHaveText("staff");
    const staffContext = await browser.newContext();
    const staffPage = await staffContext.newPage();
    await login(staffPage, "sara@example.com", "GatherMember!2026");
    await expect(
        staffPage
            .locator(".sidebar nav")
            .getByRole("button", { name: "Norms", exact: true }),
    ).toHaveCount(0);
    async function scan(target) {
        await target
            .getByRole("button", { name: "Scan member", exact: true })
            .click();
        await target
            .getByText("Use a ticket code instead", { exact: true })
            .click();
        await target
            .getByLabel("Ticket code or QR contents")
            .fill(memberSession.ticket.token);
        await target
            .getByRole("button", { name: "Check ticket", exact: true })
            .click();
    }
    await scan(staffPage);
    await expect(staffPage.getByRole("dialog")).toHaveCount(0);
    const attendanceRow = staffPage
        .getByRole("row")
        .filter({ hasText: "amine@example.com" });
    for (let count = 1; count <= 2; count++) {
        await attendanceRow
            .getByRole("button", { name: "Award a star", exact: true })
            .click();
        await staffPage.getByRole("checkbox", { name: `${title} +4` }).check();
        await staffPage
            .getByRole("dialog")
            .getByRole("button", { name: "Award a star", exact: true })
            .click();
        await expect(staffPage.getByRole("dialog")).toHaveCount(0);
        await expect(attendanceRow).toContainText(
            `⭐ ${count} · +${count * 4}`,
        );
    }
    for (let count = 1; count <= 3; count++) {
        await attendanceRow
            .getByRole("button", { name: "Add a remark", exact: true })
            .click();
        await staffPage
            .getByLabel("Describe the incident")
            .fill(`Incident ${count}`);
        await staffPage
            .getByRole("button", { name: "Save remark", exact: true })
            .click();
        await expect(staffPage.getByRole("dialog")).toHaveCount(0);
        await expect(
            attendanceRow.locator(`.remark-level-${count}`),
        ).toBeVisible();
    }
    await scan(staffPage);
    await expect(staffPage.getByRole("dialog")).toContainText(
        "Check-in rejected: this member is banned after three remarks.",
    );
    await memberPage.reload();
    await expect(memberPage.locator(".ban-banner")).toBeVisible();
    await memberPage
        .locator(".sidebar nav")
        .getByRole("button", { name: "Feedback", exact: true })
        .click();
    await memberPage
        .getByLabel("Subject", { exact: true })
        .fill("Please review my ban");
    await memberPage
        .getByLabel("Your feedback")
        .fill("I would like to discuss these incidents.");
    await memberPage
        .getByRole("button", { name: "Send feedback", exact: true })
        .click();
    await expect(
        memberPage.getByText("Please review my ban", { exact: true }),
    ).toBeVisible();
    await nav.getByRole("button", { name: "Feedback", exact: true }).click();
    const complaint = page
        .locator(".history-entry")
        .filter({ hasText: "Please review my ban" });
    await complaint
        .getByLabel("Reply", { exact: true })
        .fill("Reviewed with the member.");
    await complaint
        .getByLabel("Status", { exact: true })
        .selectOption("resolved");
    await complaint
        .getByRole("button", { name: "Save reply", exact: true })
        .click();
    await expect(complaint.locator(".badge")).toHaveText("resolved");
    await nav.getByRole("button", { name: "Members", exact: true }).click();
    await page.getByRole("button", { name: /^Jail/ }).click();
    const jailed = page
        .getByRole("row")
        .filter({ hasText: "amine@example.com" });
    await expect(jailed).toContainText("Banned");
    await page.screenshot({
        path: "test-results/jail-desktop.png",
        fullPage: true,
    });
    await jailed
        .getByRole("button", { name: "Reactivate", exact: true })
        .click();
    await expect(jailed).toHaveCount(0);
    await page
        .getByRole("button", { name: "Leaderboard", exact: true })
        .click();
    const ranked = page
        .getByRole("row")
        .filter({ hasText: "amine@example.com" });
    await expect(ranked).toContainText("0 remarks");
    await ranked.getByRole("button", { name: "History", exact: true }).click();
    await expect(page.getByRole("dialog")).toContainText("2 stars · 8 points");
    await expect(
        page.getByRole("dialog").getByText(/Archived after reactivation/),
    ).toHaveCount(3);
    await page.screenshot({
        path: "test-results/member-history-desktop.png",
        fullPage: true,
    });
    await page
        .getByRole("button", { name: "Close dialog", exact: true })
        .click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page
        .locator(".mobile-nav")
        .getByRole("button", { name: "Norms", exact: true })
        .click();
    await page
        .getByRole("button", { name: "Language / Langue / اللغة", exact: true })
        .click();
    await page.getByRole("menuitemradio", { name: /Français/ }).click();
    await expect(page.getByLabel("Titre de la norme")).toBeVisible();
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
        ),
    ).toBe(true);
    await page.screenshot({
        path: "test-results/norms-mobile.png",
        fullPage: true,
    });
    await page
        .getByRole("button", { name: "Language / Langue / اللغة", exact: true })
        .click();
    await page.getByRole("menuitemradio", { name: /العربية/ }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
        ),
    ).toBe(true);
    expect(errors).toEqual([]);
    await memberContext.close();
    await staffContext.close();
});
