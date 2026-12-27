package com.rockey.doldolsite;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;

/** Reads only rows the signed-in Supabase user is permitted to see. */
final class WidgetDataRepository {
    private static final String SUPABASE_URL = "https://scttowfhygcpdirrekqm.supabase.co";
    private static final String SUPABASE_KEY = "sb_publishable_-ZvJjR5oRhWxGge0l-l86g_Nv0ttZLF";
    private static final String SITE_URL = "https://rockey-jason.github.io/doldol-site/";
    private static final TimeZone KST = TimeZone.getTimeZone("Asia/Seoul");
    private static final TimeZone UTC = TimeZone.getTimeZone("UTC");

    private WidgetDataRepository() {}

    static final class CalendarItem {
        final String dateKey;
        final String dayLabel;
        final String timeLabel;
        final String title;
        final long startsAt;

        CalendarItem(String dateKey, String dayLabel, String timeLabel, String title, long startsAt) {
            this.dateKey = dateKey;
            this.dayLabel = dayLabel;
            this.timeLabel = timeLabel;
            this.title = title;
            this.startsAt = startsAt;
        }
    }

    static final class NewsItem {
        final int number;
        final String title;
        final String preview;

        NewsItem(int number, String title, String preview) {
            this.number = number;
            this.title = title;
            this.preview = preview;
        }
    }

    static final class Snapshot {
        String calendarMessage = "일정을 불러오는 중이에요.";
        String roomName = "ROCKEY CALENDAR";
        String dateLabel = "";
        String refreshedLabel = "";
        String newsMessage = "기사를 불러오는 중이에요.";
        final ArrayList<CalendarItem> events = new ArrayList<>();
        final ArrayList<NewsItem> news = new ArrayList<>();
        boolean signedIn;
    }

    static Snapshot load(Context context, long expectedSessionRevision) throws IOException {
        Snapshot snapshot = new Snapshot();
        JSONObject session = readAndRefreshSession(context, expectedSessionRevision);
        if (session == null) {
            snapshot.calendarMessage = "돌이사이트 앱에서 로그인해 주세요.";
            snapshot.newsMessage = "로그인 후 최신 기사를 확인할 수 있어요.";
            snapshot.dateLabel = formatDate(new Date(), "M월 d일 (E)");
            return snapshot;
        }
        snapshot.signedIn = true;
        snapshot.dateLabel = formatDate(new Date(), "M월 d일 (E)");

        JSONArray rooms = requestArray(
                "GET",
                SUPABASE_URL + "/rest/v1/rockey_calendar_rooms?select=id,name,created_at&order=created_at.desc&limit=100",
                null,
                session
        );
        if (rooms.length() == 0) {
            snapshot.calendarMessage = "아직 참여 중인 캘린더가 없어요.";
        } else {
            JSONObject room = chooseRoom(context, rooms);
            snapshot.roomName = room.optString("name", "ROCKEY CALENDAR");
            String roomId = room.optString("id", "");
            saveRoomName(context, roomId, snapshot.roomName, expectedSessionRevision);
            try {
                snapshot.events.addAll(loadMonthEvents(roomId, session));
                snapshot.calendarMessage = snapshot.events.isEmpty()
                        ? "이번 달에 등록된 일정이 없어요."
                        : "";
            } catch (IOException exception) {
                snapshot.calendarMessage =
                        "캘린더를 불러오지 못했어요. 연결을 확인하고 새로고침해 주세요.";
            }
        }

        try {
            JSONArray rows = requestArray(
                    "GET",
                    SUPABASE_URL + "/rest/v1/rockey_news?select=news_number,rockey_news&order=news_number.desc&limit=5",
                    null,
                    session
            );
            for (int i = 0; i < rows.length(); i++) {
                JSONObject row = rows.optJSONObject(i);
                if (row == null) continue;
                int number = row.optInt("news_number", 0);
                if (number < 1) continue;
                String body = row.optString("rockey_news", "");
                String preview = makePreview(body);
                snapshot.news.add(new NewsItem(
                        number,
                        "제" + number + "회 돌이신문",
                        preview
                ));
            }
            snapshot.newsMessage = snapshot.news.isEmpty()
                    ? "아직 발행된 기사가 없어요."
                    : "";
        } catch (IOException ignored) {
            snapshot.newsMessage = "기사를 불러오지 못했어요. 눌러서 다시 확인해 주세요.";
        }

        snapshot.refreshedLabel = formatDate(new Date(), "M/d a h:mm") + " 업데이트";
        return snapshot;
    }

