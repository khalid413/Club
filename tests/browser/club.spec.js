import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("club-language", "en"));
});
test("admin workspace, event creation, member login and mobile layout", async ({
    page,
}) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/space");
    await expect(
        page.getByRole("heading", { name: "Sign in", exact: true }),
    ).toBeVisible();
    await page.screenshot({
        path: "test-results/login-desktop.png",
        fullPage: true,
    });
    await page.getByLabel("Email or phone number").fill("admin@gather.test");
    await page.getByLabel("Password", { exact: true }).fill("GatherAdmin!2026");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
        page.getByRole("heading", { name: "Attendance", exact: true }),
    ).toBeVisible();
    await page
        .getByRole("button", { name: /: [1-9][0-9]* check-ins/ })
        .first()
        .click();
    await expect(page.locator("tbody tr").first()).toBeVisible();
    await page.screenshot({
        path: "test-results/attendance-desktop.png",
        fullPage: true,
    });
    await page
        .getByRole("button", { name: "Scan member", exact: true })
        .click();
    await expect(page.getByRole("dialog")).toContainText("Welcome them in");
    await page.getByRole("button", { name: "Close dialog" }).click();
    await page
        .locator(".sidebar nav")
        .getByRole("button", { name: "Account requests" })
        .click();
    await expect(
        page.getByRole("button", { name: "Review" }).first(),
    ).toBeVisible();
    await page.getByRole("button", { name: "Review" }).first().click();
    await expect(page.getByRole("dialog")).toContainText(
        "Approve a membership request",
    );
    await page.getByRole("button", { name: "Close dialog" }).click();
    await page
        .locator(".sidebar nav")
        .getByRole("button", { name: "Events", exact: true })
        .click();
    await expect(page.locator(".event-card")).toHaveCount(3);
    await page.screenshot({
        path: "test-results/events-desktop.png",
        fullPage: true,
    });
    await page
        .getByRole("button", { name: "Create event", exact: true })
        .click();
    await page.getByLabel("Event title").fill("Browser verification event");
    await page
        .getByLabel("Description", { exact: true })
        .fill("Created during browser validation, then removed.");
    await page.getByLabel("Date & time").fill("2027-01-20T18:00");
    await page.getByLabel("Location", { exact: true }).fill("Club room");
    await page.getByRole("button", { name: "Publish event" }).click();
    await expect(
        page.getByRole("heading", { name: "Browser verification event" }),
    ).toBeVisible();
    await page
        .getByRole("button", { name: "Delete Browser verification event" })
        .click();
    await page
        .getByRole("dialog")
        .getByRole("button", { name: "Delete event", exact: true })
        .click();
    await expect(
        page.getByRole("heading", { name: "Browser verification event" }),
    ).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await page
        .locator(".mobile-nav")
        .getByRole("button", { name: "Attendance" })
        .click();
    await expect(page.locator(".mobile-nav")).toBeVisible();
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
        ),
    ).toBeTruthy();
    await page.screenshot({
        path: "test-results/attendance-mobile.png",
        fullPage: true,
    });
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(
        page.getByRole("heading", { name: "Sign in", exact: true }),
    ).toBeVisible();
    await page.getByLabel("Email or phone number").fill("amine@example.com");
    await page
        .getByLabel("Password", { exact: true })
        .fill("GatherMember!2026");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
        page.getByRole("heading", { name: "My space", exact: true }),
    ).toBeVisible();
    await page.screenshot({
        path: "test-results/member-mobile.png",
        fullPage: true,
    });
    await page
        .locator(".mobile-nav")
        .getByRole("button", { name: "My pass" })
        .click();
    await expect(page.getByRole("dialog").locator("svg").first()).toBeVisible();
    await expect(page.getByRole("dialog")).toContainText("Khalid");
    await page.getByRole("button", { name: "Close dialog" }).click();
    await page
        .locator(".mobile-nav")
        .getByRole("button", { name: "Events", exact: true })
        .click();
    await expect(page.locator(".event-card")).toHaveCount(3);
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
        ),
    ).toBeTruthy();
    await page.screenshot({
        path: "test-results/events-mobile.png",
        fullPage: true,
    });
    expect(errors).toEqual([]);
});
test("member QR image is readable by the admin and offline navigation is safe", async ({
    page,
    context,
}, testInfo) => {
    await page.goto("/space");
    await page.getByLabel("Email or phone number").fill("sara@example.com");
    await page
        .getByLabel("Password", { exact: true })
        .fill("GatherMember!2026");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByRole("button", { name: "Show my membership pass" }).click();
    const qrPath = testInfo.outputPath("member-pass.png");
    await page.locator(".ticket-qr").screenshot({ path: qrPath });
    await page.getByRole("button", { name: "Close dialog" }).click();
    await page.locator(".sidebar-user").click();
    await expect(
        page.getByRole("heading", { name: "Sign in", exact: true }),
    ).toBeVisible();
    await page.getByLabel("Email or phone number").fill("admin@gather.test");
    await page.getByLabel("Password", { exact: true }).fill("GatherAdmin!2026");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page
        .getByRole("button", { name: "Scan member", exact: true })
        .click();
    await page.getByLabel("Or scan a saved QR image").setInputFiles(qrPath);
    await expect(page.locator(".toast")).toContainText(
        /Sara Bennani (has already checked in today|checked in successfully)\./,
    );
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const manifest = await (
        await page.request.get("/manifest.webmanifest")
    ).json();
    expect(manifest.display).toBe("standalone");
    for (const icon of manifest.icons)
        expect((await page.request.get(icon.src)).ok()).toBeTruthy();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForFunction(
        () => navigator.serviceWorker.controller !== null,
    );
    const cachedUrls = await page.evaluate(async () => {
        const names = await caches.keys();
        const urls = [];
        for (const name of names) {
            const cache = await caches.open(name);
            urls.push(
                ...(await cache.keys()).map((r) => new URL(r.url).pathname),
            );
        }
        return urls;
    });
    expect(cachedUrls.some((path) => path.startsWith("/api/"))).toBeFalsy();
    await context.setOffline(true);
    await page.goto("/offline-check");
    await expect(
        page.getByRole("heading", { name: "A moment to reconnect." }),
    ).toBeVisible();
    await context.setOffline(false);
});
