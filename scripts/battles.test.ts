import {participate} from "../lib/slots";
import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { q, one } from "../lib/db";
import { battle, sponsorBattle } from "../lib/battles";
test("Batalhas isoladas", async () => {
  delete process.env.DATABASE_URL;
  assert.notEqual(process.env.NODE_ENV, "production");
  const [a, b, c, d] = (
    await q(
      sql`insert into athletes(name) values('A'),('B'),('C'),('D') returning id`,
    )
  ).map((x) => x.id);
  const list = async (me: string, id: string) =>
    (await battle("battleList", {}, me)).items.find((x: any) => x.id === id);
  const cfg = {
    title: "Orla",
    days: 7,
    home: null,
    away: null,
    sponsored: false,
  };
  const { id } = await battle("battleCreate", cfg, a);
  const { invite } = await list(a, id);
  assert.equal(await list(c, id), undefined);
  await assert.rejects(battle("battleAccept", { code: invite }, a));
  await battle("battleAccept", { code: invite }, b);
  await assert.rejects(battle("battleAccept", { code: invite }, c));
  const now = Date.now() - 1000,
    run = { start: now - 1800000, end: now, meters: 5000 };
  const sync = (me: string) => battle("battleSync", { id, run }, me);
  assert.equal((await sync(a)).counted, false);
  await q(
    sql`update battles set starts=now()-interval '1 hour' where id=${id}`,
  );
  assert.equal((await sync(c)).counted, false);
  assert.equal(
    (await Promise.all([sync(a), sync(a)])).filter((x) => x.counted).length,
    1,
  );
  assert.equal(
    (
      await battle(
        "battleSync",
        { id, run: { ...run, start: run.start + 5000 } },
        a,
      )
    ).counted,
    false,
  );
  assert.equal((await list(b, id)).m1, 5000);
  await q(sql`insert into ambassadors(athlete) values(${a}),(${b})`);
  const [home, away] = (
    await q(
      sql`insert into teams(owner_id,name,city,story) values(${a},'Alpha','RJ','A'),(${b},'Beta','RJ','B') returning id`,
    )
  ).map((x) => x.id);
  const team = { ...cfg, home, away, sponsored: true };
  await assert.rejects(battle("battleCreate", team, c));
  const tid = (await battle("battleCreate", team, a)).id;
  await assert.rejects(battle("battleAccept", { id: tid }, b));
  const { support } = await list(a, tid);
  const s = await one(
    sql`insert into sponsors(name,category,logo) values('Teste','Teste','logo') returning id`,
  );
  const coupon = await one(
    sql`insert into coupons(sponsor,benefit) values(${s.id},'teste') returning id`,
  );
  const ch = await one(
    sql`insert into challenges(month,title,goal) values('2098-01-01','teste',1) returning id`,
  );
  const slot = await one(
    sql`insert into challenge_slots(coupon,challenge,title,proposal,benefit,status,banner,starts_on,ends_on) values(${coupon.id},${ch.id},'teste','teste','teste','approved','teste',current_date-1,current_date+10) returning id`,
  );
  process.env.CLOUDINARY_CLOUD_NAME = "teste";
  await assert.rejects(sponsorBattle(c, slot.id, support));
  await sponsorBattle(coupon.id, slot.id, support);
  assert.match((await list(b, tid)).banner, /teste/);
  await assert.rejects(battle("battleAccept", { id: tid }, c));
  await battle("battleAccept", { id: tid }, b);
  await q(
    sql`insert into team_members(team,athlete,approved) values(${home},${c},true),(${away},${d},true)`,
  );
  await assert.rejects(battle("battleJoin", { id: tid, side: 2 }, c));
  await battle("battleJoin", { id: tid, side: 1 }, c);
  await q(
    sql`update battles set starts=now()-interval '1 hour' where id=${tid}`,
  );
  await assert.rejects(battle("battleJoin", { id: tid, side: 2 }, d));
  await battle("battleSync", { id: tid, run }, c);
  assert.equal((await list(b, tid)).m1, 2500);

  const windows = (await battle("battleWindows", {}, c)).windows;
  assert.equal(windows.length, 1);
  assert.equal(windows[0].id, tid);
  await assert.rejects(
    battle("battleSync", { id, run: { ...run, latitude: 0 } }, b),
  );
  await assert.rejects(
    battle("battleSync", { id, run: { ...run, meters: 100000 } }, b),
  );
  await q(sql`update challenge_slots set status='paused' where id=${slot.id}`);
  assert.equal((await list(a, tid)).banner, null);
  await q(
    sql`update battles set starts=now()-interval '5 days',ends=now()-interval '2 days' where id=${id}`,
  );
  assert.equal(
    (
      await battle(
        "battleSync",
        { id, run: { ...run, start: now - 259200000, end: now - 258000000 } },
        b,
      )
    ).counted,
    false,
  );
  const normal = (
    await battle("battleCreate", { ...team, sponsored: false }, a)
  ).id;
  await battle("battleAccept", { id: normal }, b);
  assert.equal((await list(a, normal)).banner, null);
  const solo = (await battle("battleCreate", { ...cfg, sponsored: true }, a))
    .id;
  const pending = await list(a, solo);
  await assert.rejects(battle("battleAccept", { code: pending.invite }, b));
  await q(
    sql`update challenge_slots set status='approved' where id=${slot.id}`,
  );
  await sponsorBattle(coupon.id, slot.id, pending.support);
  const preview = (await battle("battleList", { code: pending.invite }, b))
    .items[0];
  assert.equal(preview.sponsor, "Teste");
  assert.equal(preview.support, null);
  await battle("battleAccept", { code: pending.invite }, b);
  const walk={...run,walk:true,meters:0};
  await assert.rejects(battle('battleSync',{id,run:walk},a));
  for (const group of [false,true]){
    const match=(await battle('battleCreate',{...cfg,...(group?{home,away}:{}),metric:'days'},a)).id;
    await battle('battleAccept',group?{id:match}:{code:(await list(a,match)).invite},b);
    if(group)await battle('battleJoin',{id:match,side:1},c);
    await q(sql`update battles set starts=now()-interval '2 hours' where id=${match}`);
    const send=(user:string,r:object)=>battle('battleSync',{metric:'days',id:match,run:r},user);
    assert.equal((await send(a,{...walk,start:now-299999})).counted,false);
    assert.equal((await send(a,walk)).counted,true);
    assert.equal((await send(a,run)).counted,false);
    assert.equal((await send(b,run)).counted,true);
    assert.equal((await list(a,match)).m1,group?500:1000);
  }
  await q(sql`update challenge_slots set walk_goal=true,starts_on=current_date-8 where id=${slot.id}`);
  const claim=()=>participate("participate",slot.id,a,ch.id);
  assert.ok((await claim()).enrolled);
  await assert.rejects(claim());
  const upload=(i:number)=>battle("battleSync",{metric:"walk",id:slot.id,run:{...walk,start:walk.start-i*86400000,end:walk.end-i*86400000}},a);
  assert.equal((await upload(0)).counted,false);
  await q(sql`update walk_entries set joined=now()-interval '7 days' where slot=${slot.id}`);
  assert.ok((await battle('battleWindows',{},a)).windows.some((w:any)=>w.metric==='walk'));
  assert.equal((await Promise.all([upload(1),upload(1)])).filter(x=>x.counted).length,1);
  for(const i of [2,3,4]) assert.ok((await upload(i)).counted);
  await assert.rejects(claim());
  assert.ok((await upload(5)).counted);
  const reward=await claim();
  assert.ok(reward.code);
  assert.equal((await claim()).code,reward.code);
  const cancel = (await battle("battleCreate", cfg, a)).id;
  const invitation = await list(a, cancel);
  await assert.rejects(battle("battleCancel", { id: cancel }, c));
  await battle("battleCancel", { id: cancel }, a);
  await assert.rejects(battle("battleAccept", { code: invitation.invite }, b));
});