    private static JSONObject chooseRoom(Context context, JSONArray rooms) {
        String preferred = WidgetAuthBridge.selectedRoomId(context);
        JSONObject first = rooms.optJSONObject(0);
        JSONObject selected = null;
        for (int i = 0; i < rooms.length(); i++) {
            JSONObject room = rooms.optJSONObject(i);
            if (room != null && preferred.equals(room.optString("id"))) {
                selected = room;
                break;
            }
        }
        return selected != null ? selected : (first == null ? new JSONObject() : first);
    }

    private static void saveRoomName(
            Context context,
            String roomId,
            String roomName,
            long expectedSessionRevision
    ) {
        if (roomId == null || roomId.isEmpty()) return;
        if (!roomId.equals(WidgetAuthBridge.selectedRoomId(context))) {
            WidgetAuthBridge.saveSelectedRoom(
                    context,
                    roomId,
                    roomName,
                    expectedSessionRevision
            );
        }
    }

    private static JSONObject readAndRefreshSession(
            Context context,
            long expectedSessionRevision
    ) throws IOException {
        if (WidgetSessionStore.getRevision(context) != expectedSessionRevision) return null;
        String raw = WidgetSessionStore.read(context);
        if (raw == null) return null;
        JSONObject session;
        try {
            session = new JSONObject(raw);
        } catch (Exception exception) {
            WidgetSessionStore.clear(context);
            return null;
        }

        String refreshToken = session.optString("refresh_token", "");
        long expiresAt = session.optLong("expires_at", 0);
        if (expiresAt == 0) {
            expiresAt = System.currentTimeMillis() / 1000L + session.optLong("expires_in", 0);
        }
        if (expiresAt > System.currentTimeMillis() / 1000L + 180L) return session;
        if (refreshToken.isEmpty()) {
            WidgetSessionStore.clear(context);
            return null;
        }

        JSONObject payload = new JSONObject();
        try {
            payload.put("refresh_token", refreshToken);
        } catch (Exception ignored) {
            throw new IOException("세션을 갱신할 수 없습니다.");
        }

        try {
            JSONObject refreshed = requestObject(
                    "POST",
                    SUPABASE_URL + "/auth/v1/token?grant_type=refresh_token",
                    payload,
                    null
            );
            long expiresIn = refreshed.optLong("expires_in", 3600L);
            refreshed.put("expires_at", System.currentTimeMillis() / 1000L + expiresIn);
            if (!refreshed.has("user") && session.has("user")) {
                refreshed.put("user", session.optJSONObject("user"));
            }
            if (!WidgetSessionStore.saveRefreshedSession(
                    context,
                    refreshed.toString(),
                    expectedSessionRevision
            )) {
                return null;
            }
            return refreshed;
        } catch (ApiException exception) {
            if (exception.statusCode == 400 || exception.statusCode == 401) {
                WidgetSessionStore.clear(context);
                return null;
            }
            throw exception;
        } catch (Exception exception) {
            if (exception instanceof IOException) throw (IOException) exception;
            throw new IOException("로그인 세션을 갱신하지 못했습니다.", exception);
        }
    }

