from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import CommandError, call_command
from django.test import TestCase, override_settings

from .models import MigraineEpisode, Symptom, Trigger


@override_settings(DEBUG=True)
class SeedSampleDataTests(TestCase):
    def seed(self, **options):
        call_command("seed_sample_data", stdout=StringIO(), **options)

    def test_creates_valid_episodes_covering_every_region(self):
        self.seed()

        episodes = MigraineEpisode.objects.filter(user__username="admin")
        self.assertEqual(episodes.count(), 45)
        self.assertEqual(episodes.filter(ended_at=None).count(), 1)
        regions = {region for e in episodes for region in e.headache_regions}
        self.assertEqual(regions, set(MigraineEpisode.HEADACHE_REGION_CHOICES))
        for episode in episodes:
            episode.full_clean()

    def test_second_run_changes_nothing(self):
        self.seed()
        before = list(MigraineEpisode.objects.values_list("id", "updated_at"))
        self.seed()
        after = list(MigraineEpisode.objects.values_list("id", "updated_at"))
        self.assertEqual(before, after)

    def test_leaves_users_with_episodes_alone(self):
        user = get_user_model().objects.create_user("someone")
        episode = MigraineEpisode.objects.create(
            user=user, started_at="2026-01-01T00:00Z"
        )
        self.seed(user="someone")
        self.assertEqual(list(user.migraine_episodes.all()), [episode])
        self.assertFalse(Trigger.objects.filter(user=user).exists())

    def test_reuses_existing_symptoms(self):
        user = get_user_model().objects.create_user("someone")
        nausea, _ = Symptom.objects.get_or_create(user=user, name="Nausea")
        self.seed(user="someone")
        self.assertEqual(Symptom.objects.get(user=user, name="Nausea"), nausea)

    def test_unknown_user(self):
        with self.assertRaises(CommandError):
            self.seed(user="nobody")

    @override_settings(DEBUG=False)
    def test_refuses_to_run_in_production(self):
        with self.assertRaises(CommandError):
            self.seed()
        self.assertFalse(MigraineEpisode.objects.exists())
