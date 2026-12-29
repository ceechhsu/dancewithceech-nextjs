import { test } from "node:test";
import assert from "node:assert/strict";
import { isEntryOpen, ticketDay } from "../src/lib/golden-ticket-window";

test("Golden Ticket uses exactly seven Pacific calendar days across New Year", () => {
  assert.equal(isEntryOpen(new Date("2026-12-30T07:59:59.999Z")),false);
  const start=Date.parse("2026-12-30T08:00Z");
  const days=["2026-12-30","2026-12-31","2027-01-01","2027-01-02","2027-01-03","2027-01-04","2027-01-05"];
  days.forEach((day,i)=>{
    for(const delta of [0,86400000-1]){
      const now=new Date(start+i*86400000+delta);
      assert.equal(ticketDay(now),day);
      assert.equal(isEntryOpen(now),true);
    }
  });
  assert.equal(isEntryOpen(new Date("2027-01-06T08:00Z")),false);
});
