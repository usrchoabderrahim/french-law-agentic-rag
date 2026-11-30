"""Interface /admin/ de Django : seul endroit (avec create_admin) où un rôle peut changer."""
from django.contrib import admin

from .models import Conversation, Job, Message, Profile, Visitor


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "role")
    list_filter = ("role",)
    search_fields = ("user__username",)


@admin.register(Visitor)
class VisitorAdmin(admin.ModelAdmin):
    list_display = ("id", "created_at", "last_seen_ip")
    readonly_fields = ("id", "created_at")


class MessageInline(admin.TabularInline):
    model = Message
    extra = 0
    fields = ("author", "content", "created_at")
    readonly_fields = fields


@admin.register(Conversation)
class ConversationAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "owner", "visitor", "updated_at")
    search_fields = ("title",)
    inlines = [MessageInline]


@admin.register(Job)
class JobAdmin(admin.ModelAdmin):
    list_display = ("id", "state", "user_role", "current_node", "created_at", "finished_at")
    list_filter = ("state", "user_role")
    search_fields = ("question",)
    readonly_fields = [f.name for f in Job._meta.fields]


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ("id", "conversation", "author", "created_at")
    list_filter = ("author",)
