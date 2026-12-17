import {test,expect} from "@playwright/test";
const base=process.env.BASE_URL||"http://127.0.0.1:3107";
for(const width of [360,768,1440]){
  test("Programme approvals at "+width,async({page})=>{
    const password=process.env.DEMO_OFFICER_PASSWORD;
    test.skip(!password,"Development officer account required");
    await page.setViewportSize({width,height:850});
    await page.goto(base+"/membership?return=%2Fhub%3Fview%3Dgovernance");
    await page.locator('[name="login"]').fill("08000000003");
    await page.locator('[name="password"]').fill(password!);
    await page.locator("form .btn").first().click();
    await expect(page).toHaveURL(/admin\/approvals$/);
    await expect(page.locator(".records")).toBeVisible();
    await expect(page.locator(".officeTop")).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if(width<=1050)await page.locator(".officeToggle").click();
    await page.locator("#officerNav").getByRole("link",{name:"Programmes"}).click();
    await page.getByRole("link",{name:/New proposal/}).click();
    await expect(page.getByRole("button",{name:"Save draft"})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
