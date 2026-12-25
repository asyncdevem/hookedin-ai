package digital.zeppelinlabs.hookedin.util

import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

object DateTimeUtils {

    private val localScheduleFormatter = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss", Locale.US)
    private val displayDateFormatter = DateTimeFormatter.ofPattern("MMM d, yyyy", Locale.US)
    private val displayDateTimeFormatter = DateTimeFormatter.ofPattern("MMM d, h:mm a", Locale.US)
    private val displayTimeFormatter = DateTimeFormatter.ofPattern("h:mm a", Locale.US)
    private val monthYearFormatter = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.US)

    /**
     * CRITICAL: HookedIn's /api/schedule/create expects `YYYY-MM-DDTHH:MM:SS`
     * in the user's local timezone (without trailing 'Z') so the server converts it via convertLocalToUTC().
     */
    fun formatForScheduleApi(date: LocalDate, time: LocalTime): String {
        val ldt = LocalDateTime.of(date, time.withSecond(0).withNano(0))
        return ldt.format(localScheduleFormatter)
    }

    fun parseIsoToLocalDateTime(iso: String?, zoneId: ZoneId = ZoneId.systemDefault()): LocalDateTime? {
        if (iso.isNullOrBlank()) return null
        return runCatching {
            Instant.parse(iso).atZone(zoneId).toLocalDateTime()
        }.recoverCatching {
            OffsetDateTime.parse(iso).atZoneSameInstant(zoneId).toLocalDateTime()
        }.recoverCatching {
            LocalDateTime.parse(iso, localScheduleFormatter)
        }.recoverCatching {
            LocalDateTime.parse(iso)
        }.getOrNull()
    }

    fun parseIsoToLocalDate(iso: String?): LocalDate? {
        return parseIsoToLocalDateTime(iso)?.toLocalDate()
    }

    fun formatDisplayDate(iso: String?): String {
        val ldt = parseIsoToLocalDateTime(iso) ?: return ""
        return ldt.format(displayDateFormatter)
    }

    fun formatDisplayDateTime(iso: String?): String {
        val ldt = parseIsoToLocalDateTime(iso) ?: return ""
        return ldt.format(displayDateTimeFormatter)
    }

    fun formatDisplayTime(time: LocalTime): String {
        return time.format(displayTimeFormatter)
    }

    fun formatDisplayDate(date: LocalDate): String {
        return date.format(displayDateFormatter)
    }

    fun formatMonthYear(date: LocalDate): String {
        return date.format(monthYearFormatter)
    }
}
