"""Modèles (§ 8 de la spécification), avec trois champs ajoutés sur Job :
`owner`/`visitor`/`client_ip` pour la limitation de débit et `user_message` pour couper
l'historique juste avant la question en cours.
"""
from __future__ import annotations

import uuid

from django.contrib.auth.models import User
from django.db import models
from django.db.models.signals import post_save
from django.dispatch import receiver

ROLE_CHOICES = [("reader", "reader"), ("admin", "admin")]
JOB_STATES = [("queued", "queued"), ("running", "running"), ("done", "done"), ("failed", "failed")]
ACTIVE_JOB_STATES = ("queued", "running")


class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default="reader")

    def __str__(self) -> str:
        return f"{self.user.username} ({self.role})"


@receiver(post_save, sender=User)
def create_profile(sender, instance: User, created: bool, **kwargs) -> None:
    """Tout nouvel utilisateur est `reader` ; seul create_admin ou /admin/ le promeut."""
    if created:
        Profile.objects.get_or_create(user=instance)


class Visitor(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    last_seen_ip = models.GenericIPAddressField(null=True, blank=True)

    def __str__(self) -> str:
        return str(self.id)


class Conversation(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(User, null=True, blank=True, on_delete=models.CASCADE)
    visitor = models.ForeignKey(Visitor, null=True, blank=True, on_delete=models.CASCADE)
    title = models.CharField(max_length=120, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return self.title or str(self.id)


class Job(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE, related_name="jobs")
    user_message = models.ForeignKey(
        "Message", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    owner = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL)
    visitor = models.ForeignKey(Visitor, null=True, blank=True, on_delete=models.SET_NULL)
    client_ip = models.GenericIPAddressField(null=True, blank=True)
    question = models.TextField()
    corpora = models.JSONField(default=list)
    user_role = models.CharField(max_length=10)                 # rôle figé au moment de la question
    state = models.CharField(max_length=10, choices=JOB_STATES, default="queued")
    current_node = models.CharField(max_length=32, null=True, blank=True)
    progress = models.JSONField(default=list)
    result = models.JSONField(null=True, blank=True)            # Answer public
    admin_trace = models.JSONField(null=True, blank=True)       # AdminTrace — jamais pour un reader
    error = models.JSONField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    started_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.id} [{self.state}]"


class Message(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE, related_name="messages")
    author = models.CharField(max_length=10)                    # user | assistant
    content = models.TextField()
    answer = models.JSONField(null=True, blank=True)            # Answer (assistant uniquement)
    job = models.ForeignKey(Job, null=True, blank=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)
    # rang dans la conversation : ordre fiable même si deux messages ont le même horodatage
    position = models.PositiveIntegerField(default=0, editable=False)

    class Meta:
        ordering = ["position"]

    def save(self, *args, **kwargs):
        if self._state.adding and not self.position:
            last = (Message.objects.filter(conversation_id=self.conversation_id)
                    .aggregate(m=models.Max("position"))["m"])
            self.position = (last or 0) + 1
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.author}: {self.content[:40]}"
