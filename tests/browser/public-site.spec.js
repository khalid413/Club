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
        "Les idées nous rassemblent",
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
        "achievements",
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
    await expect(page.locator(".site-hero h1")).toContainText("أفكار تجمعنا");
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
        await page
            .locator(".hero-seal")
            .evaluate((el) => getComputedStyle(el).animationName),
    ).toBe("none");
    expect(errors).toEqual([]);
});

test("admin publishes translated content and photos, then returns between site and space", async ({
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
    await page
        .getByRole("button", { name: "New content", exact: true })
        .click();
    const slug = `browser-news-${Date.now()}`;
    await page.getByLabel("Slug", { exact: true }).fill(slug);
    const titles = {
        fr: "Une nouvelle rencontre " + slug,
        ar: "لقاء جديد " + slug,
        en: "A new gathering " + slug,
    };
    for (const [lang, button] of [
        ["fr", "Français"],
        ["ar", "العربية"],
        ["en", "English"],
    ]) {
        await page.getByRole("button", { name: button, exact: true }).click();
        await page.getByLabel("Title", { exact: true }).fill(titles[lang]);
        await page
            .getByLabel("Summary", { exact: true })
            .fill(titles[lang] + " — club");
        await page
            .getByLabel("Body", { exact: true })
            .fill(titles[lang] + " <script>alert(1)</script>");
    }
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByLabel("Slug", { exact: true })).toBeDisabled();
    await page
        .getByLabel("Upload photo", { exact: true })
        .setInputFiles("public/images/club/club-logo.png");
    await page.locator(".site-media-editor form button").click();
    await expect(page.locator(".site-media-grid img")).toHaveCount(1);
    const media = await page
        .locator(".site-media-grid img")
        .getAttribute("src");
    const guest = await browser.newContext({ baseURL });
    expect((await guest.request.get(media)).status()).toBe(404);
    expect((await guest.request.get("/news/" + slug)).status()).toBe(404);
    await page.getByLabel("Publish", { exact: true }).check();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
        page.locator(".site-content-item").filter({ hasText: titles.en }),
    ).toContainText("Published");
    expect((await guest.request.get(media)).status()).toBe(200);
    const publicPage = await guest.newPage();
    await publicPage.goto("/news/" + slug + "?lang=ar");
    await expect(publicPage.locator("h1")).toHaveText(titles.ar);
    await expect(publicPage.locator(".site-prose")).toContainText(
        "<script>alert(1)</script>",
    );
    await expect(publicPage.locator(".site-prose script")).toHaveCount(0);
    await page.screenshot({
        path: "test-results/public-editor-desktop.png",
        fullPage: true,
    });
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
        page.getByRole("heading", { name: "Attendance.", exact: true }),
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
    await guest.close();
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
        await page
            .getByRole("button", { name: "Team members", exact: true })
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