    private static ArrayList<CalendarItem> loadMonthEvents(
            String roomId,
            JSONObject session
    ) throws IOException {
        ArrayList<CalendarItem> result = new ArrayList<>();
        if (roomId == null || roomId.isEmpty()) return result;

        String today = dateKey(new Date());
        Calendar monthStartCalendar = Calendar.getInstance(KST, Locale.KOREA);
        monthStartCalendar.set(Calendar.DAY_OF_MONTH, 1);
        monthStartCalendar.set(Calendar.HOUR_OF_DAY, 0);
        monthStartCalendar.set(Calendar.MINUTE, 0);
        monthStartCalendar.set(Calendar.SECOND, 0);
        monthStartCalendar.set(Calendar.MILLISECOND, 0);
        String monthStart = dateKey(monthStartCalendar.getTime());
        Calendar rangeStartCalendar = (Calendar) monthStartCalendar.clone();
        rangeStartCalendar.add(Calendar.DAY_OF_MONTH,
                -(rangeStartCalendar.get(Calendar.DAY_OF_WEEK) - 1));
        String visibleStartDate = dateKey(rangeStartCalendar.getTime());

        Calendar rangeEndCalendar = (Calendar) monthStartCalendar.clone();
        rangeEndCalendar.add(Calendar.MONTH, 1);
        // Include the first seven days of the following month for the upcoming agenda.
        rangeEndCalendar.add(Calendar.DAY_OF_MONTH, 7);
        String endDate = dateKey(rangeEndCalendar.getTime());
        Date rangeStart = parseKstDateTime(visibleStartDate, "00:00:00");
        Date rangeEnd = parseKstDateTime(endDate, "00:00:00");

        JSONObject args = new JSONObject();
        try {
            args.put("p_room_id", roomId);
            args.put("p_from", visibleStartDate);
            args.put("p_to_exclusive", endDate);
        } catch (Exception exception) {
            throw new IOException("캘린더 요청을 만들 수 없습니다.", exception);
        }

        JSONArray events = requestArray(
                "POST",
                SUPABASE_URL + "/rest/v1/rpc/rockey_calendar_events_for_range",
                args,
                session
        );

        Calendar sourceFromCalendar = Calendar.getInstance(UTC, Locale.ROOT);
        sourceFromCalendar.setTime(parseUtcDate(visibleStartDate));
        sourceFromCalendar.add(Calendar.DAY_OF_MONTH, -366);
        String sourceFrom = dateKeyUtc(sourceFromCalendar.getTime());

        String baseOverridesUrl = SUPABASE_URL
                + "/rest/v1/rockey_calendar_event_occurrence_overrides?select=*"
                + "&room_id=eq." + encode(roomId)
                + "&occurrence_date=gte." + encode(sourceFrom)
                + "&occurrence_date=lt." + encode(endDate);
        String movedOverridesUrl = SUPABASE_URL
                + "/rest/v1/rockey_calendar_event_occurrence_overrides?select=*"
                + "&room_id=eq." + encode(roomId)
                + "&is_cancelled=eq.false"
                + "&starts_at=lt." + encode(formatIso(rangeEnd))
                + "&ends_at=gt." + encode(formatIso(rangeStart));

        JSONArray baseOverrides = requestArray("GET", baseOverridesUrl, null, session);
        JSONArray movedOverrides = requestArray("GET", movedOverridesUrl, null, session);
        Map<String, JSONObject> overrides = new HashMap<>();
        for (int i = 0; i < baseOverrides.length(); i++) {
            JSONObject row = baseOverrides.optJSONObject(i);
            if (row != null) overrides.put(overrideKey(row), row);
        }
        for (int i = 0; i < movedOverrides.length(); i++) {
            JSONObject row = movedOverrides.optJSONObject(i);
            if (row != null) overrides.put(overrideKey(row), row);
        }

        Map<String, JSONObject> eventById = new HashMap<>();
        Set<String> rendered = new HashSet<>();
        for (int i = 0; i < events.length(); i++) {
            JSONObject event = events.optJSONObject(i);
            if (event == null) continue;
            String eventId = event.optString("id", "");
            eventById.put(eventId, event);
            Date baseStart = parseIso(event.optString("starts_at", ""));
            Date baseEnd = parseIso(event.optString("ends_at", ""));
            if (baseStart == null || baseEnd == null || baseEnd.before(baseStart)) continue;

            String baseDate = formatDate(baseStart, "yyyy-MM-dd");
            String baseTime = formatDate(baseStart, "HH:mm:ss");
            String frequency = event.optString("recurrence_frequency", "none");
            long duration = Math.max(60000L, baseEnd.getTime() - baseStart.getTime());

            if ("none".equals(frequency)) {
                addOccurrence(result, rendered, event, baseDate, baseStart,
                        new Date(baseStart.getTime() + duration), overrides, rangeStart, rangeEnd, today);
                continue;
            }

            Calendar cursor = Calendar.getInstance(UTC, Locale.ROOT);
            cursor.setTime(parseUtcDate(visibleStartDate));
            int dayCount = dayDifference(parseUtcDate(endDate), parseUtcDate(visibleStartDate));
            for (int dayOffset = 0; dayOffset < dayCount; dayOffset++) {
                String occurrenceDate = dateKeyUtc(cursor.getTime());
                if (occurrenceDate.compareTo(baseDate) < 0) {
                    cursor.add(Calendar.DAY_OF_MONTH, 1);
                    continue;
                }
                String until = event.optString("recurrence_until", "");
                if (!until.isEmpty() && occurrenceDate.compareTo(until) > 0) {
                    cursor.add(Calendar.DAY_OF_MONTH, 1);
                    continue;
                }
                if (occursOn(event, cursor, parseUtcDate(baseDate), frequency)) {
                    Date occurrenceStart = parseKstDateTime(occurrenceDate, baseTime);
                    addOccurrence(result, rendered, event, occurrenceDate, occurrenceStart,
                            new Date(occurrenceStart.getTime() + duration), overrides,
                            rangeStart, rangeEnd, today);
                }
                cursor.add(Calendar.DAY_OF_MONTH, 1);
            }
        }

        // Include an occurrence moved into the visible range from an earlier date.
        for (JSONObject override : overrides.values()) {
            if (override.optBoolean("is_cancelled", false)) continue;
            String eventId = override.optString("event_id", "");
            String occurrenceDate = override.optString("occurrence_date", "");
            JSONObject event = eventById.get(eventId);
            if (event == null || occurrenceDate.isEmpty()) continue;
            String key = eventId + "::" + occurrenceDate;
            if (rendered.contains(key)) continue;

            Date actualStart = parseIso(override.optString("starts_at", ""));
            Date actualEnd = parseIso(override.optString("ends_at", ""));
            if (actualStart == null || actualEnd == null) continue;

            Date baseStart = parseIso(event.optString("starts_at", ""));
            if (baseStart == null) continue;
            String baseDate = formatDate(baseStart, "yyyy-MM-dd");
            Calendar sourceDay = Calendar.getInstance(UTC, Locale.ROOT);
            sourceDay.setTime(parseUtcDate(occurrenceDate));
            if (occurrenceDate.compareTo(baseDate) < 0) continue;
            String frequency = event.optString("recurrence_frequency", "none");
            if ("none".equals(frequency)) {
                if (!occurrenceDate.equals(baseDate)) continue;
            } else if (!occursOn(event, sourceDay, parseUtcDate(baseDate), frequency)) {
                continue;
            }
            addOccurrence(result, rendered, event, occurrenceDate, actualStart, actualEnd,
                    overrides, rangeStart, rangeEnd, today);
        }

        Collections.sort(result, Comparator.comparingLong(item -> item.startsAt));
        return result;
    }

