import { test, expect } from "@playwright/test";
const baseURL = process.env.CLUB_TEST_URL || "http://127.0.0.1:8000";
test.use({ baseURL });

test("public pages, three languages, albums and registration entry", async ({
    page,
}) => {
    test.setTimeout(90000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/?lang=fr");
    await expect(page.locator(".site-hero h1")).toContainText(
        "Le club où les jeunes apprennent",
    );
    const language = page.getByRole("button", {
        name: "Language / Langue / اللغة",
        exact: true,
    });
    await language.focus();
    await page.keyboard.press("ArrowDown");
    await expect(
        page.getByRole("menuitemradio", { name: /Français/ }),
    ).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(
        page.getByRole("menuitemradio", { name: /العربية/ }),
    ).toBeFocused();
    await page.screenshot({ path: "test-results/language-menu-desktop.png" });
    await page.keyboard.press("Escape");
    await expect(language).toBeFocused();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await language.click();
    await page.locator(".site-hero h1").click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await page.waitForTimeout(1100);
    await page.screenshot({ path: "test-results/public-home-desktop.png" });
    for (const path of [
        "about",
        "programs",
        "activities",
        "albums",
        "news",
        "contact",
        "privacy",
    ]) {
        const response = await page.goto(`/${path}?lang=fr`);
        expect(response.status()).toBe(200);
        await expect(page.locator("main h1")).toBeVisible();
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
            ),
        ).toBe(true);
    }
    await page.goto("/albums/rencontres-du-club?lang=en");
    await page.locator(".site-gallery button").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Next photo", exact: true }).click();
    await expect(page.getByRole("dialog")).toContainText("2 / 9");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?lang=ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator(".site-hero h1")).toContainText(
        "النادي الذي يتعلم فيه الشباب",
    );
    await page.waitForTimeout(1100);
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
        ),
    ).toBe(true);
    await page.screenshot({ path: "test-results/public-home-ar-mobile.png" });
    await page.getByRole("button", { name: "القائمة", exact: true }).click();
    await expect(page.locator("#site-navigation")).toBeVisible();
    await page
        .getByRole("button", { name: "Language / Langue / اللغة", exact: true })
        .click();
    await page.getByRole("menuitemradio", { name: /English/ }).click();
    await page
        .locator("#site-navigation")
        .getByRole("link", { name: "Join the club", exact: true })
        .click();
    await expect(page).toHaveURL(/\/space\?.*register=1/);
    await expect(page.getByLabel("Full name", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "View website", exact: true }).click();
    await expect(page.locator(".site-hero")).toBeVisible();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await expect(page.locator(".site-hero")).toBeVisible();
    expect(
        await page.evaluate(
            () => getComputedStyle(document.documentElement).scrollBehavior,
        ),
    ).toBe("auto");
    expect(errors).toEqual([]);
});

test("admin manages only the team and returns between site and space", async ({
    page,
    browser,
}) => {
    test.setTimeout(120000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/space?lang=en");
    await expect(page.locator(".auth-story .brand img")).toHaveAttribute(
        "src",
        "/images/club/club-logo.png",
    );
    await page.getByLabel("Email or phone number").fill("admin@gather.test");
    await page.getByLabel("Password", { exact: true }).fill("GatherAdmin!2026");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page
        .locator(".sidebar nav")
        .getByRole("button", { name: "Public website", exact: true })
        .click();
    await expect(
        page.getByRole("button", { name: "New content", exact: true }),
    ).toHaveCount(0);
    await expect(
        page.getByRole("button", { name: "Settings", exact: true }),
    ).toHaveCount(0);
    await expect(
        page.getByRole("button", { name: "Add team member", exact: true }),
    ).toBeVisible();
    await page
        .locator(".topbar")
        .getByRole("link", { name: "View website", exact: true })
        .click();
    await expect(page.locator(".site-hero")).toBeVisible();
    await page
        .locator(".site-header-actions")
        .getByRole("link", { name: "My space", exact: true })
        .first()
        .click();
    await expect(page.locator(".sidebar")).toBeVisible();
    await expect(
        page.getByRole("heading", { name: "Attendance", exact: true }),
    ).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await page
        .locator(".topbar")
        .getByRole("link", { name: "View website", exact: true })
        .click();
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await page
        .locator("#site-navigation")
        .getByRole("link", { name: "My space", exact: true })
        .first()
        .click();
    await expect(page.locator(".mobile-nav")).toBeVisible();
    expect(errors).toEqual([]);
});

test("only unlimited public events appear and activity layout mirrors in Arabic", async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/activities?lang=en");
    await expect(page.locator(".site-card")).toHaveCount(1);
    await expect(page.locator(".site-card")).toContainText(
        "Ideas worth sharing",
    );
    await expect(page.locator("main")).not.toContainText(
        "Slow mornings, good company",
    );
    await page.locator(".site-card h3 a").click();
    const url = new URL(page.url());
    for (const language of ["en", "fr", "ar"]) {
        url.searchParams.set("lang", language);
        await page.goto(url.toString());
        await expect(page.locator(".activity-heading h1")).toHaveText(
            "Ideas worth sharing",
        );
        await expect(page.locator(".activity-facts")).toContainText(
            "The workshop room",
        );
        const text = await page.locator(".activity-heading").boundingBox();
        const picture = await page.locator(".activity-visual").boundingBox();
        expect(
            language === "ar" ? picture.x < text.x : picture.x > text.x,
        ).toBe(true);
        await page.screenshot({
            path: `test-results/activity-${language}.png`,
            fullPage: true,
        });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
        ),
    ).toBe(true);
    await page.screenshot({
        path: "test-results/activity-mobile.png",
        fullPage: true,
    });
});

