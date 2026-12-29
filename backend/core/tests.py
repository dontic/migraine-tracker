import tempfile
from pathlib import Path

from django.test import TestCase, override_settings


class FrontendRoutingTests(TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        dist = Path(directory.name)
        (dist / "index.html").write_text("<div id=root></div>")
        (dist / "favicon.svg").write_text("<svg/>")
        (dist / "assets").mkdir()
        (dist / "assets" / "index-Ab12_-cD.js").write_text("1")

        # The client loads the middleware on its first request, so these apply
        overrides = override_settings(
            FRONTEND_DIR=dist, WHITENOISE_ROOT=dist, WHITENOISE_AUTOREFRESH=False
        )
        overrides.enable()
        self.addCleanup(overrides.disable)

    def test_pages_return_index(self):
        for url in ("/", "/login", "/some/nested/page", "/apiary"):
            with self.subTest(url=url):
                response = self.client.get(url)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response["Cache-Control"], "no-cache")
                self.assertIn(b"id=root", b"".join(response.streaming_content))

    def test_build_files_are_served(self):
        response = self.client.get("/favicon.svg")
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("immutable", response["Cache-Control"])
        response.close()

        response = self.client.get("/assets/index-Ab12_-cD.js")
        self.assertEqual(response.status_code, 200)
        self.assertIn("immutable", response["Cache-Control"])
        response.close()

    def test_unknown_api_paths_and_assets_are_404(self):
        for url in ("/api", "/api/", "/api/nope/", "/assets/old.js"):
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url, follow=True).status_code, 404)

    def test_api_is_under_the_prefix(self):
        self.assertEqual(self.client.get("/api/auth/me").status_code, 403)

    @override_settings(FRONTEND_DIR=None)
    def test_no_frontend_in_development(self):
        self.assertEqual(self.client.get("/login").status_code, 404)