    private static void addOccurrence(
            ArrayList<CalendarItem> output,
            Set<String> rendered,
            JSONObject event,
            String occurrenceDate,
            Date defaultStart,
            Date defaultEnd,
            Map<String, JSONObject> overrides,
            Date rangeStart,
            Date rangeEnd,
            String today
    ) {
        String eventId = event.optString("id", "");
        String key = eventId + "::" + occurrenceDate;
        if (rendered.contains(key)) return;
        rendered.add(key);

        JSONObject override = overrides.get(key);
        if (override != null && override.optBoolean("is_cancelled", false)) return;

        Date startsAt = override == null ? defaultStart : parseIso(override.optString("starts_at", ""));
        Date endsAt = override == null ? defaultEnd : parseIso(override.optString("ends_at", ""));
        if (startsAt == null) startsAt = defaultStart;
        if (endsAt == null) endsAt = defaultEnd;
        if (!startsAt.before(rangeEnd) || !endsAt.after(rangeStart)) return;

        String title = override != null && override.has("title") && !override.isNull("title")
                ? override.optString("title") : event.optString("title", "일정");
        boolean allDay = override != null && !override.isNull("all_day")
                ? override.optBoolean("all_day") : event.optBoolean("all_day", false);

        String actualDate = formatDate(startsAt, "yyyy-MM-dd");
        String dayLabel;
        if (actualDate.equals(today)) {
            dayLabel = "오늘";
        } else {
            Calendar tomorrow = Calendar.getInstance(KST, Locale.KOREA);
            tomorrow.setTime(parseKstDateTime(today, "00:00:00"));
            tomorrow.add(Calendar.DAY_OF_MONTH, 1);
            if (actualDate.equals(dateKey(tomorrow.getTime()))) {
                dayLabel = "내일";
            } else {
                dayLabel = formatDate(startsAt, "M/d (E)");
            }
        }
        String timeLabel = allDay ? "종일" : formatDate(startsAt, "a h:mm");
        output.add(new CalendarItem(actualDate, dayLabel, timeLabel, title, startsAt.getTime()));
    }

