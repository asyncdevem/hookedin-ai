package digital.zeppelinlabs.hookedin.ui.navigation

import kotlinx.serialization.Serializable

@Serializable
sealed interface AppRoute {
    @Serializable
    data object Login : AppRoute

    @Serializable
    data object Posts : AppRoute

    @Serializable
    data class Create(val prefillTopic: String? = null) : AppRoute

    @Serializable
    data class Format(val prefillText: String? = null) : AppRoute

    @Serializable
    data object Calendar : AppRoute

    @Serializable
    data object Ideas : AppRoute

    @Serializable
    data class PostDetail(val postId: String) : AppRoute

    @Serializable
    data object MediaLibrary : AppRoute

    @Serializable
    data class Templates(val prefillContent: String? = null) : AppRoute

    @Serializable
    data object Settings : AppRoute
}
