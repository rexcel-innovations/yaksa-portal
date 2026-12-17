import { test,expect } from "@playwright/test";

for(const width of [360, 768, 1440]){
 test("Landing and discovery at "+width,async({page})=>{
  await page.setViewportSize({width,height:850});
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:3107");
  await expect(page.locator("html")).toHaveAttribute("lang","en");
  await expect(page.getByText("Undergraduate study grant")).toBeVisible();
  for (const locale of ["en","ha"]){
   if(locale==="ha")await page.getByText("Hausa",{exact:true}).click();
   await page.reload();
   await expect(page.locator("html")).toHaveAttribute("lang",locale);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
   await page.screenshot({path:"test-results/"+locale+width+".png",fullPage:true});
  }
  await page.getByText("Duba damarmakin ilimi").click();
  await expect(page).toHaveURL(/opportunities\?lang=ha/);
  await page.getByRole("link",{name:"Duba bayani"}).first().click();
  await expect(page.getByText("Waɗanda za su iya nema")).toBeVisible();
 });
}
