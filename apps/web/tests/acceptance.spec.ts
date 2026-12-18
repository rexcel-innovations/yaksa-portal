// Milestone 6 browser journeys (docs/EVIDENCE.md). Needs a running disposable Development stack.
import {test,expect,type Page} from "@playwright/test";
import {randomInt,randomUUID} from "node:crypto";
const base=process.env.BASE_URL||"http://127.0.0.1:3107";
const sideways=(page:Page)=>page.evaluate(()=>document.documentElement.scrollWidth);
const hubTarget="/hub?view=programmes&offer=training";

for(const width of [360,1440]){
  test.describe("Acceptance at "+width,()=>{
    test.use({viewport:{width,height:850}});

    test("T01 home order, language and route",async({page})=>{
      await page.goto(base+"/");
      await expect(page.locator("html")).toHaveAttribute("lang","en");
      await expect(page.locator("header .brand img[src*='crest']")).toBeVisible();
      await expect(page.locator("h1")).toContainText("Yakasai Students");
      await expect(page.getByText("Assisting Students to Achieve Their Aims")).toBeVisible();
      await expect(page.locator("section.hero").getByRole("link",{name:/Discover educational opportunities/}))
        .toHaveAttribute("href","/opportunities");
      expect(await page.locator("header a[href='/membership']").count()).toBeGreaterThan(0);
      const tops=await page.evaluate(()=>["section.hero","#about","#programmes","section.discovery","#news","#join","footer"]
        .map(s=>document.querySelector(s)?.getBoundingClientRect().top??-1));
      expect(tops.every(y=>y>=0)).toBe(true);
      expect(tops).toEqual([...tops].sort((a,b)=>a-b));
      await expect(page.locator("a[href*='zumunta' i]")).toHaveCount(0);
      expect(await page.locator("body").innerText()).not.toMatch(/zumunta/i);
      // Hausa survives a refresh on the home page, the directory and the sign-in page.
      await page.locator("header a.lang").click();
      await expect(page).toHaveURL(/\/\?lang=ha$/);
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("lang","ha");
      await expect(page.locator("h1")).toContainText("Ɗaliban");
      await page.goto(base+"/opportunities?type=internship");
      await page.locator("header a.lang").click();
      await expect(page).toHaveURL(/\/opportunities\?lang=ha&type=internship$/);
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("lang","ha");
      await expect(page.locator("select[name=type]")).toHaveValue("internship");
      await page.goto(base+"/membership?return="+encodeURIComponent(hubTarget));
      await page.getByRole("button",{name:"Hausa"}).click();
      await expect(page.locator("html")).toHaveAttribute("lang","ha");
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("lang","ha");
      expect(new URL(page.url()).searchParams.get("return")).toBe(hubTarget);
    });

    test("T02 labels, focus and no sideways scrolling",async({page})=>{
      for(const path of ["/","/?lang=ha","/opportunities","/opportunities?lang=ha","/opportunities/scholarship?lang=ha",
        "/membership","/membership?lang=ha","/hub?lang=ha"]){
        await page.goto(base+path);
        await page.waitForLoadState("networkidle");
        expect(await sideways(page),path).toBeLessThanOrEqual(width);
        const unlabelled=await page.evaluate(()=>[...document.querySelectorAll("input:not([type=hidden]),select,textarea")]
          .filter(el=>!(el as HTMLInputElement).labels?.length&&!el.getAttribute("aria-label")).length);
        expect(unlabelled,path).toBe(0);
      }
      // The keyboard reaches the discovery action with a visible focus ring, and Enter opens the directory.
      await page.goto(base+"/");
      const discover=page.locator("section.hero a.btn");
      for(let n=0;n<40&&!await discover.evaluate(el=>el===document.activeElement);n++)await page.keyboard.press("Tab");
      await expect(discover).toBeFocused();
      expect(await discover.evaluate(el=>{
        const s=getComputedStyle(el);
        return s.outlineStyle!=="none"&&s.outlineWidth!=="0px"||s.boxShadow!=="none";
      })).toBe(true);
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/opportunities$/);
    });

    test("T03 filters survive a reload and clear",async({page})=>{
      const titles=page.locator(".discovery article h3");
      await page.goto(base+"/opportunities");
      await page.locator("input[name=q]").fill("Kano Learning");
      await page.locator("select[name=type]").selectOption("internship");
      await page.locator("select[name=level]").selectOption("undergraduate");
      await page.locator("form.filters button.btn").click();
      const filtered=/q=Kano(\+|%20)Learning&type=internship&level=undergraduate/;
      await expect(page).toHaveURL(filtered);
      await expect(titles).toHaveText(["Community research internship"]);
      await page.goto(page.url());
      await expect(titles).toHaveText(["Community research internship"]);
      await page.getByRole("link",{name:/View details/}).click();
      await page.getByRole("link",{name:/Back to results/}).click();
      await expect(page).toHaveURL(filtered);
      await expect(titles).toHaveText(["Community research internship"]);
      await page.goto(base+"/opportunities?q=no-such-provider");
      await expect(page.getByText("No matching opportunities")).toBeVisible();
      await page.getByRole("link",{name:"Clear filters"}).click();
      await expect(page).toHaveURL(base+"/opportunities");
      await expect(page.locator("input[name=q]")).toHaveValue("");
      expect(await titles.count()).toBeGreaterThan(0);
      const dates=await page.locator(".discovery article time").evaluateAll(els=>els.map(e=>e.getAttribute("datetime")));
      expect(dates).toEqual([...dates].sort());
      await page.goto(base+"/opportunities?status=all");
      const all=await page.locator("main").innerText();
      expect(all).toContain("School supplies grant");
      for(const hidden of ["Holiday reading club","Exam preparation classes"])expect(all).not.toContain(hidden);
    });

    test("T04 guest provider link and restricted listings",async({page})=>{
      await page.goto(base+"/opportunities/scholarship");
      const provider=page.getByRole("link",{name:/Visit demo provider/});
      await expect(provider).toHaveAttribute("href","/opportunities/scholarship/provider");
      await provider.click();
      await expect(page).toHaveURL(/\/opportunities\/scholarship\/provider$/);
      await expect(page.locator("h1")).toHaveText("Kano Scholars Fund");
      await expect(page.getByText("No application or personal information has been sent.")).toBeVisible();
      expect(await page.locator("main").innerText()).not.toMatch(/YA-[0-9A-F]{16}/);
      for(const slug of ["internship","education-fellowship"]){
        await page.goto(base+"/opportunities/"+slug);
        await expect(page.locator("aside")).toContainText("Members only");
        await expect(page.locator("main a[href^='http'], main a[href$='/provider']")).toHaveCount(0);
        expect((await page.request.get(base+"/opportunities/"+slug+"/provider")).status()).toBe(404);
      }
    });

    test("T08 guest signs in, returns to the form and keeps one receipt",async({page,request})=>{
      // The account is created through the API, so the browser starts as a guest.
      const login="0800"+randomInt(1000000,9999999),password=randomUUID();
      const {token}=await (await request.get(base+"/api/v1/member/csrf")).json();
      expect((await request.post(base+"/api/v1/member/register",{headers:{"X-Yaksa-CSRF":token},data:{login,password}})).ok()).toBe(true);
      page.on("dialog",dialog=>dialog.accept());
      await page.goto(base+"/opportunities/training");
      await page.getByRole("link",{name:/Check eligibility & continue/}).click();
      await expect(page).toHaveURL(/\/hub\?offer=training$/);
      await page.getByRole("link",{name:/Sign in or create an account/}).click();
      await expect(page).toHaveURL(/\/membership\?return=/);
      await page.locator("[name=login]").fill(login);
      await page.locator("[name=password]").fill(password);
      await page.locator("form .btn").first().click();
      await expect(page).toHaveURL(base+hubTarget);
      await expect(page.getByRole("heading",{name:"Digital skills for beginners"})).toBeVisible();
      const fill=async(level:string)=>{
        await page.locator("[name=name]").fill("Demo Browser Applicant");
        await page.locator("[name=school]").fill("Demo school");
        await page.locator("[name=level]").selectOption(level);
        await page.locator("[name=answer0]").fill("Fictional reason for this demo.");
        await page.getByRole("button",{name:"Submit application"}).click();
      };
      await fill("secondary");
      const received=page.getByRole("status").filter({hasText:"Application received"});
      await expect(received).toBeVisible();
      const reference=(await received.innerText()).match(/YA-[0-9A-F]{16}/)![0];
      expect(await sideways(page)).toBeLessThanOrEqual(width);
      await page.goto(base+hubTarget);
      await expect(page.getByText(reference)).toBeVisible();
      await expect(page.getByRole("button",{name:"Submit application"})).toHaveCount(0);
      // A member-only form refuses this non-member.
      await page.goto(base+"/hub?view=programmes&offer=internship");
      await expect(page.getByRole("heading",{name:"Community research internship"})).toBeVisible();
      await fill("undergraduate");
      await expect(page.locator("p[role=alert]")).toHaveText("Check the required membership and study profile.");
    });
  });
}
