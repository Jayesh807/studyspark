import { test } from "node:test";
import assert from "node:assert/strict";
import {active, visible, detect, defaults, ordered} from "../src/lib/admin/content.ts";

test("platform detection respects domain boundaries", () => {
  for(const [name,platform] of Object.entries({"youtu.be":"YouTube","twitter.com":"X","wa.me":"WhatsApp","t.me":"Telegram","www.instagram.com":"Instagram","youtube.com.example.org":"Custom","fakex.com":"Custom"})){
    assert.equal(detect("https://"+name+"/test"),platform);
  }
});
test("schedule is inclusive at start and exclusive at end",()=>{
  const item={status:"Published",start:new Date(10).toISOString(),end:new Date(20).toISOString()};
  assert.equal(active(item,9),false);
  assert.equal(active(item,10),true);
  assert.equal(active(item,20),false);
  assert.equal(active({...item,status:"Paused"},15),false);
  assert.equal(ordered([{priority:0},{priority:2}])[0].priority,2);
});
test("private drafts, unused media and disabled links stay out of public data",()=>{
 const c=visible({brand:[],links:defaults.map(x=>({...x,enabled:false})),banners:[{status:"Draft",image:"private"}],announcements:[],media:[{id:"private",url:"private"}]});
 assert.deepEqual(c,{links:[],announcements:[],media:[],brand:[],banners:[]});
});

test("homepage copy follows the selected banner and falls back per field", async () => {
  const { heroCopy, defaultHero } = await import("../src/lib/admin/content.ts");
  const banner = { customText: true, heading1: "Learn smarter", heading2: "Practice daily", description: "Start now" };
  assert.equal(heroCopy(banner).heading1, "Learn smarter");
  assert.equal(heroCopy(banner).heading2, "Practice daily");
  assert.equal(heroCopy(banner).description, "Start now");
  assert.equal(heroCopy({...banner, heading1: " "}).heading1, defaultHero.heading1);
  assert.deepEqual(heroCopy({...banner, customText: false}), defaultHero);
  assert.deepEqual(heroCopy(), defaultHero);
});
