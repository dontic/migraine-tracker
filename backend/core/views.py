from django.conf import settings
from django.http import FileResponse, Http404
from django.views.decorators.http import require_safe


@require_safe
def frontend(request):
    """Serve the React app's index.html, which does the client-side routing."""
    if settings.FRONTEND_DIR is None:
        raise Http404("The frontend is served by Vite in development")

    response = FileResponse(
        open(settings.FRONTEND_DIR / "index.html", "rb"), content_type="text/html"
    )
    # Always revalidate, because it points to the current hashed assets
    response["Cache-Control"] = "no-cache"
    return response
