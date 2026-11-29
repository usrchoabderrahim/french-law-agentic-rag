from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),          # interface Django (gestion des rôles)
    path("api/v1/", include("api.urls")),
]

handler404 = "api.errors.json_404"
handler500 = "api.errors.json_500"