    private static boolean occursOn(JSONObject event, Calendar day, Date baseDay, String frequency) {
        int diff = dayDifference(day.getTime(), baseDay);
        if (diff < 0) return false;
        int interval = Math.max(1, event.optInt("recurrence_interval", 1));

        if ("daily".equals(frequency) || "interval_days".equals(frequency)) {
            return diff % interval == 0;
        }
        if ("weekly".equals(frequency)) {
            Calendar baseWeek = Calendar.getInstance(UTC, Locale.ROOT);
            baseWeek.setTime(baseDay);
            baseWeek.set(Calendar.DAY_OF_WEEK, Calendar.SUNDAY);
            Calendar targetWeek = (Calendar) day.clone();
            targetWeek.set(Calendar.DAY_OF_WEEK, Calendar.SUNDAY);
            int weekDiff = dayDifference(targetWeek.getTime(), baseWeek.getTime()) / 7;
            if (weekDiff < 0 || weekDiff % interval != 0) return false;

            JSONArray weekdays = event.optJSONArray("recurrence_weekdays");
            int targetDay = day.get(Calendar.DAY_OF_WEEK) - 1;
            if (weekdays == null || weekdays.length() == 0) {
                return targetDay == dayOfWeek(baseDay);
            }
            for (int i = 0; i < weekdays.length(); i++) {
                if (weekdays.optInt(i, -1) == targetDay) return true;
            }
            return false;
        }
        if ("monthly".equals(frequency)) {
            Calendar base = Calendar.getInstance(UTC, Locale.ROOT);
            base.setTime(baseDay);
            int monthDiff = (day.get(Calendar.YEAR) - base.get(Calendar.YEAR)) * 12
                    + day.get(Calendar.MONTH) - base.get(Calendar.MONTH);
            int requestedDay = event.optInt("recurrence_month_day", base.get(Calendar.DAY_OF_MONTH));
            int targetDay = Math.min(Math.max(1, requestedDay), day.getActualMaximum(Calendar.DAY_OF_MONTH));
            return monthDiff >= 0 && monthDiff % interval == 0
                    && day.get(Calendar.DAY_OF_MONTH) == targetDay;
        }
        if ("yearly".equals(frequency)) {
            Calendar base = Calendar.getInstance(UTC, Locale.ROOT);
            base.setTime(baseDay);
            int yearDiff = day.get(Calendar.YEAR) - base.get(Calendar.YEAR);
            int month = event.optInt("recurrence_month", base.get(Calendar.MONTH) + 1) - 1;
            int requestedDay = event.optInt("recurrence_month_day", base.get(Calendar.DAY_OF_MONTH));
            Calendar lastDay = (Calendar) day.clone();
            lastDay.set(Calendar.MONTH, month);
            int targetDay = Math.min(Math.max(1, requestedDay), lastDay.getActualMaximum(Calendar.DAY_OF_MONTH));
            return yearDiff >= 0 && yearDiff % interval == 0
                    && day.get(Calendar.MONTH) == month
                    && day.get(Calendar.DAY_OF_MONTH) == targetDay;
        }
        return false;
    }

    private static int dayOfWeek(Date date) {
        Calendar calendar = Calendar.getInstance(UTC, Locale.ROOT);
        calendar.setTime(date);
        return calendar.get(Calendar.DAY_OF_WEEK) - 1;
    }

    private static int dayDifference(Date newer, Date older) {
        return (int) ((utcMidnight(newer) - utcMidnight(older)) / 86400000L);
    }

    private static long utcMidnight(Date date) {
        Calendar calendar = Calendar.getInstance(UTC, Locale.ROOT);
        calendar.setTime(date);
        calendar.set(Calendar.HOUR_OF_DAY, 0);
        calendar.set(Calendar.MINUTE, 0);
        calendar.set(Calendar.SECOND, 0);
        calendar.set(Calendar.MILLISECOND, 0);
        return calendar.getTimeInMillis();
    }

    private static String overrideKey(JSONObject row) {
        return row.optString("event_id", "") + "::" + row.optString("occurrence_date", "");
    }

    private static JSONArray requestArray(
            String method,
            String url,
            JSONObject body,
            JSONObject session
    ) throws IOException {
        Object result = request(method, url, body, session);
        if (result instanceof JSONArray) return (JSONArray) result;
        throw new IOException("서버 응답 형식이 올바르지 않습니다.");
    }

    private static JSONObject requestObject(
            String method,
            String url,
            JSONObject body,
            JSONObject session
    ) throws IOException {
        Object result = request(method, url, body, session);
        if (result instanceof JSONObject) return (JSONObject) result;
        throw new IOException("서버 응답 형식이 올바르지 않습니다.");
    }

