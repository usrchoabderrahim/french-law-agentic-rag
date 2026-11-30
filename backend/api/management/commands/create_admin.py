"""Promouvoir un compte existant en administrateur (terminal du serveur uniquement).

    python manage.py createsuperuser
    python manage.py create_admin <username>
    python manage.py create_admin <username> --revoke     # repasse en reader
"""
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand, CommandError

from api.models import Profile


class Command(BaseCommand):
    help = "Donne le rôle admin de l'API à un utilisateur existant."

    def add_arguments(self, parser):
        parser.add_argument("username")
        parser.add_argument("--revoke", action="store_true", help="remettre le rôle reader")

    def handle(self, username, revoke=False, **options):
        user = User.objects.filter(username=username).first()
        if user is None:
            raise CommandError(f"Utilisateur introuvable : {username} "
                               "(créez-le d'abord avec createsuperuser).")
        profile, _ = Profile.objects.get_or_create(user=user)
        profile.role = "reader" if revoke else "admin"
        profile.save(update_fields=["role"])
        self.stdout.write(self.style.SUCCESS(f"{username} : rôle {profile.role}"))