test("About editor saves team photos and carousel loops through a dynamic seven-member team", async ({
    page,
}) => {
    test.setTimeout(90000);
    await page.goto("/space?lang=en");
    await page.getByLabel("Email or phone number").fill("admin@gather.test");
    await page.getByLabel("Password", { exact: true }).fill("GatherAdmin!2026");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.locator(".sidebar")).toBeVisible();
    const ids = await page.evaluate(async () => {
        const ids = [];
        for (let i = 0; i < 7; i++) {
            const translations = Object.fromEntries(
                ["fr", "ar", "en"].map((lang) => [
                    lang,
                    {
                        title: "Team " + i,
                        summary: "Coordinator",
                        body: "Helping young people build ideas together.",
                    },
                ]),
            );
            const r = await fetch("/api/admin/site/content", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                    "X-CSRF-TOKEN": document.querySelector(
                        'meta[name="csrf-token"]',
                    ).content,
                },
                body: JSON.stringify({
                    kind: "team",
                    slug: "test-team-" + Date.now() + "-" + i,
                    published: true,
                    position: i,
                    translations,
                }),
            });
            if (!r.ok) throw Error("Could not create team fixture");
            ids.push((await r.json()).id);
        }
        return ids;
    });
    try {
        await page
            .locator(".sidebar nav")
            .getByRole("button", { name: "Public website", exact: true })
            .click();
        await expect(
            page.getByRole("button", { name: "Add team member", exact: true }),
        ).toBeVisible();
        await page
            .locator(".site-content-list button")
            .filter({ hasText: "Team 0" })
            .click();
        await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
            "Team 0",
        );
        await expect(
            page.getByRole("textbox", { name: "Role", exact: true }),
        ).toHaveValue("Coordinator");
        await page
            .locator(".team-profile-form input[type=file]")
            .setInputFiles("public/images/club/club-logo.png");
        await page
            .getByRole("button", { name: "Save member", exact: true })
            .click();
        await expect(page.getByRole("status")).toContainText(
            "Member published.",
        );
        await expect(page.locator(".team-admin-photo img")).toBeVisible();
        await page.screenshot({
            path: "test-results/about-editor.png",
            fullPage: true,
        });
        await page.goto("/about?lang=en");
        await page.locator(".team-carousel").scrollIntoViewIfNeeded();
        await expect(
            page.locator(".team-group[aria-hidden=false] .team-card"),
        ).toHaveCount(3);
        await expect(page.locator(".team-controls > span")).toHaveText("1 / 3");
        await expect(page.locator(".team-controls > span")).toHaveText(
            "2 / 3",
            { timeout: 7500 },
        );
        await page
            .getByRole("button", { name: "Next team members", exact: true })
            .click();
        await expect(page.locator(".team-controls > span")).toHaveText("3 / 3");
        await page.waitForTimeout(1000);
        await page
            .getByRole("button", { name: "Next team members", exact: true })
            .click();
        await expect(page.locator(".team-track")).toHaveCSS(
            "transform",
            "matrix(1, 0, 0, 1, 0, 0)",
            { timeout: 3000 },
        );
        await expect(
            page.locator(".team-group[aria-hidden=false] h3").first(),
        ).toHaveText("Team 0");
        const portrait = await page
            .locator(".team-group[aria-hidden=false] .team-portrait")
            .first()
            .boundingBox();
        const name = await page
            .locator(".team-group[aria-hidden=false] h3")
            .first()
            .boundingBox();
        expect(name.y).toBeGreaterThanOrEqual(portrait.y + portrait.height);
        await page.screenshot({ path: "test-results/team-desktop.png" });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("/about?lang=ar");
        await page.locator(".team-carousel").scrollIntoViewIfNeeded();
        await expect(
            page.locator(".team-group[aria-hidden=false] .team-card"),
        ).toHaveCount(2);
        await expect(page.locator(".team-controls > span")).toHaveText("1 / 4");
        const cdp = await page.context().newCDPSession(page);
        const windowBox = await page.locator(".team-window").boundingBox();
        const y = Math.max(150, windowBox.y + 50);
        async function swipe(from, to, vertical = 0) {
            await cdp.send("Input.dispatchTouchEvent", {
                type: "touchStart",
                touchPoints: [{ x: from, y }],
            });
            await cdp.send("Input.dispatchTouchEvent", {
                type: "touchMove",
                touchPoints: [{ x: to, y: y + vertical }],
            });
            await cdp.send("Input.dispatchTouchEvent", {
                type: "touchEnd",
                touchPoints: [],
            });
        }
        await swipe(310, 90);
        await expect(page.locator(".team-controls > span")).toHaveText("2 / 4");
        await swipe(90, 310);
        await expect(page.locator(".team-controls > span")).toHaveText("1 / 4");
        await swipe(90, 310);
        await expect(page.locator(".team-controls > span")).toHaveText("4 / 4");
        await swipe(200, 205, 80);
        await expect(page.locator(".team-controls > span")).toHaveText("4 / 4");
        await cdp.detach();
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
            ),
        ).toBe(true);
        await expect(page.locator(".site-footer")).toContainText(
            "Created by Khalid",
        );
        await page.screenshot({ path: "test-results/team-ar-mobile.png" });
    } finally {
        await page.goto("/space?lang=en");
        await page.evaluate(async (ids) => {
            for (const id of ids)
                await fetch("/api/admin/site/content/" + id, {
                    method: "DELETE",
                    headers: {
                        Accept: "application/json",
                        "X-CSRF-TOKEN": document.querySelector(
                            'meta[name="csrf-token"]',
                        ).content,
                    },
                });
        }, ids);
    }
});

