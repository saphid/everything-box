import assert from "node:assert/strict";
import { test } from "node:test";
import local from "../src/local.ts";

const { answerLocally } = local as unknown as typeof import("../src/local.ts");
const HERE = "Australia/Melbourne";
const NOW = Date.parse("2027-01-01T01:50:00Z"); // 12:50 PM Friday in Melbourne, 5:50 PM Thursday in Los Angeles
const at = (q: string, now = NOW) => answerLocally(q, now, HERE);

const right: [string, RegExp][] = [
  ["how long until 5 PM PST", /^\*\*23 hours 10 minutes\*\*\n\n5:00 PM in Los Angeles is 12:00 PM on Saturday,? 2 January here/],
  ["How long until 5pm?", /^\*\*4 hours 10 minutes\*\*/],
  ["how long until 9:30 p.m. in London", /^\*\*19 hours 40 minutes\*\*/],
  ["how long until midnight", /^\*\*11 hours 10 minutes\*\*/],
  ["how long until noon", /^\*\*23 hours 10 minutes\*\*/],
  ["what time is it in London?", /^\*\*1:50 AM\*\*/],
  ["time in new york", /^\*\*8:50 PM\*\*\n\nThursday/],
  ["5pm PST", /^\*\*12:00 PM\*\* Friday/],
  ["what time is 9am in Melbourne in New York", /^\*\*5:00 PM\*\* Thursday/],
  ["9am Tuesday in Melbourne is what time in New York", /^\*\*5:00 PM\*\* Monday/],
  ["9am tomorrow in london", /^\*\*8:00 PM\*\* Saturday/],
  ["how long until 5pm on tuesday", /^\*\*100 hours 10 minutes\*\*/],
  ["how long until 9am friday", /^\*\*164 hours 10 minutes\*\*/],
  ["how many days until 14 March 2027", /^\*\*72 days\*\*/],
  ["days until March 14th", /^\*\*72 days\*\*/],
  ["how long until christmas", /^\*\*358 days\*\*/],
  ["how many days until 1 January", /^\*\*Today\*\*/],
  ["what is 17.5% of 1240", /^\*\*217\*\*/],
  ["0.1 + 0.2", /^\*\*0\.3\*\*$/],
  ["2 + 3 * 4", /^\*\*14\*\*/],
  ["(2+3)*4 =", /^\*\*20\*\*/],
  ["-2^2", /^\*\*-4\*\*/],
  ["2^3^2", /^\*\*512\*\*/],
  ["1,240 x 3", /^\*\*3,720\*\*/],
  ["12 divided by 8", /^\*\*1\.5\*\*/],
  ["72 fahrenheit in celsius", /^\*\*22\.222°C\*\*/],
  ["convert 10 miles to km", /^\*\*16\.093 km\*\*/],
  ["-40 c to f", /^\*\*-40°F\*\*/],
];
for (const [q, want] of right) test(q, () => assert.match(at(q) ?? "null", want));

const model = [
  "", "42", "capital of Burkina Faso", "how long until the next election", "5pm in the style of a pirate", "10 kg in miles", "24/7", "2027-01-01",
  "10% off 50", "1/0", "2 3 + 4", "iphone 17", "how long until 25:00", "how many days until 31 february", "how long until 9am today", "how many days until mayonnaise", "what is 5 in roman numerals", "(2+3", "how long to boil an egg", "how long until dinner in paris",
];
for (const q of model) test(`leaves to the model: ${q}`, () => assert.equal(at(q), null));

test("daylight saving: clocks go back in Melbourne on 4 April 2027", () =>
  assert.match(at("how long until 9am", Date.parse("2027-04-03T11:00:00Z")) ?? "", /^\*\*12 hours\*\*/)); // 10 PM AEDT to 9 AM AEST
