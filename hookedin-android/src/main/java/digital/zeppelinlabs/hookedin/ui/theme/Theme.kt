package digital.zeppelinlabs.hookedin.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import digital.zeppelinlabs.hookedin.data.store.ThemeMode

private val HookedInLightScheme = lightColorScheme(
    primary = LinkedInBlue,
    onPrimary = Color.White,
    primaryContainer = LinkedInTint,
    onPrimaryContainer = LinkedInDeepBlue,
    secondary = EmeraldSuccess,
    onSecondary = Color.White,
    secondaryContainer = EmeraldContainer,
    onSecondaryContainer = Color(0xFF064E3B),
    tertiary = PurpleCreative,
    onTertiary = Color.White,
    background = LightBackground,
    onBackground = LightOnBackground,
    surface = LightSurface,
    onSurface = LightOnBackground,
    surfaceVariant = LightSurfaceVariant,
    onSurfaceVariant = LightOnSurfaceVariant,
    surfaceContainerLowest = Color.White,
    surfaceContainerLow = Color(0xFFFAFBFD),
    surfaceContainer = LightSurface,
    surfaceContainerHigh = LightSurfaceVariant,
    surfaceContainerHighest = Color(0xFFE7ECF2),
    outline = LightOutline,
    outlineVariant = LightOutlineStrong,
    error = RedError,
    onError = Color.White,
    errorContainer = RedContainer,
    onErrorContainer = Color(0xFF7F1D1D)
)

private val HookedInDarkScheme = darkColorScheme(
    primary = LinkedInSky,
    onPrimary = Color(0xFF002042),
    primaryContainer = LinkedInDarkTint,
    onPrimaryContainer = Color(0xFFCCE5FF),
    secondary = EmeraldDark,
    onSecondary = Color(0xFF003826),
    secondaryContainer = Color(0xFF064E3B),
    onSecondaryContainer = EmeraldContainer,
    tertiary = Color(0xFFA78BFA),
    onTertiary = Color(0xFF2E1065),
    background = DarkBackground,
    onBackground = DarkOnBackground,
    surface = DarkSurface,
    onSurface = DarkOnBackground,
    surfaceVariant = DarkSurfaceVariant,
    onSurfaceVariant = DarkOnSurfaceVariant,
    surfaceContainerLowest = Color(0xFF080C14),
    surfaceContainerLow = Color(0xFF111827),
    surfaceContainer = DarkSurface,
    surfaceContainerHigh = DarkSurfaceVariant,
    surfaceContainerHighest = Color(0xFF273449),
    outline = DarkOutline,
    outlineVariant = DarkOutlineStrong,
    error = Color(0xFFF87171),
    onError = Color(0xFF450A0A),
    errorContainer = Color(0xFF7F1D1D),
    onErrorContainer = RedContainer
)

val HookedInShapes = Shapes(
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(22.dp),
    extraLarge = RoundedCornerShape(28.dp)
)

@Composable
fun HookedInTheme(
    themeMode: ThemeMode = ThemeMode.LIGHT,
    content: @Composable () -> Unit
) {
    val useDark = when (themeMode) {
        ThemeMode.SYSTEM -> isSystemInDarkTheme()
        ThemeMode.LIGHT -> false
        ThemeMode.DARK -> true
    }

    MaterialTheme(
        colorScheme = if (useDark) HookedInDarkScheme else HookedInLightScheme,
        typography = HookedInTypography,
        shapes = HookedInShapes,
        content = content
    )
}