    private static Object request(
            String method,
            String url,
            JSONObject body,
            JSONObject session
    ) throws IOException {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(url).openConnection();
            connection.setRequestMethod(method);
            connection.setConnectTimeout(12000);
            connection.setReadTimeout(16000);
            connection.setUseCaches(false);
            connection.setRequestProperty("Accept", "application/json");
            connection.setRequestProperty("apikey", SUPABASE_KEY);
            if (session != null) {
                connection.setRequestProperty("Authorization", "Bearer " + session.optString("access_token"));
            }
            if (body != null) {
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
                try (OutputStream output = connection.getOutputStream()) {
                    output.write(bytes);
                }
            }

            int status = connection.getResponseCode();
            InputStream stream = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
            String response = readFully(stream);
            if (status < 200 || status >= 300) {
                throw new ApiException(status, response);
            }
            String trimmed = response.trim();
            if (trimmed.startsWith("[")) return new JSONArray(trimmed);
            if (trimmed.startsWith("{")) return new JSONObject(trimmed);
            if (trimmed.isEmpty()) return new JSONArray();
            throw new IOException("서버가 알 수 없는 응답을 반환했습니다.");
        } catch (ApiException exception) {
            throw exception;
        } catch (IOException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new IOException("돌이사이트 서버에 연결하지 못했습니다.", exception);
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private static String readFully(InputStream stream) throws IOException {
        if (stream == null) return "";
        StringBuilder builder = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) builder.append(line);
        }
        return builder.toString();
    }

    private static String makePreview(String html) {
        String text = html == null ? "" : html;
        text = text.replaceAll("(?is)<(script|style)\\b[^>]*>.*?</\\1>", " ");
        text = text.replaceAll("(?s)<[^>]*>", " ");
        text = text.replace("&nbsp;", " ").replace("&#160;", " ")
                .replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
                .replace("&quot;", "\"").replace("&#39;", "'").replace("&apos;", "'");
        text = text.replace("\\n", " ").replace("/n", " ")
                .replaceAll("[\\r\\n\\t]+", " ").replaceAll("\\s+", " ").trim();
        if (text.length() > 92) return text.substring(0, 92).trim() + "…";
        return text.isEmpty() ? "기사 내용을 확인해 보세요." : text;
    }

    private static String dateKey(Date date) {
        return formatDate(date, "yyyy-MM-dd");
    }

    private static String dateKeyUtc(Date date) {
        return formatDate(date, "yyyy-MM-dd", UTC);
    }

    private static String formatDate(Date date, String pattern) {
        return formatDate(date, pattern, KST);
    }

    private static String formatDate(Date date, String pattern, TimeZone zone) {
        SimpleDateFormat format = new SimpleDateFormat(pattern, Locale.KOREAN);
        format.setTimeZone(zone);
        return format.format(date);
    }

    private static Date parseKstDateTime(String date, String time) {
        return parseDate(date + " " + time, "yyyy-MM-dd HH:mm:ss", KST);
    }

    private static Date parseUtcDate(String date) {
        return parseDate(date, "yyyy-MM-dd", UTC);
    }

    private static Date parseDate(String value, String pattern, TimeZone zone) {
        try {
            SimpleDateFormat format = new SimpleDateFormat(pattern, Locale.ROOT);
            format.setLenient(false);
            format.setTimeZone(zone);
            return format.parse(value);
        } catch (Exception ignored) {
            return new Date(0);
        }
    }

    private static Date parseIso(String value) {
        if (value == null || value.isEmpty()) return null;
        String normalized = value.replaceAll("([+-]\\d{2}):(\\d{2})$", "$1$2");
        String[] patterns = {
                "yyyy-MM-dd'T'HH:mm:ss.SSSZ",
                "yyyy-MM-dd'T'HH:mm:ssZ",
                "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
                "yyyy-MM-dd'T'HH:mm:ss'Z'"
        };
        for (String pattern : patterns) {
            try {
                SimpleDateFormat format = new SimpleDateFormat(pattern, Locale.ROOT);
                format.setLenient(false);
                format.setTimeZone(UTC);
                return format.parse(normalized);
            } catch (Exception ignored) {
                // Try the next standard PostgREST timestamp representation.
            }
        }
        return null;
    }

    private static String formatIso(Date date) {
        return formatDate(date, "yyyy-MM-dd'T'HH:mm:ssZ");
    }

    private static String encode(String value) {
        try {
            return URLEncoder.encode(value, "UTF-8");
        } catch (Exception ignored) {
            return value;
        }
    }

    private static final class ApiException extends IOException {
        final int statusCode;

        ApiException(int statusCode, String message) {
            super("Supabase 요청 실패 (" + statusCode + ")");
            this.statusCode = statusCode;
        }
    }
}
