from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path, re_path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from health_check.views import HealthCheckView

from .views import frontend

api_urlpatterns = [
    path(
        "health/",
        HealthCheckView.as_view(
            checks=[
                "health_check.Cache",
                "health_check.DNS",
                "health_check.Database",
                "health_check.Storage",
            ],
        ),
    ),
    path("admin/", admin.site.urls),
    path("auth/", include("authentication.urls")),
    path("migraine/", include("migraine.urls")),
]

# Show the drf-spectacular UI in debug mode
if settings.DEBUG:
    api_urlpatterns += [
        path("schema/", SpectacularAPIView.as_view(), name="schema"),
        path(
            "schema/swagger-ui/",
            SpectacularSwaggerView.as_view(url_name="schema"),
            name="swagger-ui",
        ),
    ]

urlpatterns = [
    path("api/", include(api_urlpatterns)),
    *static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT),
    # Everything else is a page of the React app. Unknown API paths and missing
    # assets must stay 404s instead of returning HTML.
    re_path(r"^(?!api(?:/|$)|assets/)", frontend, name="frontend"),
]
