import { test, expect } from "@playwright/test";

test("generate, filter, read, preview, retry delivery, and reopen a saved edition", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "The Daily Brief." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Business" }).click();
  await page.getByRole("button", { name: "Health" }).click();
  await page.getByRole("button", { name: "Generate digest" }).click();
  await expect(page).toHaveURL(/#edition\/\d+$/);
  const id = page.url().split("/").pop();
  await expect(page.locator(".story")).toHaveCount(3);
  await expect(page.getByText("Headline only")).toHaveCount(2);
  await page.getByRole("button", { name: "Science" }).click();
  await expect(page.locator(".story")).toHaveCount(1);
  await expect(
    page.getByRole("link", { name: "Science fixture headline" }),
  ).toHaveAttribute("href", "https://example.org/science");
  await page.getByRole("button", { name: "Preview email" }).click();
  const frame = page.frameLocator("iframe");
  await expect(frame.locator("article")).toHaveCount(3);
  await expect(frame.locator("script")).toHaveCount(0);
  await page.getByLabel("Recipient email").fill("retry@example.org");
  await page.getByRole("button", { name: "Send this digest" }).click();
  await expect(page.getByRole("alert")).toContainText("Gmail rejected");
  await page.getByRole("button", { name: "Send this digest" }).click();
  await expect(page.getByRole("status")).toContainText("Gmail accepted");
  const mail = await (await request.get("/__test__/mail")).json();
  expect(mail.at(-1).html).toEqual(
    await (await request.get("/api/editions/" + id + "/preview")).text(),
  );
  await page.getByRole("button", { name: "Close preview" }).click();
  await page.getByRole("link", { name: "All editions" }).click();
  await page
    .getByRole("combobox", { name: "Topic", exact: true })
    .selectOption("business");
  await expect(page.getByText("No matching editions")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.locator(".edition-row").first().click();
  await page.reload();
  await expect(page.locator(".story")).toHaveCount(3);
});

test("a failed generation leaves the archive intact and the phone layout fits", async ({
  page,
  request,
}) => {
  const before = await (await request.get("/api/editions")).json();
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  for (const name of ["Technology", "Business", "Science", "Health"])
    await page.getByRole("button", { name, exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Generate digest" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Health", exact: true }).click();
  await page.getByRole("button", { name: "Generate digest" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Groq could not complete",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(await (await request.get("/api/editions")).json()).toEqual(before);
});

test("repeat delivery requests send only once and other origins cannot send", async ({
  request,
}) => {
  const created = await request.post("/api/editions", {
    data: { topics: ["technology"] },
  });
  expect(created.status()).toBe(201);
  const url = "/api/editions/" + (await created.json()).id + "/send";
  const data = {
    recipient: "repeat@example.org",
    request_id: "2748fc95-e090-4d88-83c5-e2e7b546d020",
  };
  expect(
    (
      await request.post(url, {
        data,
        headers: { origin: "https://example.org" },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post(url, { data: { ...data, recipient: "invalid" } })
    ).status(),
  ).toBe(422);
  expect((await request.post(url, { data })).ok()).toBe(true);
  expect((await request.post(url, { data })).ok()).toBe(true);
  const sent = await (await request.get("/__test__/mail")).json();
  expect(sent.filter((m) => m.recipient === data.recipient)).toHaveLength(1);
});
