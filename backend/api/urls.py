from django.urls import path

from . import views

urlpatterns = [
    path("health", views.HealthView.as_view()),                                        # 1
    path("visitor", views.VisitorView.as_view()),                                      # 2
    path("corpora", views.CorporaView.as_view()),                                      # 3
    path("auth/login", views.LoginView.as_view()),                                     # 4
    path("auth/refresh", views.RefreshView.as_view()),                                 # 5
    path("me", views.MeView.as_view()),                                                # 6
    path("conversations", views.ConversationListView.as_view()),                       # 7, 8
    path("conversations/<uuid:conversation_id>", views.ConversationDetailView.as_view()),  # 9, 10
    path("conversations/<uuid:conversation_id>/questions", views.QuestionView.as_view()),  # 11
    path("jobs/<uuid:job_id>", views.JobView.as_view()),                               # 12
    path("jobs/<uuid:job_id>/events", views.JobEventsView.as_view()),                  # 13
    path("admin/jobs/<uuid:job_id>/trace", views.AdminTraceView.as_view()),            # 14
    path("admin/jobs", views.AdminJobListView.as_view()),                              # 15
]
