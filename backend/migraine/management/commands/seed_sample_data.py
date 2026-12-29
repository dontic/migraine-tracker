import random
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from migraine.models import (
    Medication,
    MigraineEpisode,
    MigraineEpisodeMedication,
    Symptom,
    Trigger,
)

EPISODE_COUNT = 45
DAYS_BACK = 365

TRIGGERS = [
    ("Red wine", Trigger.Category.FOOD),
    ("Skipped meal", Trigger.Category.FOOD),
    ("Work deadline", Trigger.Category.STRESS),
    ("Poor sleep", Trigger.Category.SLEEP),
    ("Weather change", Trigger.Category.ENVIRONMENTAL),
    ("Intense exercise", Trigger.Category.PHYSICAL),
    ("Bright screens", Trigger.Category.SENSORY),
]

# The first four match the presets created by the migrations.
SYMPTOMS = [
    ("Nausea", Symptom.Category.GI),
    ("Vomiting", Symptom.Category.GI),
    ("Photophobia (light sensitivity)", Symptom.Category.SENSORY),
    ("Phonophobia (noise sensitivity)", Symptom.Category.SENSORY),
    ("Brain fog", Symptom.Category.NEUROLOGICAL),
    ("Neck stiffness", Symptom.Category.OTHER),
    ("Irritability", Symptom.Category.PSYCHOLOGICAL),
]

# name, type, dose
MEDICATIONS = [
    ("Sumatriptan", Medication.Type.TRIPTAN, "50 mg"),
    ("Ibuprofen", Medication.Type.OTC_ANALGESIC, "400 mg"),
    ("Paracetamol", Medication.Type.OTC_ANALGESIC, "1 g"),
    ("Metoclopramide", Medication.Type.ANTIEMETIC, "10 mg"),
]

# Combinations that tend to occur together. Every region appears at least once.
REGION_PATTERNS = [
    ["temporal"],
    ["temporal", "retro_orbital"],
    ["frontal", "orbital"],
    ["occipital"],
    ["occipital", "parietal"],
    ["frontal", "temporal", "vertex"],
    ["retro_orbital"],
    [],
]

NOTES = [
    "",
    "",
    "Started at work, had to go home early.",
    "Slept it off in a dark room.",
    "Medication helped after about an hour.",
    "Felt it coming since the morning.",
]


class Command(BaseCommand):
    help = (
        "Create sample migraine data for development. "
        "Does nothing if the user already has episodes."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--user", default="admin", help="Username that will own the data"
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("Sample data can only be created when DEBUG is on.")

        username = options["user"]
        try:
            user = get_user_model().objects.get(username=username)
        except get_user_model().DoesNotExist:
            raise CommandError(f'User "{username}" does not exist.')

        if MigraineEpisode.objects.filter(user=user).exists():
            self.stdout.write(f'"{username}" already has episodes, nothing to do.')
            return

        # Fixed seed: every rebuild gives the same data, relative to today.
        rng = random.Random(42)
        triggers = self._get_or_create(Trigger, "category", user, TRIGGERS)
        symptoms = self._get_or_create(Symptom, "category", user, SYMPTOMS)
        medications = self._get_or_create(
            Medication, "type", user, [(name, type_) for name, type_, _ in MEDICATIONS]
        )
        doses = {name: dose for name, _, dose in MEDICATIONS}

        now = timezone.now().replace(second=0, microsecond=0)
        days = rng.sample(range(2, DAYS_BACK), EPISODE_COUNT - 1)
        starts = [
            now - timedelta(days=day, minutes=rng.randrange(0, 24 * 60, 5))
            for day in days
        ]
        # The most recent episode is still ongoing.
        starts.append(now - timedelta(hours=3))

        for index, started_at in enumerate(sorted(starts)):
            is_ongoing = index == EPISODE_COUNT - 1
            episode = self._create_episode(rng, user, index, started_at, is_ongoing)
            episode.triggers.set(rng.sample(triggers, rng.randint(0, 3)))
            episode.symptoms.set(rng.sample(symptoms, rng.randint(1, 4)))
            if episode.pain_level >= 2:
                for medication in rng.sample(medications, rng.randint(1, 2)):
                    MigraineEpisodeMedication.objects.create(
                        episode=episode,
                        medication=medication,
                        dose=doses[medication.name],
                        taken_offset_minutes=rng.randrange(0, 125, 5),
                        effectiveness=rng.choice(
                            MigraineEpisodeMedication.Effectiveness.values
                        ),
                    )

        self.stdout.write(
            self.style.SUCCESS(
                f'Created {EPISODE_COUNT} sample episodes for "{username}".'
            )
        )

    @staticmethod
    def _get_or_create(model, kind_field, user, rows):
        return [
            model.objects.get_or_create(
                user=user, name=name, defaults={kind_field: kind}
            )[0]
            for name, kind in rows
        ]

    @staticmethod
    def _create_episode(rng, user, index, started_at, is_ongoing):
        Type = MigraineEpisode.MigraineType
        Disability = MigraineEpisode.DisabilityLevel

        regions = REGION_PATTERNS[index % len(REGION_PATTERNS)]
        has_aura = rng.random() < 0.35
        aura_types = []
        if has_aura:
            others = rng.sample(["tingling", "speech", "dizziness"], rng.randint(0, 2))
            aura_types = ["visual", *others]

        if has_aura:
            migraine_type = Type.AURA_WITH_HEADACHE if regions else Type.AURA_ONLY
        else:
            migraine_type = Type.WITHOUT_AURA
        pain_level = rng.choice([1, 2, 2, 3, 3, 4, 5]) if regions else 0

        ended_at = None
        if not is_ongoing:
            ended_at = started_at + timedelta(minutes=rng.randrange(120, 47 * 60, 15))

        return MigraineEpisode.objects.create(
            user=user,
            started_at=started_at,
            ended_at=ended_at,
            migraine_type=migraine_type,
            pain_level=pain_level,
            headache_side=(
                rng.choice(MigraineEpisode.HeadacheSide.values) if regions else ""
            ),
            headache_regions=regions,
            disability_level=[
                Disability.NONE,
                Disability.MILD,
                Disability.MODERATE,
                Disability.SEVERE,
            ][min(pain_level, 3)],
            has_aura=has_aura,
            aura_types=aura_types,
            visual_aura_locations=(
                [rng.choice(MigraineEpisode.VISUAL_AURA_LOCATION_CHOICES)]
                if has_aura
                else []
            ),
            aura_duration_minutes=rng.randrange(10, 65, 5) if has_aura else None,
            sleep_hours_before=Decimal(rng.randrange(40, 95, 5)) / 10,
            stress_level=rng.randint(0, 5),
            notes=rng.choice(NOTES),
        )
