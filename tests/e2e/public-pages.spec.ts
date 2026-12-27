import {expect,test} from "@playwright/test";

const publicRoutes=[
  "/",
  "/discover",
  "/login",
  "/signup",
  "/for-writers",
  "/help",
  "/competitions",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
  "/categories/romance",
  "/categories/african-stories",
  "/categories/horror"
];

for(const route of publicRoutes){
  test(`public route loads: ${route}`,async({page})=>{
    const response=await page.goto(route,{waitUntil:"domcontentloaded"});
    expect(response, `No document response for ${route}`).not.toBeNull();
    expect(response!.status(),`Unexpected HTTP status for ${route}`).toBeLessThan(400);
    await expect(page.locator("body")).not.toBeEmpty();
    await expect(page.locator("body")).not.toContainText(/application error|internal server error|unhandled runtime error/i);
  });
}

test("homepage exposes primary discovery and account navigation",async({page})=>{
  await page.goto("/");
  await expect(page.locator("body")).toContainText(/discover/i);
  await expect(page.locator('a[href="/login"],a[href="/signup"]').first()).toBeVisible();
});

test("login and signup pages render usable forms",async({page})=>{
  for(const route of ["/login","/signup"]){
    await page.goto(route);
    await expect(page.locator("form").first()).toBeVisible();
    await expect(page.locator('input[type="email"],input[name*="email" i]').first()).toBeVisible();
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
  }
});
