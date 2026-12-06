(() => {
  "use strict";

  // Dates are taken from the published Korean annual calendar information.
  // Only years with published/verified government calendar data are included.
  const rows = [
    // 2026
    ["2026-01-01", "신정", "public"],
    ["2026-02-16", "설날 전날", "lunar"],
    ["2026-02-17", "설날", "lunar"],
    ["2026-02-18", "설날 다음 날", "lunar"],
    ["2026-03-01", "3·1절", "public"],
    ["2026-03-02", "대체공휴일(3·1절)", "substitute"],
    ["2026-05-01", "노동절", "public"],
    ["2026-05-05", "어린이날", "public"],
    ["2026-05-24", "부처님오신날", "public"],
    ["2026-05-25", "대체공휴일(부처님오신날)", "substitute"],
    ["2026-06-03", "전국동시지방선거일", "special"],
    ["2026-06-06", "현충일", "public"],
    ["2026-07-17", "제헌절", "public"],
    ["2026-08-15", "광복절", "public"],
    ["2026-08-17", "대체공휴일(광복절)", "substitute"],
    ["2026-09-24", "추석 전날", "lunar"],
    ["2026-09-25", "추석", "lunar"],
    ["2026-09-26", "추석 다음 날", "lunar"],
    ["2026-10-03", "개천절", "public"],
    ["2026-10-05", "대체공휴일(개천절)", "substitute"],
    ["2026-10-09", "한글날", "public"],
    ["2026-12-25", "기독탄신일", "public"],

    // 2027
    ["2027-01-01", "신정", "public"],
    ["2027-02-06", "설날 전날", "lunar"],
    ["2027-02-07", "설날", "lunar"],
    ["2027-02-08", "설날 다음 날", "lunar"],
    ["2027-02-09", "대체공휴일(설날)", "substitute"],
    ["2027-03-01", "3·1절", "public"],
    ["2027-05-01", "노동절", "public"],
    ["2027-05-03", "대체공휴일(노동절)", "substitute"],
    ["2027-05-05", "어린이날", "public"],
    ["2027-05-13", "부처님오신날", "public"],
    ["2027-06-06", "현충일", "public"],
    ["2027-07-17", "제헌절", "public"],
    ["2027-07-19", "대체공휴일(제헌절)", "substitute"],
    ["2027-08-15", "광복절", "public"],
    ["2027-08-16", "대체공휴일(광복절)", "substitute"],
    ["2027-09-14", "추석 전날", "lunar"],
    ["2027-09-15", "추석", "lunar"],
    ["2027-09-16", "추석 다음 날", "lunar"],
    ["2027-10-03", "개천절", "public"],
    ["2027-10-04", "대체공휴일(개천절)", "substitute"],
    ["2027-10-09", "한글날", "public"],
    ["2027-10-11", "대체공휴일(한글날)", "substitute"],
    ["2027-12-25", "기독탄신일", "public"],
    ["2027-12-27", "대체공휴일(기독탄신일)", "substitute"]
  ];

  const holidays = new Map(rows.map(([date, name, type]) => [date, Object.freeze({ date, name, type })]));
  const years = Object.freeze([2026, 2027]);

  function utcDate(key) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ""));
    return match ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))) : new Date(NaN);
  }
  function keyOf(date) {
    return date.getUTCFullYear() + "-" + String(date.getUTCMonth() + 1).padStart(2, "0") + "-" + String(date.getUTCDate()).padStart(2, "0");
  }
  function supportsYear(year) {
    return years.includes(Number(year));
  }
  function get(dateKey) {
    const year = Number(String(dateKey || "").slice(0, 4));
    return supportsYear(year) ? (holidays.get(dateKey) || null) : null;
  }
  function isRestDay(date) {
    const key = keyOf(date);
    return date.getUTCDay() === 0 || date.getUTCDay() === 6 || holidays.has(key);
  }
  function getBreak(dateKey) {
    const date = utcDate(dateKey);
    if (!Number.isFinite(date.getTime()) || !supportsYear(date.getUTCFullYear())) return null;

    const start = new Date(date);
    const end = new Date(date);
    let guard = 0;
    while (guard++ < 10) {
      const previous = new Date(start);
      previous.setUTCDate(previous.getUTCDate() - 1);
      if (!isRestDay(previous)) break;
      start.setTime(previous.getTime());
    }
    guard = 0;
    while (guard++ < 10) {
      const next = new Date(end);
      next.setUTCDate(next.getUTCDate() + 1);
      if (!isRestDay(next)) break;
      end.setTime(next.getTime());
    }

    const length = Math.round((end - start) / 86400000) + 1;
    if (length < 3) return null;
    const position = Math.round((date - start) / 86400000) + 1;
    return Object.freeze({
      start: keyOf(start),
      end: keyOf(end),
      length,
      position,
      isStart: position === 1,
      label: position === 1 ? length + "일 연휴" : "연휴 " + position + "/" + length
    });
  }

  window.doriKoreanHolidayCalendar = Object.freeze({ get, getBreak, supportsYear, years });
})();
