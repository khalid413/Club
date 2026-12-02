import { test, expect } from "@playwright/test";

test("French and Arabic preserve registration input and show the chosen circular photo", async ({
    page,
}, testInfo) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.goto("/space");
    await expect(page).toHaveTitle(/Club/);
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await page.getByRole("button", { name: "Rejoindre le club" }).click();
    await expect(page.getByPlaceholder("Ex. Khalid")).toBeVisible();
    await page.getByLabel("Nom complet").fill("Khalid");
    await page
        .getByLabel("Photo de profil")
        .setInputFiles("public/app-icons/icon-192.png");
    const image = page.getByAltText("Aperçu de votre photo");
    await expect(image).toBeVisible();
    expect(
        await image.evaluate((element) => element.naturalWidth),
    ).toBeGreaterThan(0);
    const photoBounds = await image.boundingBox();
    const nameBounds = await page.getByLabel("Nom complet").boundingBox();
    expect(photoBounds.y + photoBounds.height).toBeLessThan(nameBounds.y);
    await page.screenshot({
        path: testInfo.outputPath("registration-fr-desktop.png"),
        fullPage: true,
    });
    await page
        .getByRole("button", { name: "Language / Langue / اللغة", exact: true })
        .click();
    await page.getByRole("menuitemradio", { name: /العربية/ }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByLabel("الاسم الكامل")).toHaveValue("Khalid");
    await expect(page.getByAltText("معاينة صورتك")).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
        ),
    ).toBeTruthy();
    await page.screenshot({
        path: testInfo.outputPath("registration-ar-mobile.png"),
        fullPage: true,
    });
    await page.getByLabel("الصورة الشخصية").setInputFiles({
        name: "invalid.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("not a photo"),
    });
    await expect(page.getByRole("alert")).toContainText("اختر صورة");
    await expect(page.getByAltText("معاينة صورتك")).toHaveCount(0);
    await page
        .getByLabel("الصورة الشخصية")
        .setInputFiles("public/app-icons/icon-192.png");
    await page
        .getByLabel("البريد الإلكتروني", { exact: true })
        .fill("khalid@example.com");
    await page.getByLabel(/^رقم الهاتف/).fill("+212611111111");
    await page.route("**/api/register", (route) =>
        route.fulfill({
            status: 422,
            contentType: "application/json",
            body: JSON.stringify({
                errors: { email: ["The email has already been taken."] },
            }),
        }),
    );
    await page
        .getByRole("button", { name: "إنشاء بطاقتي", exact: true })
        .click();
    await expect(page.getByRole("alert")).toContainText(
        "البريد الإلكتروني مستخدم بالفعل.",
    );
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(
        page.getByRole("heading", { name: "تسجيل الدخول", exact: true }),
    ).toBeVisible();
    await page
        .getByRole("button", { name: "Language / Langue / اللغة", exact: true })
        .click();
    await page.getByRole("menuitemradio", { name: /Français/ }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(
        page.getByRole("heading", { name: "Se connecter", exact: true }),
    ).toBeVisible();
    expect(errors).toEqual([]);
});

test("Arabic admin workspace mirrors navigation and translates events and dialogs", async ({
    page,
}, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/space");
    await page
        .getByRole("button", { name: "Language / Langue / اللغة", exact: true })
        .click();
    await page.getByRole("menuitemradio", { name: /العربية/ }).click();
    await page
        .getByLabel("البريد الإلكتروني أو الهاتف")
        .fill("admin@gather.test");
    await page
        .getByLabel("كلمة المرور", { exact: true })
        .fill("GatherAdmin!2026");
    await page
        .getByRole("button", { name: "تسجيل الدخول", exact: true })
        .click();
    await expect(
        page.getByRole("heading", { name: "الحضور", exact: true }),
    ).toBeVisible();
    await expect(page.locator("tbody tr").first()).toBeVisible();
    const sidebar = await page.locator(".sidebar").boundingBox();
    expect(sidebar.x + sidebar.width).toBe(1440);
    await page.screenshot({
        path: testInfo.outputPath("attendance-ar-desktop.png"),
        fullPage: true,
    });
    await page
        .locator(".sidebar nav")
        .getByRole("button", { name: "الفعاليات", exact: true })
        .click();
    await expect(
        page.getByRole("button", { name: "إنشاء فعالية", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".countdown").first()).toContainText("متبقٍ");
    await page
        .getByRole("button", { name: "إنشاء فعالية", exact: true })
        .click();
    await page.getByLabel("عنوان الفعالية").fill("لقاء النادي");
    await page.getByRole("button", { name: "إغلاق", exact: true }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page
        .locator(".mobile-nav")
        .getByRole("button", { name: "الحضور", exact: true })
        .click();
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
        ),
    ).toBeTruthy();
    await page.screenshot({
        path: testInfo.outputPath("attendance-ar-mobile.png"),
        fullPage: true,
    });
    await page
        .getByRole("button", { name: "Language / Langue / اللغة", exact: true })
        .click();
    await page.getByRole("menuitemradio", { name: /Français/ }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(
        page.getByRole("heading", { name: "Présences", exact: true }),
    ).toBeVisible();
    await page
        .getByRole("button", { name: "Language / Langue / اللغة", exact: true })
        .click();
    await page.getByRole("menuitemradio", { name: /العربية/ }).click();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForFunction(
        () => navigator.serviceWorker.controller !== null,
    );
    await page.context().setOffline(true);
    await page.goto("/offline-check");
    await expect(
        page.getByRole("heading", { name: "لحظة لنعود إلى التواصل." }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await page.context().setOffline(false);
});