test("fixed pages and ZIP albums remain available when the dynamic feed fails", async ({
    page,
}) => {
    await page.route("**/api/public/site", (route) =>
        route.fulfill({ status: 503, body: "Unavailable" }),
    );
    await page.goto("/about?lang=fr");
    await expect(page.locator(".editorial-grid h2")).toHaveText([
        "Notre mission",
        "Notre vision",
        "Nos valeurs",
    ]);
    await page.goto("/albums/rencontres-du-club?lang=en");
    await expect(page.locator(".site-gallery img")).toHaveCount(9);
    await expect(page.locator(".site-gallery img").first()).toHaveAttribute(
        "src",
        /images\/club/,
    );
    await page.locator(".site-gallery button").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
});

test("mobile header keeps Join visible, groups navigation and follows scroll direction", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?lang=en");
    await expect(page.locator(".mobile-header-account")).toBeVisible();
    await expect(page.locator(".mobile-header-account")).toHaveText("Join");
    await expect(page.locator(".site-brand > span")).toBeHidden();
    await expect(page.locator(".locale-trigger > span")).toBeHidden();
    await page.evaluate(() => window.scrollTo(0, 450));
    await expect(page.locator(".site-header")).toHaveClass(/is-scroll-hidden/);
    await page.evaluate(() => window.scrollTo(0, 300));
    await expect(page.locator(".site-header")).not.toHaveClass(
        /is-scroll-hidden/,
    );
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await expect(page.locator(".mobile-menu-primary a")).toHaveText([
        "Home",
        "Programs",
        "Events",
        "Albums",
        "About",
        "Contact",
        "News",
    ]);
    await page.screenshot({ path: "test-results/public-mobile-menu-en.png" });
    await page
        .locator(".mobile-menu-primary")
        .getByRole("link", { name: "Programs", exact: true })
        .click();
    await expect(page).toHaveURL(/programs\?lang=en/);
    await expect(page.locator("#site-navigation")).toBeHidden();
    await page.goto("/?lang=ar");
    await page.getByRole("button", { name: "القائمة", exact: true }).click();
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
        ),
    ).toBe(true);
    await page.screenshot({ path: "test-results/public-mobile-menu-ar.png" });
    await page.keyboard.press("Escape");
    await expect(page.locator("#site-navigation")).toBeHidden();
    for (const width of [320, 360, 768]) {
        await page.setViewportSize({ width, height: 844 });
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
            ),
        ).toBe(true);
        await expect(page.locator(".mobile-header-account")).toBeVisible();
    }
});
