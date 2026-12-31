import assert from "node:assert/strict";
import test from "node:test";
import { contactHref } from "./agency/booking-helpers.js";
import { readContact, typeContact } from "./contact.js";

test("иностранный номер доходит до агентства как есть", () => {
  for (const [raw, want] of [
    ["+49 1511 2345678", "+4915112345678"],
    ["0049 1511 2345678", "+4915112345678"],
    ["+7 900 123-45-67", "+79001234567"],
    ["+998 90 123 45 67", "+998901234567"],
    ["+1 (415) 555-0132", "+14155550132"],
  ]) {
    let typed = "";
    for (const ch of raw) typed = typeContact(typed + ch); // набирают по одной цифре
    assert.equal(readContact(typed), want, raw);
    assert.equal(contactHref(want), `tel:${want}`);
  }
});

test("кыргызский номер — в одном виде, как бы его ни набрали", () => {
  for (const raw of ["+996555123456", "996 555 123456", "0555 12-34-56", "555123456", typeContact("+996555123456")]) assert.equal(readContact(raw), "+996 (555) 12-34-56", raw);
});

test("ник и почта", () => {
  for (const raw of ["@travel_max", "t.me/travel_max", "https://t.me/travel_max"]) assert.equal(readContact(raw), "@travel_max");
  assert.equal(readContact(" max@mail.de "), "max@mail.de");
});

test("по такому контакту не связаться", () => {
  for (const raw of ["", null, "Максим", "whatsapp", "12345", "0151 1234567", "+996 555 12", "@ab", "@ник_по_русски", "+0123456789"]) assert.equal(readContact(raw), null, String(raw));
});
