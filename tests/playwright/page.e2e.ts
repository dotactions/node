import { expect, test } from "@playwright/test";

test("reaches a web server on the runner", async ({ page }) => {
    await page.goto("/");
    const button = page.getByRole("button");
    await button.click();
    await expect(button).toHaveText("clicked");
});
