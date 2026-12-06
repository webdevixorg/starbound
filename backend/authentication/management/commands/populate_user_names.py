"""Backfill blank ``first_name`` / ``last_name`` on users.

Only empty fields are filled, so the command is safe to re-run.

Resolution order per user:
  1. Role profile name (staff ``full_name``, supplier ``contact_person``,
     service center ``contact_name``) unless it is a placeholder like "Ops Staff".
  2. Name encoded in seeded usernames, e.g. ``carowner_richardmartin_2701``.
  3. A realistic name picked deterministically from the username hash.

Usage:
    python manage.py populate_user_names [--dry-run]
"""
import hashlib
import re

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from seed_simulation import FIRST_NAMES, LAST_NAMES

SEED_PREFIXES = ('carowner', 'online', 'agt', 'sc', 'supp', 'op')
PLACEHOLDER_LAST_NAMES = {'staff', 'name', 'user'}

# Lowercase concatenation -> (First, Last), e.g. "richardmartin" -> ("Richard", "Martin")
_CONCAT_LOOKUP = {
    f'{first}{last}'.lower(): (first, last) for first in FIRST_NAMES for last in LAST_NAMES
}


def _split_full_name(full_name):
    parts = (full_name or '').strip().split()
    if len(parts) < 2 or parts[-1].lower() in PLACEHOLDER_LAST_NAMES:
        return None
    return parts[0], ' '.join(parts[1:])


def _from_profile(user):
    for attr, field in (
        ('staff_profile', 'full_name'),
        ('supplier_profile', 'contact_person'),
        ('service_center_profile', 'contact_name'),
    ):
        profile = getattr(user, attr, None)
        if profile is not None:
            name = _split_full_name(getattr(profile, field, ''))
            if name:
                return name
    return None


def _from_username(username):
    match = re.match(rf'^(?:{"|".join(SEED_PREFIXES)})_([a-z]+)_\d+$', username.lower())
    return _CONCAT_LOOKUP.get(match.group(1)) if match else None


def _deterministic(username):
    digest = int(hashlib.sha256(username.encode()).hexdigest(), 16)
    return FIRST_NAMES[digest % len(FIRST_NAMES)], LAST_NAMES[(digest // len(FIRST_NAMES)) % len(LAST_NAMES)]


def resolve_name(user):
    """Return ``((first, last), source)`` for a user."""
    for source, resolver in (('profile', lambda: _from_profile(user)), ('username', lambda: _from_username(user.username))):
        name = resolver()
        if name:
            return name, source
    return _deterministic(user.username), 'generated'


class Command(BaseCommand):
    help = 'Populate blank first_name/last_name fields on users.'

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true', help='Show changes without saving.')

    def handle(self, *args, dry_run=False, **options):
        User = get_user_model()
        users = (
            User.objects.filter(first_name='') | User.objects.filter(last_name='')
        ).select_related('staff_profile', 'supplier_profile', 'service_center_profile').distinct()

        to_update, counts = [], {'profile': 0, 'username': 0, 'generated': 0}
        for user in users:
            (first, last), source = resolve_name(user)
            user.first_name = user.first_name or first[:150]
            user.last_name = user.last_name or last[:150]
            counts[source] += 1
            to_update.append(user)
            self.stdout.write(f'  {user.username:<40} -> {user.first_name} {user.last_name}  [{source}]')

        if dry_run:
            self.stdout.write(self.style.WARNING(f'Dry run: {len(to_update)} users would be updated {counts}'))
            return

        with transaction.atomic():
            User.objects.bulk_update(to_update, ['first_name', 'last_name'], batch_size=200)
        self.stdout.write(self.style.SUCCESS(f'Updated {len(to_update)} users {counts}'))
