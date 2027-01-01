import assert from "node:assert/strict";
import test from "node:test";
import { dayNote, dayText, pickSlot, seatsOn } from "./booking/seats.js";
import { bookingErrorText, isDayFull } from "./booking/booking-request.js";
import { guideOptions } from "./agency/booking-helpers.js";

const words = { t: (k, v) => (v ? `${k} ${v.seats}` : k), plural: (k, n) => `${n} мест` };
const dates = ["2027-03-01", "2027-03-02", "2027-03-03"].map((key) => ({ key }));

test("день открыт, пока есть места хотя бы в одном начале; нет ответа базы — открыты все", () => {
  const seats = { "2027-03-02 09:00": 0, "2027-03-02 15:00": 2 };
  assert.equal(seatsOn(seats, "2027-03-02", ["09:00", "15:00"]), 2);
  assert.equal(seatsOn(seats, "2027-03-03", ["09:00"]), Infinity);
  assert.equal(seatsOn(null, "2027-03-02", []), Infinity);
});

test("форма сама встаёт на первый свободный день и время, выбор человека не трогает", () => {
  const seats = { "2027-03-02 ": 0, "2027-03-03 ": 4 };
  assert.deepEqual(pickSlot({ seats, dates, times: [] }), { date: "2027-03-03", time: null, left: 4 });
  assert.deepEqual(pickSlot({ seats: null, dates, times: [] }), { date: "2027-03-02", time: null, left: Infinity });
  assert.equal(pickSlot({ seats, dates, times: [], date: "2027-03-02" }).left, 0);
  // всё занято — остаёмся на завтра, а не падаем
  assert.equal(pickSlot({ seats: { "2027-03-02 ": 0, "2027-03-03 ": 0 }, dates, times: [] }).date, "2027-03-02");
  const two = { "2027-03-02 09:00": 0 };
  assert.equal(pickSlot({ seats: two, dates, times: ["09:00", "15:00"], time: "09:00" }).time, "15:00");
  assert.equal(pickSlot({ seats: two, dates, times: ["09:00", "15:00"], date: "2027-03-03", time: "09:00" }).time, "09:00");
});

test("подпись на дне: мест нет, мало мест, не хватает на компанию", () => {
  assert.deepEqual(dayNote(0, 2, words), { text: "booking.noSeats", off: true, locked: true });
  assert.equal(dayNote(3, 2, words).text, "3 мест");
  assert.equal(dayNote(5, 6, words).text, "5 мест");
  assert.equal(dayNote(5, 2, words), null);
  assert.equal(dayNote(Infinity, 10, words), null);
  assert.equal(dayText(0, 10, words), "booking.errFull");
  assert.equal(dayText(4, 10, words), "booking.seatsLeft 4 мест");
  assert.equal(dayText(Infinity, 10, words), null);
});

test("день заняли, пока форма была открыта, — понятный текст", () => {
  assert.ok(isDayFull(new Error("day_full")));
  assert.equal(bookingErrorText(new Error("day_full"), {}, words), "booking.errFull");
});

test("гиды в заявке: свободные сверху, у занятых — причина; назначенного не запираем", () => {
  const guides = [{ id: "a", name: "А" }, { id: "b", name: "Б" }, { id: "c", name: "В" }, { id: "d", name: "Г" }];
  const slots = { a: { seats: 0, why: "busy" }, b: { seats: 2, why: null }, c: { seats: 12, why: null }, d: { seats: 0, why: "off" } };
  assert.deepEqual(guideOptions(guides, slots, { guests: 4, guide_id: "d" }, words), [
    { value: "c", label: "В · 12 мест", off: false },
    { value: "d", label: "Г · ag.g.dayOff", off: false },
    { value: "a", label: "А · ag.g.busy", off: true },
    { value: "b", label: "Б · 2 мест", off: true },
  ]);
  assert.deepEqual(guideOptions([guides[0]], null, { guests: 4 }, words), [{ value: "a", label: "А", off: false }]);
});
